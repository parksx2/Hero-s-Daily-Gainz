// 자동사냥 필드 (캔버스)
// - 캐릭터가 화면 전체를 돌아다니며 몬스터를 찾아가 사냥
// - 일정 거리 이동/처치 수 → 다음 맵(테마)으로 전환
// - 직업별 일반 공격 모션 2종 + 스킬
// - 보스 도전 모드: 큰 보스를 운동 시간 동안 계속 공격
import { vib } from './haptic.js';
import { anim, draw, frames, footPad, drawGear, tierSrc, drawWeaponFx, tintedSheet, sheet as atlasSheet } from './atlas.js';
import { auraPalette, drawAuraBack, drawAuraFront, auraParticles, drawParticle, makeTrail } from './aura.js';
import {
  CLASSES, TIER_AURA, MAPS, bandForLevel, monsterHp, heroDamage, SKILL_EVERY,
  MAP_CHANGE_METERS, MAP_CHANGE_KILLS, BODY,
} from './data.js';

const TILE = 16;
const PX_PER_M = 16;
const rng = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createField(canvas, hooks) {
  const { getState, onKill, onMove, onMapChange } = hooks;
  const sfx = (n) => hooks.sfx?.(n);
  const ctx = canvas.getContext('2d');
  let W = 130, H = 280, scale = 3;
  let raf = 0, last = 0, running = true;
  let cam = 0;                 // 카메라 x (월드 좌표)
  let VX = 0, VW = 0;          // 실제로 UI가 있는 '보이는 기둥' (태블릿에선 캔버스보다 좁음, 폰에선 캔버스 전체)
  let shake = 0, shakeAmp = 1.5;
  let hitStop = 0; // 타격 순간 아주 잠깐 멈춤 (손맛)
  let fade = 0, fadeDir = 0, banner = null;
  let mapIdx = getState().map % MAPS.length;
  let metersAcc = getState().meters || 0;

  const hero = { x: 40, y: 0, face: 1, t: 0, state: 'run', atkT: 0.4, atkN: 0, skillN: 0, jump: null, dash: null, anim: null, animT: 0, animDur: 0, combo: [], blink: 0 };
  let mobs = [], shots = [], parts = [], floats = [], rings = [], coins = [];
  let falls = [], bolts = [], clones = [], ghosts = [], slashes = []; // 스킬 연출
  const pet = { x: 20, y: 0, t: 0, face: 1, mode: 'follow', atkT: 1.5, target: null, moving: false };
  let pillar = null; // 전직·환생 빛기둥 연출
  let spawnCount = 0;
  let boss = null;             // 보스 모드일 때 보스 객체

  // ── 레이아웃 ────────────────────────────────────────
  let wallBottom = 56, playTop = 62, playBottom = 200;
  function resize() {
    const r = canvas.getBoundingClientRect();
    scale = Math.max(2, Math.floor(Math.min(r.width / 115, r.height / 150)));
    W = Math.ceil(r.width / scale);
    H = Math.ceil(r.height / scale);
    canvas.width = W * scale;
    canvas.height = H * scale;
    // 태블릿: 캔버스는 화면 전체, 용사·보스는 가운데 기둥 기준으로 배치
    const vr = hooks.viewRect?.();
    if (vr && vr.width > 0 && vr.width < r.width - 2) { VX = (vr.left - r.left) / scale; VW = vr.width / scale; } else { VX = 0; VW = W; }
    ctx.imageSmoothingEnabled = false;
    const navPx = hooks.bottomInset?.() ?? 70;
    wallBottom = Math.round(Math.max(48, 110 / scale + 22));
    playTop = wallBottom + 14;
    playBottom = Math.round(H - navPx / scale - 8);
    if (!hero.y) hero.y = (playTop + playBottom) / 2;
  }

  // 바닥/소품 (열 단위로 고정 랜덤)
  const cols = new Map();
  function column(ix) {
    const key = `${mapIdx}:${ix}`;
    if (!cols.has(key)) {
      const m = MAPS[mapIdx];
      const out = m.kind === 'outdoor';
      const cave = m.kind === 'cave';
      const pre = m.prefix || 'dc_';
      const rows = Array.from({ length: 60 }, () => { const f = pick(m.floors); return out ? `naf_${f[0]}_${f[1]}` : cave ? `${pre}${f}` : `floor_${f}`; });
      const walls = cave ? Array.from({ length: 12 }, () => `${pre}${pick(m.walls)}`) : null;
      const wallBase = cave && m.wallBase ? `${pre}${pick(m.wallBase)}` : null;
      const decal = m.decals && ix % 3 === 0 && Math.random() < (m.decalRate || 0.5) ? { name: pick(m.decals), fy: Math.random() } : null;
      const banner = m.kind === 'dungeon' && Math.random() < 0.1 ? pick(['wall_banner_red', 'wall_banner_blue', 'wall_banner_green', 'wall_banner_yellow']) : null;
      const prop = Math.random() < (out ? 0.3 : m.tile ? 0.22 : 0.12) ? { name: out ? `na_${pick(m.props)}` : pick(m.props), fy: Math.random(), dx: Math.floor(Math.random() * 10) } : null;
      const edge = out && ix % 3 === 0 ? `na_${pick(m.edge)}` : null;
      cols.set(key, { rows, walls, wallBase, decal, banner, prop, edge });
      if (cols.size > 400) cols.delete(cols.keys().next().value);
    }
    return cols.get(key);
  }

  // ── 몬스터 ─────────────────────────────────────────
  function spawn(ahead = true) {
    const st = getState();
    const band = bandForLevel(st.lv);
    spawnCount++;
    const elite = spawnCount % 12 === 0;
    const name = elite ? band.elite : pick(band.mobs);
    const hp = monsterHp(st.lv, elite);
    const x = ahead ? cam + W + rng(8, 50) : cam + rng(VX + VW * 0.55, VX + VW - 8);
    mobs.push({
      name, elite, x, y: rng(playTop + 6, playBottom), hp, maxHp: hp,
      t: Math.random() * 10, flash: 0, dying: 0, vx: 0, vy: 0, wanderT: 0, face: -1, lunge: 0,
    });
  }

  function aliveMobs() { return mobs.filter((m) => !m.dying); }

  // ── 연출 도우미 ─────────────────────────────────────
  function addFloat(text, x, y, color, size = 8) { floats.push({ text, x, y, life: 1, color, size }); }
  function burst(x, y, color, n = 8, sp = 40) {
    for (let i = 0; i < n; i++) parts.push({ x, y, vx: rng(-sp, sp), vy: rng(-sp * 1.3, -5), life: rng(0.3, 0.7), color });
  }
  function ring(x, y, color, r = 30) { rings.push({ x, y, r: 2, max: r, life: 0.35, color }); }
  function kick(dur, amp) { shake = Math.max(shake, dur); shakeAmp = Math.max(shake > 0 ? shakeAmp : 0, amp); }

  function damage(m, dmg, color = '#ffffff', noKnock = false) {
    if (!m || m.dying) return;
    m.hp -= dmg;
    m.flash = 0.12;
    if (!noKnock) m.x += 3 * hero.face;
    const killing = !m.isBoss && m.hp <= 0;
    floats.push({ text: String(Math.max(1, Math.round(dmg))), x: m.x + rng(-3, 3), y: m.y - (frames[mobFrame(m)]?.h || 16) - 2, life: 1, color: killing ? '#ffd23d' : color, pop: killing ? 2 : 1.4, t: 0 });
    burst(m.x, m.y - 8, '#ffffff', 3, 25);
    sfx('hit');
    if (m.isBoss) return;
    if (m.hp <= 0) {
      m.dying = 0.001;
      m.kvx = 70 * hero.face; m.kvy = -60; // 맞고 날아감
      burst(m.x, m.y - 8, m.elite ? '#f7c548' : '#c9c9c9', m.elite ? 26 : 14, 55);
      burst(m.x, m.y - 8, '#ffffff', 6, 70);
      ring(m.x, m.y - 6, m.elite ? '#f7c548' : '#ffffff', m.elite ? 30 : 16);
      hitStop = Math.max(hitStop, m.elite ? 0.12 : 0.05);
      kick(m.elite ? 0.3 : 0.12, m.elite ? 3 : 2);
      if (m.elite) vib('medium');
      sfx('kill');
      const r = onKill(m.elite, m.name);
      if (r) {
        if (r.huntDone) { addFloat('사냥 임무 달성! 미션에서 완료하기', hero.x, hero.y - 34, '#f7c548'); sfx('coin'); }
        if (r.gold > 0) { coins.push({ x: m.x, y: m.y - 6, vy: -60, life: 0.8, t: 0, gy: m.y - 2 }); addFloat(`+${r.gold}G`, m.x + 8, m.y - 16, '#ffd23d'); sfx('coin'); }
      }
      mapKills++;
    }
  }
  let capNotified = false;
  let mapKills = getState().mapKills || 0;

  // ── 공격 / 스킬 ─────────────────────────────────────
  // ── 공격 · 스킬 ─────────────────────────────────────
  // 일반 공격은 전직할수록 모션이 늘고, 스킬은 전직 단계마다 하나씩 열려서 번갈아 씀
  function attack(target, st) {
    const cls = CLASSES[st.cls];
    const dmg = heroDamage(st.lv, st.tier, cls.dmg);
    hero.atkN++;
    const isSkill = hero.atkN % SKILL_EVERY === 0;
    sfx(`${st.cls}_${isSkill ? 'skill' : 'atk'}`);
    if (isSkill) {
      const k = hero.skillN++ % (st.tier + 1);
      addFloat(cls.skills[k] + '!', hero.x, hero.y - 30, ['#7cf0ff', '#a6ff8a', '#ffd36b', '#ff8af0'][k], 8);
      castSkill(st.cls, k, target, dmg, st);
      return;
    }
    const n = hero.atkN, tier = st.tier;
    const sx = hero.x + 7 * hero.face, sy = hero.y - 12;
    if (st.cls === 'warrior') {
      if (tier >= 1 && n % 3 === 0) { // 내려찍기
        setAnim('spin', 0.3); damage(target, dmg * 1.4, '#ffe08a'); ring(target.x, target.y - 4, '#ffe08a', 16);
      } else { setAnim(n % 2 ? 'slash' : 'thrust', 0.2); damage(target, dmg); }
      if (tier >= 2 && Math.random() < 0.3) setTimeout(() => { setAnim('slash', 0.18); damage(target, dmg * 0.7, '#ffcf9a'); }, 160); // 연속 베기
      if (tier >= 3 && n % 4 === 0) shots.push({ kind: 'wave', x: sx, y: hero.y - 8, target, dmg: dmg * 0.8 }); // 검기
    } else if (st.cls === 'archer') {
      setAnim('shoot', 0.2);
      const big = tier >= 2;
      shots.push({ kind: 'arrow', x: sx, y: sy, target, dmg, big });
      if (tier >= 1 && n % 3 === 0) setTimeout(() => shots.push({ kind: 'arrow', x: hero.x + 7 * hero.face, y: hero.y - 10, target, dmg: dmg * 0.7, big }), 100);
      if (tier >= 3 && Math.random() < 0.25) targetsNear(hero, 120).slice(1, 3).forEach((t) => shots.push({ kind: 'arrow', x: sx, y: sy, target: t, dmg: dmg * 0.7, big }));
    } else if (st.cls === 'mage') {
      setAnim('cast', 0.25);
      if (tier >= 1 && n % 3 === 0) shots.push({ kind: 'ice', x: sx, y: hero.y - 14, target, dmg: dmg * 1.1, slow: 1.2 });
      else if (n % 2 === 0) {
        shots.push({ kind: 'magic', x: sx, y: hero.y - 16, target, dmg: dmg * 0.6 });
        setTimeout(() => shots.push({ kind: 'magic', x: hero.x + 8 * hero.face, y: hero.y - 10, target, dmg: dmg * 0.6 }), 120);
      } else shots.push({ kind: 'magic', x: sx, y: hero.y - 14, target, dmg, big: tier >= 3 });
      if (tier >= 2 && n % 4 === 0) { const t2 = targetsNear(target, 50).find((m) => m !== target); if (t2) setTimeout(() => { bolts.push({ pts: [[target.x, target.y - 8], [t2.x, t2.y - 8]], life: 0.2, color: '#c9f3ff' }); damage(t2, dmg * 0.6, '#c9f3ff'); }, 200); }
    } else {
      setAnim(n % 2 ? 'slash' : 'thrust', 0.15);
      const crit = tier >= 1 && Math.random() < 0.25;
      damage(target, dmg * (crit ? 2 : 1), crit ? '#ff5a5a' : '#ffffff');
      if (crit) { addFloat('치명타!', target.x, target.y - 26, '#ff5a5a'); slashes.push({ x: target.x, y: target.y - 8, life: 0.25, color: '#ff5a5a' }); }
      if (tier >= 2 && n % 3 === 0) shots.push({ kind: 'dagger', x: sx, y: sy, target: targetsNear(hero, 100)[1] || target, dmg: dmg * 0.8 });
      if (tier >= 3) setTimeout(() => damage(target, dmg * 0.5, '#d4b5ff'), 90);
    }
  }

  function castSkill(c, k, target, dmg, st) {
    const fx = hero.x + 8 * hero.face;
    if (c === 'warrior') {
      if (k === 0) { // 회전베기
        setAnim('spin', 0.45); ring(hero.x, hero.y - 8, '#ffffff', 34);
        for (const m of targetsNear(hero, 36)) damage(m, dmg * 2, '#ffe08a');
        shake = 0.2;
      } else if (k === 1) { // 대지 가르기: 뛰어올라 내려찍기
        hero.jump = { t: 0, dur: 0.3 }; setAnim('spin', 0.3);
        setTimeout(() => {
          shake = 0.4; ring(hero.x, hero.y, '#c9a06b', 56); ring(hero.x, hero.y, '#ffe08a', 36);
          burst(hero.x, hero.y, '#8a6a4a', 24, 60);
          for (let i = -4; i <= 4; i++) parts.push({ x: hero.x + i * 7, y: hero.y + Math.abs(i) % 2, vx: 0, vy: 0, life: 0.6, color: '#3a2a1a', nograv: true, sz: 3 });
          for (const m of targetsNear(hero, 54)) damage(m, dmg * 2.2, '#ffcf6b');
        }, 300);
      } else if (k === 2) { // 돌진 베기: 앞으로 돌진하며 지나가는 적 모두 베기
        const to = target.isBoss ? target.x - reach(target) * hero.face : target.x + 26 * hero.face;
        const lo = Math.min(hero.x, to), hi = Math.max(hero.x, to);
        hero.dash = { from: hero.x, to, t: 0, dur: 0.2 };
        setAnim('thrust', 0.25);
        const hit = (boss ? [boss] : aliveMobs()).filter((m) => m.x >= lo - 6 && m.x <= hi + 6 && Math.abs(m.y - hero.y) < 16);
        hit.forEach((m, i) => setTimeout(() => { damage(m, dmg * 2.4, '#ffb36b'); slashes.push({ x: m.x, y: m.y - 8, life: 0.3, color: '#ffd36b' }); }, 60 + i * 30));
      } else { // 성검 낙하
        const w = st.cos?.weapon || CLASSES[st.cls].weapons[st.tier];
        falls.push({ kind: 'sword', sprite: w, x: target.x, y: -30, tx: target.x, ty: target.y, t: 0, dur: 0.45,
          hit: () => { shake = 0.55; ring(target.x, target.y, '#fff4b0', 70); ring(target.x, target.y, '#f7c548', 48); burst(target.x, target.y - 6, '#f7c548', 40, 80); burst(target.x, target.y - 6, '#ffffff', 20, 50);
            for (const m of targetsNear({ x: target.x, y: target.y }, 62)) damage(m, dmg * 4, '#fff4b0'); } });
      }
    } else if (c === 'archer') {
      setAnim('shoot', 0.3);
      if (k === 0) { // 삼연사
        const ts = targetsNear(hero, 140).slice(0, 3); while (ts.length < 3) ts.push(target);
        ts.forEach((t, i) => setTimeout(() => shots.push({ kind: 'arrow', x: hero.x + 7 * hero.face, y: hero.y - 12, target: t, dmg: dmg * 1.2, big: true }), i * 90));
      } else if (k === 1) { // 관통 화살: 일직선으로 날아가며 모두 꿰뚫음
        const dx = target.x - hero.x, dy = (target.y - 8) - (hero.y - 12), d = Math.hypot(dx, dy) || 1;
        shots.push({ kind: 'pierce', x: fx, y: hero.y - 12, vx: (dx / d) * 230, vy: (dy / d) * 230, life: 0.9, hitSet: new Set(), dmg: dmg * 2.2 });
      } else if (k === 2) { // 화살비
        for (let i = 0; i < 10; i++) {
          const ox = target.x + rng(-26, 26), oy = target.y + rng(-10, 10);
          falls.push({ kind: 'arrow', x: ox - 10, y: -20, tx: ox, ty: oy, t: -i * 0.06, dur: 0.3, hit: () => { burst(ox, oy - 2, '#c4f58a', 4, 25); for (const m of targetsNear({ x: ox, y: oy }, 13)) damage(m, dmg * 0.9, '#c4f58a'); } });
        }
      } else { // 폭풍 화살: 바람과 함께 사방으로
        ring(hero.x, hero.y - 8, '#c8fff0', 40); ring(hero.x, hero.y - 8, '#3ad6b0', 24);
        const ts = targetsNear(hero, 160); if (!ts.length) ts.push(target);
        for (let i = 0; i < 10; i++) setTimeout(() => shots.push({ kind: 'arrow', x: hero.x + rng(-6, 6), y: hero.y - 12 + rng(-6, 6), target: ts[i % ts.length], dmg: dmg * 1.3, big: true }), i * 45);
      }
    } else if (c === 'mage') {
      setAnim('cast', 0.4);
      if (k === 0) shots.push({ kind: 'fireball', x: fx, y: hero.y - 14, target, dmg: dmg * 2.5, aoe: 30 }); // 화염 폭발
      else if (k === 1) { // 얼음 창 3발 + 둔화
        const ts = targetsNear(hero, 120).slice(0, 3); while (ts.length < 3) ts.push(target);
        ts.forEach((t, i) => setTimeout(() => shots.push({ kind: 'ice', x: hero.x + 8 * hero.face, y: hero.y - 18 + i * 4, target: t, dmg: dmg * 1.6, slow: 2.5, big: true }), i * 70));
      } else if (k === 2) { // 연쇄 번개
        const chain = [target]; let cur = target;
        while (chain.length < 5) { const nx = (boss ? [] : aliveMobs()).filter((m) => !chain.includes(m) && dist(m, cur) < 60).sort((a, b) => dist(a, cur) - dist(b, cur))[0]; if (!nx) break; chain.push(nx); cur = nx; }
        const pts = [[hero.x + 8 * hero.face, hero.y - 22], ...chain.map((m) => [m.x, m.y - 8])];
        bolts.push({ pts, life: 0.4, color: '#e8fbff' }); bolts.push({ pts, life: 0.4, color: '#7ab8ff', off: 1 });
        chain.forEach((m, i) => setTimeout(() => { damage(m, dmg * 1.8, '#c9f3ff'); burst(m.x, m.y - 8, '#c9f3ff', 6, 30); }, i * 60));
        shake = 0.15;
      } else { // 메테오
        falls.push({ kind: 'meteor', x: target.x - 70, y: -40, tx: target.x, ty: target.y, t: 0, dur: 0.6,
          hit: () => { shake = 0.6; ring(target.x, target.y, '#ff9b3d', 76); ring(target.x, target.y, '#ffd23d', 50); burst(target.x, target.y - 6, '#ff6b3d', 46, 90); burst(target.x, target.y - 6, '#ffd23d', 24, 60);
            for (const m of targetsNear({ x: target.x, y: target.y }, 70)) { damage(m, dmg * 5, '#ffb347'); if (!m.isBoss) m.dot = { left: 3, t: 0.5, dmg: dmg * 0.4, color: '#ff8a3d' }; } } });
      }
    } else {
      if (k === 0) { // 그림자 연격
        burst(hero.x, hero.y - 8, '#6b5b95', 12);
        if (target.isBoss) hero.x = target.x - reach(target) * hero.face; else { hero.x = target.x + 10 * hero.face; hero.face *= -1; }
        burst(hero.x, hero.y - 8, '#6b5b95', 12);
        setAnim('slash', 0.5);
        for (let i = 0; i < 4; i++) setTimeout(() => { damage(target, dmg * 0.8, '#d4b5ff'); burst(target.x, target.y - 8, '#b18cff', 4); }, i * 110);
      } else if (k === 1) { // 독 단검 5개 부채꼴 + 중독
        setAnim('slash', 0.25);
        const ts = targetsNear(hero, 120).slice(0, 5); while (ts.length < 5) ts.push(target);
        ts.forEach((t, i) => shots.push({ kind: 'dagger', x: hero.x + 6 * hero.face, y: hero.y - 16 + i * 2, target: t, dmg: dmg * 0.8, poison: dmg * 0.4 }));
      } else if (k === 2) { // 분신술
        for (const oy of [-10, 10]) { clones.push({ x: hero.x - 12 * hero.face, y: Math.max(playTop + 6, Math.min(playBottom, hero.y + oy)), face: hero.face, life: 2.6, atkT: 0.2, dmg: dmg * 0.6 }); burst(hero.x, hero.y + oy - 8, '#6b5b95', 10); }
      } else { // 그림자 폭풍: 적 사이를 순간이동하며 베기
        const ts = targetsNear(hero, 130).slice(0, 6); if (!ts.length) ts.push(target);
        ts.forEach((m, i) => setTimeout(() => {
          ghosts.push({ x: hero.x, y: hero.y, face: hero.face, life: 0.35 });
          hero.x = m.x - (m.isBoss ? reach(m) : 8) * hero.face; hero.y = Math.max(playTop + 6, Math.min(playBottom, m.y));
          setAnim('slash', 0.12); damage(m, dmg * 1.6, '#ff8af0');
          slashes.push({ x: m.x, y: m.y - 8, life: 0.35, color: '#ff4a6a' });
        }, i * 95));
        setTimeout(() => { ring(hero.x, hero.y - 6, '#5a2a4a', 44); burst(hero.x, hero.y - 8, '#ff4a6a', 20, 50); shake = 0.3; }, ts.length * 95 + 50);
      }
    }
  }
  function setAnim(name, dur) { hero.anim = name; hero.animT = 0; hero.animDur = dur; }
  function targetsNear(p, r) {
    const list = boss ? [boss] : aliveMobs();
    return list.filter((m) => dist(m, p) <= r).sort((a, b) => dist(a, p) - dist(b, p));
  }

  // ── 맵 전환 ─────────────────────────────────────────
  let pendingMap = null;
  function changeMap(idx = null) {
    pendingMap = idx;
    fadeDir = 1;
  }
  function doSwap() {
    mapIdx = pendingMap != null ? pendingMap % MAPS.length : (hooks.nextMap ? hooks.nextMap(mapIdx) : (mapIdx + 1) % MAPS.length);
    pendingMap = null;
    mobs = []; shots = []; coins = []; falls = []; bolts = []; clones = [];
    cols.clear();
    metersAcc = 0; mapKills = 0;
    onMapChange?.(mapIdx);
    sfx('mapchange');
    banner = { text: `◆ ${MAPS[mapIdx].name} ◆`, life: 2.2 };
    fadeDir = -1;
  }

  // 캐릭터가 붙어 설 거리: 보스는 그림 너비에 맞춰서 (큰 보스 위에 겹쳐 서지 않게)
  function reach(m) {
    if (!m?.isBoss) return 10;
    const f = frames[anim(m.name, 'idle')[0]];
    return Math.max(22, Math.round(((f?.w || 16) * (m.scale || 2)) * 0.55) + 12);
  }
  // ── 보스 모드 ───────────────────────────────────────
  function syncBoss(st) {
    const bm = st.bossMode;
    if (bm && !boss) {
      mobs = []; shots = [];
      boss = { isBoss: true, name: bm.name, scale: bm.scale || 2, x: cam + VX + VW * 0.68, y: (playTop + playBottom) / 2 + 10, t: 0, flash: 0, hp: 1, maxHp: 1, face: -1, defeated: false, deathT: 0 };
      hero.x = cam + VX + VW * 0.3; hero.y = boss.y;
    } else if (bm && boss && boss.name !== bm.name) { boss.name = bm.name; boss.scale = bm.scale || 2;
    } else if (!bm && boss) {
      boss = null;
    }
    if (boss && bm) {
      if (bm.done && !boss.defeated) { boss.defeated = true; burst(boss.x, boss.y - 20, '#f7c548', 40, 70); shake = 0.5; }
    }
  }

  // ── 업데이트 ─────────────────────────────────────────
  let st = getState();
  let heroLabel = null; // 캐릭터 위 상태 글자 (맨 위에 그림)
  let lastLv = null;
  let screenFlash = 0; // 화면 전체 번쩍임
  let bubble = null; // 용사 말풍선
  function drawBubble() {
    ctx.save();
    ctx.font = '8px Galmuri7, monospace';
    const w = Math.round(ctx.measureText(bubble.text).width) + 8, hgt = 13;
    const pop = Math.min(1, (3.2 - bubble.life) * 8);
    const bx = Math.round(Math.max(cam + 2, Math.min(cam + W - w - 2, hero.x - w / 2)));
    const by = Math.round(hero.y - 44 - (1 - pop) * 4);
    ctx.globalAlpha = Math.min(1, bubble.life * 2);
    ctx.fillStyle = '#1a0f14'; ctx.fillRect(bx - 1, by - 1, w + 2, hgt + 2);
    ctx.fillStyle = '#fff6e0'; ctx.fillRect(bx, by, w, hgt);
    const tx = Math.round(Math.max(bx + 3, Math.min(bx + w - 6, hero.x - 2)));
    ctx.fillStyle = '#1a0f14'; ctx.fillRect(tx - 1, by + hgt + 1, 5, 2); ctx.fillStyle = '#fff6e0'; ctx.fillRect(tx, by + hgt, 3, 2); ctx.fillRect(tx + 1, by + hgt + 2, 1, 1);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = Math.min(1, bubble.life * 2); pxText(bubble.text, bx + w / 2, by + 10, '#1a0f14', null); ctx.restore();
  }
  function step(dt) {
    // 레벨이 크게 내려가면(환생·강등) 이미 나와 있던 몬스터도 새 레벨에 맞게 약해지게
    if (lastLv != null && st.lv < lastLv) {
      for (const m of mobs) { if (m.dying) continue; const r = m.hp / m.maxHp; m.maxHp = monsterHp(st.lv, m.elite); m.hp = Math.max(1, Math.ceil(m.maxHp * r)); }
    }
    lastLv = st.lv;
    const cls = CLASSES[st.cls];
    hero.t += dt;
    if (hero.anim) { hero.animT += dt; if (hero.animT >= hero.animDur) hero.anim = null; }
    if (shake > 0) shake -= dt;
    if (banner) { banner.life -= dt; if (banner.life <= 0) banner = null; }
    if (fadeDir) {
      fade += fadeDir * dt * 2;
      if (fadeDir > 0 && fade >= 1) { fade = 1; doSwap(); }
      if (fadeDir < 0 && fade <= 0) { fade = 0; fadeDir = 0; }
    }
    syncBoss(st);

    // 카메라: 히어로가 화면 35% 지점에 오도록 부드럽게
    const camTarget = hero.x - VX - VW * 0.35;
    cam += (camTarget - cam) * Math.min(1, dt * 3);

    if (pillar) { pillar.life -= dt; if (pillar.life <= 0) pillar = null; }
    if (screenFlash > 0) screenFlash -= dt;
    if (bubble) { bubble.life -= dt; if (bubble.life <= 0) bubble = null; }
    if (hero.jump) { hero.jump.t += dt; if (hero.jump.t >= hero.jump.dur) hero.jump = null; }
    if (hero.dash) {
      const d = hero.dash; d.t += dt;
      const k = Math.min(1, d.t / d.dur);
      hero.x = d.from + (d.to - d.from) * k;
      ghosts.push({ x: hero.x, y: hero.y, face: hero.face, life: 0.25 });
      if (k >= 1) hero.dash = null;
      updateFx(dt); return;
    }
    if (st.dead) { hero.state = 'dead'; stepPet(dt, []); updateFx(dt); return; }

    if (boss) {
      boss.t += dt;
      if (boss.flash > 0) boss.flash -= dt;
      if (!boss.defeated) {
        const d = boss.x - hero.x;
        const want = cls.attack === 'melee' ? reach(boss) : Math.max(60, reach(boss) + 30);
        if (Math.abs(d) > want + 2) { moveHero(Math.sign(d), 0, dt, 30); hero.state = 'run'; }
        else {
          hero.state = 'fight'; hero.face = d < 0 ? -1 : 1;
          hero.atkT -= dt;
          if (hero.atkT <= 0) { hero.atkT = cls.atkInterval; attack(boss, st); }
        }
      } else hero.state = 'idle';
      stepPet(dt, [boss]);
      updateFx(dt);
      return;
    }

    // 몬스터 유지
    const alive = aliveMobs();
    if (alive.length < 4 && !fadeDir) {
      if (alive.length === 0 && mobs.length === 0) { spawn(false); }
      if (Math.random() < dt * 1.2) spawn(true);
    }
    // 화면 왼쪽으로 많이 벗어난 몬스터 정리
    mobs = mobs.filter((m) => m.x > cam - 60 && !m.gone);

    // 몬스터 행동: 배회 + 가까우면 다가옴
    for (const m of mobs) {
      m.t += dt;
      if (m.flash > 0) m.flash -= dt;
      if (m.lunge > 0) m.lunge -= dt;
      if (m.dying) { m.dying += dt; if (m.kvx) { m.x += m.kvx * dt; m.y += m.kvy * dt; m.kvy += 260 * dt; } if (m.dying > 0.35) m.gone = true; continue; }
      if (m.slow > 0) m.slow -= dt;
      if (m.dot) { m.dot.t -= dt; if (m.dot.t <= 0) { m.dot.t = 0.5; m.dot.left -= 1; damage(m, m.dot.dmg, m.dot.color, true); if (m.dot.left <= 0) m.dot = null; } if (m.dying) continue; }
      const d = dist(m, hero);
      const slowK = m.slow > 0 ? 0.35 : 1;
      if (d < 60) {
        const sp = 14 * slowK;
        if (d > 12) { m.x += ((hero.x - m.x) / d) * sp * dt; m.y += ((hero.y - m.y) / d) * sp * dt; }
        else if (Math.random() < dt * 0.8) { m.lunge = 0.15; hero.blink = 0.12; }
        m.face = hero.x < m.x ? -1 : 1;
      } else {
        m.wanderT -= dt;
        if (m.wanderT <= 0) { m.wanderT = rng(1, 3); m.vx = rng(-8, 8); m.vy = rng(-6, 6); }
        m.x += m.vx * dt * slowK; m.y += m.vy * dt * slowK;
        if (m.vx) m.face = Math.sign(m.vx);
      }
      m.y = Math.max(playTop + 4, Math.min(playBottom, m.y));
    }

    // 히어로: 가장 가까운 몬스터를 찾아가서 공격, 없으면 오른쪽으로 탐험
    const target = alive.sort((a, b) => dist(a, hero) - dist(b, hero))[0];
    if (target && dist(target, hero) < VW * 0.9) {
      const d = dist(target, hero);
      if (d > cls.range) {
        hero.state = 'run';
        moveHero((target.x - hero.x) / d, (target.y - hero.y) / d, dt, 34);
      } else {
        hero.state = 'fight';
        hero.face = target.x >= hero.x ? 1 : -1;
        hero.atkT -= dt;
        if (hero.atkT <= 0) { hero.atkT = cls.atkInterval; attack(target, st); }
      }
    } else {
      hero.state = 'run';
      if (!hero.wy || Math.abs(hero.wy - hero.y) < 2) hero.wy = rng(playTop + 8, playBottom - 4);
      moveHero(1, Math.sign(hero.wy - hero.y) * 0.4, dt, 30);
    }

    // 맵 전환 체크
    if (!fadeDir && (metersAcc >= MAP_CHANGE_METERS || mapKills >= MAP_CHANGE_KILLS)) changeMap();
    stepPet(dt, aliveMobs());
    updateFx(dt);
  }

  function moveHero(dx, dy, dt, speed) {
    const len = Math.hypot(dx, dy) || 1;
    const mx = (dx / len) * speed * dt, my = (dy / len) * speed * dt;
    hero.x += mx; hero.y += my;
    hero.y = Math.max(playTop + 6, Math.min(playBottom, hero.y));
    if (Math.abs(mx) > 0.01) hero.face = mx > 0 ? 1 : -1;
    const m = Math.hypot(mx, my) / PX_PER_M;
    metersAcc += m;
    onMove?.(m);
  }

  function updateFx(dt) {
    if (hero.blink > 0) hero.blink -= dt;
    // 투사체
    for (const s of shots) {
      if (s.kind === 'pierce') {
        s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.ang = Math.atan2(s.vy, s.vx);
        for (const m of (boss ? [boss] : aliveMobs())) if (!s.hitSet.has(m) && Math.abs(m.x - s.x) < 9 && Math.abs((m.y - 8) - s.y) < 12) { s.hitSet.add(m); damage(m, s.dmg, '#c8fff0'); burst(m.x, m.y - 8, '#c8fff0', 5, 30); }
        parts.push({ x: s.x, y: s.y, vx: 0, vy: 0, life: 0.25, color: '#c8fff0', nograv: true, sz: 2 });
        if (s.life <= 0) s.done = true;
        continue;
      }
      const t = s.target;
      const tx = t.x, ty = t.y - (t.isBoss ? 18 : 8);
      const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
      const sp = s.kind === 'arrow' ? 170 : s.kind === 'fireball' ? 90 : s.kind === 'pet' ? 110 : s.kind === 'dagger' ? 210 : s.kind === 'wave' ? 140 : 120;
      if (d < 4 || (t.dying && !t.isBoss)) {
        s.done = true;
        if (s.aoe) {
          ring(tx, ty, '#ff9b3d', s.aoe); shake = 0.25;
          burst(tx, ty, '#ff6b3d', 22, 60); burst(tx, ty, '#ffd23d', 12, 40);
          for (const m of targetsNear({ x: tx, y: ty + 8 }, s.aoe)) damage(m, s.dmg, '#ffb347');
        } else if (!t.dying || t.isBoss) {
          damage(t, s.dmg, s.kind === 'ice' ? '#bfefff' : s.kind === 'dagger' ? '#b8ffb8' : s.big ? '#9be7ff' : '#ffffff');
          if (s.slow && !t.isBoss) { t.slow = s.slow; burst(tx, ty, '#bfefff', 6, 25); }
          if (s.poison && !t.isBoss && !t.dying) t.dot = { left: 3, t: 0.5, dmg: s.poison, color: '#7cff7c' };
          if (s.kind === 'wave') ring(tx, ty, '#ffe08a', 14);
        }
        continue;
      }
      s.x += (dx / d) * sp * dt; s.y += (dy / d) * sp * dt;
      s.ang = Math.atan2(dy, dx);
      if (s.kind !== 'arrow' && s.kind !== 'dagger' && Math.random() < 0.7) {
        parts.push({ x: s.x, y: s.y, vx: rng(-8, 8), vy: rng(-8, 8), life: 0.25, color: s.kind === 'pet' ? s.color : s.kind === 'ice' ? pick(['#bfefff', '#ffffff']) : s.kind === 'wave' ? '#ffe08a' : s.kind === 'fireball' ? pick(['#ff6b3d', '#ffd23d']) : (st.tier >= 2 ? '#ff6b6b' : '#7cf0a0'), nograv: true });
      }
    }
    shots = shots.filter((s) => !s.done);
    for (const f of falls) {
      f.t += dt;
      if (f.t < 0) continue;
      const k = Math.min(1, f.t / f.dur);
      f.cx = f.x + (f.tx - f.x) * k; f.cy = f.y + (f.ty - 6 - f.y) * k;
      if (f.kind === 'meteor') parts.push({ x: f.cx + rng(-3, 3), y: f.cy + rng(-3, 3), vx: -10, vy: -10, life: 0.4, color: pick(['#ff6b3d', '#ffd23d', '#5a3a2a']), nograv: true, sz: 2 });
      if (k >= 1 && !f.done) { f.done = true; f.hit?.(); }
    }
    falls = falls.filter((f) => !f.done);
    for (const b of bolts) b.life -= dt;
    bolts = bolts.filter((b) => b.life > 0);
    for (const g of ghosts) g.life -= dt;
    ghosts = ghosts.filter((g) => g.life > 0);
    if (ghosts.length > 20) ghosts.splice(0, ghosts.length - 20);
    for (const sl of slashes) sl.life -= dt;
    slashes = slashes.filter((sl) => sl.life > 0);
    for (const c of clones) {
      c.life -= dt; c.atkT -= dt; c.t = (c.t || 0) + dt;
      const tg = (boss ? [boss] : aliveMobs()).sort((a, b) => dist(a, c) - dist(b, c))[0];
      if (tg) {
        const d = dist(tg, c);
        if (d > 12) { c.x += ((tg.x - c.x) / d) * 50 * dt; c.y += ((tg.y - c.y) / d) * 50 * dt; c.face = tg.x >= c.x ? 1 : -1; }
        else if (c.atkT <= 0) { c.atkT = 0.35; c.swing = 0.15; damage(tg, c.dmg, '#d4b5ff'); }
      }
      if (c.swing > 0) c.swing -= dt;
      if (c.life <= 0) burst(c.x, c.y - 8, '#6b5b95', 8);
    }
    clones = clones.filter((c) => c.life > 0);
    for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.nograv) p.vy += 120 * dt; }
    parts = parts.filter((p) => p.life > 0);
    if (parts.length > 300) parts.splice(0, parts.length - 300);
    for (const r of rings) { r.life -= dt; r.r += (r.max - r.r) * dt * 10; }
    rings = rings.filter((r) => r.life > 0);
    for (const f of floats) { f.life -= dt; f.y -= 16 * dt; if (f.pop) f.t = (f.t || 0) + dt; }
    floats = floats.filter((f) => f.life > 0);
    if (floats.length > 30) floats.splice(0, floats.length - 30);
    for (const c of coins) { c.t += dt; c.life -= dt; c.y += c.vy * dt; c.vy += 200 * dt; if (c.y > c.gy) { c.y = c.gy; c.vy *= -0.4; } }
    coins = coins.filter((c) => c.life > 0);
  }

  // 도트 글자: 가운데 정렬을 직접 계산해 정수 좌표에 찍음 (반 픽셀에 걸리면 글자가 뭉개짐)
  function pxText(text, cx, y, color, shadow = '#000') {
    ctx.save();
    ctx.font = '8px Galmuri7, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const w = Math.round(ctx.measureText(text).width);
    const lx = Math.round(cx - w / 2), ly = Math.round(y);
    if (shadow) { ctx.fillStyle = shadow; ctx.fillText(text, lx, ly + 1); }
    ctx.fillStyle = color; ctx.fillText(text, lx, ly);
    ctx.restore();
  }

  // ── 그리기 ──────────────────────────────────────────
  function mobFrame(m) {
    const fr = anim(m.name, 'run');
    return fr[Math.floor(m.t * 8) % fr.length];
  }

  function render() {
    heroLabel = null;
    const cls = CLASSES[st.cls];
    const theme = MAPS[mapIdx];
    const src = tintedSheet(theme.kind === 'dungeon' ? theme.filter : theme.propFilter);
    const sx = shake > 0 ? rng(-shakeAmp, shakeAmp) : 0, sy = shake > 0 ? rng(-shakeAmp, shakeAmp) : 0;
    if (shake <= 0) shakeAmp = 1.5;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.translate(Math.round(-cam + sx) , Math.round(sy));

    // 바닥 + (던전: 벽 / 실외: 숲 가장자리) + 소품
    const out = theme.kind === 'outdoor';
    const srcOf = (name, isProp = true) => (frames[name]?.img ? (isProp ? tintedSheet(theme.propFilter, frames[name].img) : frames[name].img) : src);
    const c0 = Math.floor(cam / TILE) - 1, c1 = c0 + Math.ceil(W / TILE) + 3;
    for (let ix = c0; ix < c1; ix++) {
      const col = column(ix);
      const x = ix * TILE;
      if (theme.kind === 'cave') {
        // 동굴 테마: 타일 크기(16/32)만큼 칸을 묶어서 그림
        const T = theme.tile || 32, step = T / TILE;
        if (((ix % step) + step) % step !== 0) continue;
        let w = 0;
        for (let y = wallBottom; y > -T; y -= T) {
          const n = y === wallBottom && col.wallBase ? col.wallBase : col.walls[w++ % 12];
          draw(ctx, n, x, y, { anchorX: 0, src: frames[n]?.img });
        }
        let r = 0;
        for (let y = wallBottom; y < H + T; y += T) { const n = col.rows[r++ % 60]; draw(ctx, n, x, y + T, { anchorX: 0, src: frames[n]?.img }); }
      } else if (out) {
        let r = 0;
        for (let y = 0; y < H + TILE; y += TILE) { const n = col.rows[r++ % 60]; draw(ctx, n, x, y + TILE, { anchorX: 0, src: srcOf(n, false) }); }
      } else {
        for (let y = wallBottom - TILE; y > -TILE; y -= TILE) draw(ctx, 'wall_mid', x, y, { anchorX: 0, src });
        draw(ctx, 'wall_mid', x, wallBottom, { anchorX: 0, src });
        draw(ctx, 'wall_top_mid', x, wallBottom - TILE * 2 + 2, { anchorX: 0, src });
        if (col.banner) draw(ctx, col.banner, x, wallBottom, { anchorX: 0, src });
        let r = 0;
        for (let y = wallBottom; y < H + TILE; y += TILE) draw(ctx, col.rows[r++ % 60], x, y + TILE, { anchorX: 0, src });
      }
    }
    if (out) {
      // 위쪽 숲 가장자리 (두 줄로 겹쳐 그림)
      for (let ix = c0 - 3; ix < c1; ix++) {
        const col = column(ix);
        if (col.edge) {
          draw(ctx, col.edge, ix * TILE + 8, wallBottom - 18, { src: srcOf(col.edge) });
          draw(ctx, col.edge, ix * TILE + 32, wallBottom + 4, { src: srcOf(col.edge) });
        }
      }
    }
    // 바닥 웅덩이/용암 줄기 (소품보다 먼저)
    for (let ix = c0 - 4; ix < c1; ix++) {
      const col = column(ix);
      if (col.decal) { const f = frames[col.decal.name]; if (f) draw(ctx, col.decal.name, ix * TILE, wallBottom + TILE * Math.round((playTop - wallBottom + 24 + col.decal.fy * (playBottom - playTop - 8)) / TILE), { anchorX: 0, src: f.img }); }
    }
    for (let ix = c0 - 2; ix < c1; ix++) {
      const col = column(ix);
      if (col.prop) draw(ctx, col.prop.name, ix * TILE + 8 + col.prop.dx, playTop + 10 + col.prop.fy * (playBottom - playTop - 10), { src: srcOf(col.prop.name), alpha: 0.95 });
    }
    // 벽 아래 그림자
    if (!out) { ctx.fillStyle = theme.kind === 'cave' && !theme.tile ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.25)'; ctx.fillRect(cam - 20, wallBottom, W + 40, theme.kind === 'cave' ? 5 : 4); }

    // 엔티티 (y 정렬)
    const ents = [...mobs.map((m) => ({ y: m.y, m })), { y: hero.y, hero: true }];
    if (st.cos?.pet) ents.push({ y: pet.y + (st.cos.pet.fly ? 20 : 0), pet: true });
    if (boss) ents.push({ y: boss.y, m: boss });
    ents.sort((a, b) => a.y - b.y);
    // 오라 입자는 캐릭터 뒤에
    for (const p of parts) { if (!p.behind) continue; ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 3)) * 0.85; drawParticle(ctx, p); }
    ctx.globalAlpha = 1;
    // 잔상 · 분신 (몸 실루엣을 반투명하게)
    const bodyName = `${cls.body}_${st.gender}`;
    for (const g of ghosts) drawShadowHero(bodyName, g.x, g.y, g.face, Math.max(0, g.life * 1.6), '#6b5b95');
    for (const c of clones) drawShadowHero(bodyName, c.x, c.y, c.face, Math.min(0.75, c.life), '#2a1650', c.swing > 0, c.t);
    for (const e of ents) {
      if (e.hero) drawHero(st, cls);
      else if (e.pet) drawPet();
      else drawMob(e.m, src);
    }

    // 투사체
    for (const s of shots) {
      if (s.kind === 'arrow') {
        if (s.big) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#9be7ff'; ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4); ctx.globalAlpha = 1; }
        draw(ctx, 'weapon_arrow', s.x, s.y, { rot: (s.ang || 0) + Math.PI / 2, anchorY: 0.5 });
      } else if (s.kind === 'pierce') {
        ctx.globalAlpha = 0.6; ctx.fillStyle = '#3ad6b0'; ctx.fillRect(Math.round(s.x) - 3, Math.round(s.y) - 3, 6, 6); ctx.globalAlpha = 1;
        draw(ctx, 'weapon_arrow', s.x, s.y, { rot: (s.ang || 0) + Math.PI / 2, anchorY: 0.5, scale: 1.5 });
      } else if (s.kind === 'dagger') draw(ctx, 'weapon_knife', s.x, s.y, { rot: (s.ang || 0) + Math.PI / 2, anchorY: 0.5 });
      else if (s.kind === 'ice') {
        const x = Math.round(s.x), y = Math.round(s.y);
        ctx.fillStyle = '#5fb7ff'; ctx.fillRect(x - 3, y - 1, 7, 3); ctx.fillRect(x - 1, y - 3, 3, 7);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 3, 3);
      } else if (s.kind === 'wave') {
        const x = Math.round(s.x), y = Math.round(s.y);
        ctx.fillStyle = '#ffe08a'; ctx.fillRect(x - 1, y - 7, 3, 14); ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y - 5, 1, 10);
      }
      else if (s.kind === 'pet') {
        ctx.fillStyle = s.color; ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 2, 2);
      } else if (s.kind === 'fireball') {
        ctx.fillStyle = '#ff6b3d'; ctx.fillRect(Math.round(s.x) - 4, Math.round(s.y) - 4, 8, 8);
        ctx.fillStyle = '#ffd23d'; ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4);
      } else {
        ctx.fillStyle = st.tier >= 2 ? '#ff6b6b' : '#7cf0a0';
        ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 2, 2);
      }
    }
    // 하늘에서 떨어지는 것 (성검 · 화살비 · 메테오)
    for (const f of falls) {
      if (f.t < 0 || f.cx == null) continue;
      if (f.kind === 'sword') { ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff4b0'; ctx.fillRect(Math.round(f.cx) - 6, -10, 12, Math.round(f.cy) + 10); ctx.globalAlpha = 1; draw(ctx, f.sprite, f.cx, f.cy, { rot: Math.PI, anchorY: 0.1, scale: 2.5 }); }
      else if (f.kind === 'arrow') draw(ctx, 'weapon_arrow', f.cx, f.cy, { rot: Math.PI - 0.3, anchorY: 0.5 });
      else { const x = Math.round(f.cx), y = Math.round(f.cy); ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x - 7, y - 7, 14, 14); ctx.fillStyle = '#ff6b3d'; ctx.fillRect(x - 6, y - 6, 12, 12); ctx.fillStyle = '#ffd23d'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 2, 2); }
    }
    // 번개 (지그재그)
    for (const b of bolts) {
      ctx.globalAlpha = Math.min(1, b.life * 4); ctx.fillStyle = b.color;
      for (let i = 0; i < b.pts.length - 1; i++) {
        const [x1, y1] = b.pts[i], [x2, y2] = b.pts[i + 1];
        const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 2));
        for (let j = 0; j <= n; j++) { const k = j / n; const jit = j % 4 === 2 ? rng(-3, 3) : 0; ctx.fillRect(Math.round(x1 + (x2 - x1) * k + jit + (b.off || 0)), Math.round(y1 + (y2 - y1) * k + jit), 1, 1); }
      }
      ctx.globalAlpha = 1;
    }
    // 베기 자국 (X)
    for (const sl of slashes) {
      ctx.globalAlpha = Math.min(1, sl.life * 4); ctx.fillStyle = sl.color;
      for (let i = -6; i <= 6; i++) { ctx.fillRect(Math.round(sl.x + i), Math.round(sl.y + i), 1, 1); ctx.fillRect(Math.round(sl.x + i), Math.round(sl.y - i), 1, 1); }
      ctx.globalAlpha = 1;
    }
    for (const c of coins) { const fr = anim('coin'); draw(ctx, fr[Math.floor(c.t * 12) % fr.length], c.x, c.y, { alpha: Math.min(1, c.life * 3) }); }
    for (const r of rings) {
      ctx.globalAlpha = Math.max(0, r.life * 3); ctx.strokeStyle = r.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(Math.round(r.x), Math.round(r.y), r.r, r.r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const p of parts) {
      if (p.behind) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 3));
      drawParticle(ctx, p);
    }
    ctx.globalAlpha = 1;
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      if (f.pop) {
        // 숫자가 '퍽' 하고 커졌다가 제자리로
        const k = Math.max(1, f.pop - (f.t || 0) * 8);
        ctx.save(); ctx.translate(Math.round(f.x), Math.round(f.y)); ctx.scale(k, k); pxText(f.text, 0, 0, f.color); ctx.restore();
      } else pxText(f.text, f.x, f.y, f.color);
    }
    ctx.globalAlpha = 1;
    if (pillar) {
      const a = Math.min(1, pillar.life / 0.6);
      const hx = Math.round(hero.x), w = 6 + Math.round(10 * a);
      ctx.globalAlpha = 0.35 * a; ctx.fillStyle = pillar.pal.main; ctx.fillRect(hx - w, -10, w * 2, hero.y + 10);
      ctx.globalAlpha = 0.8 * a; ctx.fillStyle = pillar.pal.light; ctx.fillRect(hx - 3, -10, 6, hero.y + 10);
      ctx.globalAlpha = 1;
    }
    if (heroLabel) pxText(heroLabel.label, heroLabel.x, heroLabel.ty, '#ffffff');
    if (bubble) drawBubble();
    if (screenFlash > 0) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(0.85, screenFlash * 1.4); ctx.fillStyle = '#fffbe8'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore(); }
    ctx.globalAlpha = 1;

    // 화면 고정 요소
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (theme.kind === 'cave' && theme.tile) {
      // 동굴 천장 어둠 + 가장자리 비네트
      const tg = ctx.createLinearGradient(0, 0, 0, wallBottom + 6);
      tg.addColorStop(0, 'rgba(8,6,10,0.85)'); tg.addColorStop(0.7, 'rgba(8,6,10,0.25)'); tg.addColorStop(1, 'rgba(8,6,10,0)');
      ctx.fillStyle = tg; ctx.fillRect(0, 0, W, wallBottom + 6);
      const vg = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, theme.glow || 'rgba(0,0,0,0.45)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    if (theme.kind === 'outdoor') {
      const tg = ctx.createLinearGradient(0, 0, 0, wallBottom + 10);
      tg.addColorStop(0, 'rgba(10,20,10,0.55)'); tg.addColorStop(1, 'rgba(10,20,10,0)');
      ctx.fillStyle = tg; ctx.fillRect(0, 0, W, wallBottom + 10);
    }
    const grad = ctx.createLinearGradient(0, playBottom, 0, H);
    grad.addColorStop(0, 'rgba(20,10,16,0)'); grad.addColorStop(1, 'rgba(20,10,16,0.8)');
    ctx.fillStyle = grad; ctx.fillRect(0, playBottom, W, H - playBottom);
    if (banner) {
      ctx.globalAlpha = Math.min(1, banner.life * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, playTop + 6, W, 14);
      pxText(banner.text, W / 2, playTop + 16, '#f7c548', null);
      ctx.globalAlpha = 1;
    }
    if (fade > 0) { ctx.fillStyle = `rgba(10,4,8,${fade})`; ctx.fillRect(0, 0, W, H); }
  }

  function drawMob(m, src) {
    const name = m.isBoss ? anim(m.name, 'idle')[Math.floor(m.t * 6) % anim(m.name, 'idle').length] : mobFrame(m);
    const s = m.isBoss ? (m.scale || 2) : 1;
    const f = frames[name];
    const h = (f?.h || 16) * s;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(Math.round(m.x - 6 * s), Math.round(m.y - 2), 12 * s, 3);
    if (m.isBoss && m.defeated) {
      draw(ctx, name, m.x, m.y + footPad(name) * s, { flip: true, scale: s, alpha: 0.35, rot: 0 });
      draw(ctx, 'chest_full_open_anim_f2', m.x, m.y + 2);
      return;
    }
    const alpha = m.dying ? Math.max(0, 1 - m.dying / 0.35) : 1;
    const lx = m.lunge > 0 ? m.face * 3 : 0;
    // 보스는 그림 아래 투명 여백만큼 내려서 발이 그림자에 닿게
    const bob = m.isBoss ? Math.round(Math.sin(m.t * 2) * 1) + Math.min(...anim(m.name, 'idle').map(footPad)) * s : 0;
    draw(ctx, name, m.x + lx, m.y + bob, { flip: m.face < 0, alpha, scale: s });
    if (m.flash > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      draw(ctx, name, m.x + lx, m.y + bob, { flip: m.face < 0, alpha: 0.6, scale: s });
      ctx.restore();
    }
    if (!m.isBoss && !m.dying && m.hp < m.maxHp) {
      const top = m.y - h - 4;
      ctx.fillStyle = '#000'; ctx.fillRect(Math.round(m.x - 7), Math.round(top), 14, 3);
      ctx.fillStyle = '#d64c4c'; ctx.fillRect(Math.round(m.x - 6), Math.round(top + 1), Math.max(0, 12 * m.hp / m.maxHp), 1);
    }
    if (m.elite && !m.dying) {
      pxText('ELITE', m.x, m.y - h - 7, '#f7c548');
    }
  }

  // 몸 실루엣을 색으로 칠한 반투명 그림자 (잔상·분신용)
  const shadowCv = document.createElement('canvas'); shadowCv.width = 32; shadowCv.height = 32;
  const shadowG = shadowCv.getContext('2d');
  function drawShadowHero(body, x, y, face, alpha, color, swing = false, t = 0) {
    const fr = anim(body, 'run'); const name = fr[Math.floor((t || hero.t) * 10) % fr.length];
    const f = frames[name]; if (!f) return;
    shadowG.clearRect(0, 0, 32, 32); shadowG.globalCompositeOperation = 'source-over';
    shadowG.drawImage(f.img || atlasSheet, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    shadowG.globalCompositeOperation = 'source-atop'; shadowG.fillStyle = color; shadowG.globalAlpha = 0.75; shadowG.fillRect(0, 0, 32, 32); shadowG.globalAlpha = 1;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(Math.round(x), Math.round(y)); ctx.scale(face, 1);
    ctx.drawImage(shadowCv, 0, 0, f.w, f.h, -Math.round(f.w / 2), -f.h, f.w, f.h);
    if (swing) { ctx.fillStyle = '#d4b5ff'; ctx.fillRect(4, -14, 6, 1); ctx.fillRect(8, -16, 2, 5); }
    ctx.restore();
  }

  function drawHero(st, cls) {
    const body = `${cls.body}_${st.gender}`;
    const x = Math.round(hero.x), y0 = Math.round(hero.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x - 6, y0 - 2, 12, 3);
    const y = hero.jump ? y0 - Math.round(Math.sin(Math.PI * hero.jump.t / hero.jump.dur) * 14) : y0;
    if (hero.state === 'dead') {
      draw(ctx, anim(body, 'idle')[0], x, y - 4, { rot: -Math.PI / 2, alpha: 0.6, anchorY: 0.5 });
      draw(ctx, 'skull', x + 2, y - 16 + Math.sin(hero.t * 3) * 2);
      return;
    }
    const pal = auraPalette(st.tier, st.cos?.aura, st.cls);
    if (pal) {
      drawAuraBack(ctx, st.tier, x, y, hero.t, pal, st.cls);
      parts.push(...auraParticles(st.tier, hero.x, hero.y, pal, st.cls));
    }
    if (st.cos?.trail && hero.state === 'run') trailParticles(st.cos.trail);
    const kind = hero.state === 'run' ? 'run' : 'idle';
    const fr = anim(body, kind);
    let name = fr[Math.floor(hero.t * (kind === 'run' ? 10 : 6)) % fr.length];
    if (hero.blink > 0) name = anim(body, 'hit')[0] || name;
    const k = hero.anim ? hero.animT / hero.animDur : 0;
    const lean = (hero.anim === 'thrust' || hero.anim === 'slash') ? Math.sin(k * Math.PI) * 2 : 0;
    const spread = st.obese ? BODY.spread : 1;
    if (st.obese) {
      const label = '상태이상: 비만';
      const ty = y - 30 + Math.round(Math.sin(hero.t * 3) * 0.6);
      heroLabel = { label, x, ty };
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(hero.face, 1);
    drawGear(ctx, st.tier, st.cls, name, lean, 0, hero.t, true);
    ctx.save(); ctx.scale(spread, 1);
    draw(ctx, name, lean, 0, { src: tierSrc(st.tier, st.cls) });
    ctx.restore();
    drawGear(ctx, st.tier, st.cls, name, lean, 0, hero.t, false);
    if (spread !== 1) ctx.translate((spread - 1) * 6, 0);
    // 무기
    const wpn = st.cos?.weapon || cls.weapons[st.tier];
    if (cls.attack === 'melee') {
      let rot = 0.35, wx = 5, wy = -9;
      if (hero.anim === 'slash') rot = -0.9 + k * 2.6;
      else if (hero.anim === 'thrust') { rot = Math.PI / 2; wx = 3 + Math.sin(k * Math.PI) * 8; wy = -8; }
      else if (hero.anim === 'spin') { rot = k * Math.PI * 4; wx = 0; wy = -10; }
      drawWeaponFx(ctx, wpn, wx + lean, wy, { rot, anchorY: 0.9, glowScale: scale }, st.tier, pal, hero.t);
    } else if (cls.attack === 'arrow') {
      const pull = hero.anim === 'shoot' ? -Math.sin(k * Math.PI) * 2 : 0;
      drawWeaponFx(ctx, wpn, 7 + pull, -6, { anchorY: 0.75, glowScale: scale }, st.tier, pal, hero.t);
    } else {
      const raise = hero.anim === 'cast' ? -Math.sin(k * Math.PI) * 5 : 0;
      drawWeaponFx(ctx, wpn, 7, -2 + raise, { anchorY: 1, rot: 0.1, glowScale: scale }, st.tier, pal, hero.t);
      if (hero.anim === 'cast') { ctx.fillStyle = st.tier >= 2 ? '#ff6b6b' : '#7cf0a0'; ctx.fillRect(6, -32 + raise, 3, 3); }
    }
    ctx.restore();
    if (pal) drawAuraFront(ctx, st.tier, x, y, hero.t, pal, st.cls);
  }

  function trailParticles(kind) {
    parts.push(...makeTrail(kind, hero.x - hero.face * 4, hero.y - 1, hero.t, hero.face));
  }

  // ── 펫 ─────────────────────────────────────────────
  function petDamage(it) { return heroDamage(st.lv, st.tier, 1) * 0.45 * (it.power || 1); }
  function stepPet(dt, targets) {
    const it = st.cos?.pet;
    if (!it) return;
    pet.t += dt;
    const homeX = hero.x - 14 * hero.face, homeY = hero.y + 3;
    if (!pet.y) { pet.x = homeX; pet.y = homeY; }
    const goTo = (tx, ty, sp) => {
      const dx = tx - pet.x, dy = ty - pet.y, d = Math.hypot(dx, dy);
      if (d < 1) { pet.moving = false; return d; }
      const m = Math.min(d, sp * dt);
      pet.x += (dx / d) * m; pet.y += (dy / d) * m;
      if (Math.abs(dx) > 0.5) pet.face = dx > 0 ? 1 : -1;
      pet.moving = true;
      return d;
    };
    if (st.dead) { goTo(hero.x - 10, hero.y + 2, 20); return; }
    if (pet.mode === 'dash') {
      const t = pet.target;
      if (!t || (t.dying && !t.isBoss) || (t.isBoss && t.defeated)) { pet.mode = 'back'; return; }
      const d = goTo(t.x - 6 * Math.sign(t.x - pet.x || 1), t.y + 1, it.power > 1.5 ? 70 : 95);
      if (d < 3) { damage(t, petDamage(it), '#b8ffb8'); burst(t.x, t.y - 6, '#ffffff', 4, 30); pet.mode = 'back'; }
      return;
    }
    const d = goTo(homeX, homeY, pet.mode === 'back' ? 80 : 45);
    if (pet.mode === 'back' && d < 4) pet.mode = 'follow';
    pet.atkT -= dt;
    if (pet.atkT > 0 || pet.mode !== 'follow') return;
    const t = targets.filter((m) => !m.dying && !(m.isBoss && m.defeated) && dist(m, pet) < 90).sort((a, b) => dist(a, pet) - dist(b, pet))[0];
    if (!t) return;
    pet.atkT = it.power >= 1.6 ? 2.2 : 1.6;
    pet.face = t.x >= pet.x ? 1 : -1;
    if (it.atk === 'dash') { pet.mode = 'dash'; pet.target = t; }
    else shots.push({ kind: 'pet', color: it.shot, x: pet.x, y: pet.y - (it.fly ? 18 : 8), target: t, dmg: petDamage(it) });
  }
  function drawPet() {
    const it = st.cos?.pet;
    if (!it) return;
    const fly = it.fly ? 12 + Math.sin(pet.t * 5) * 2 : 0;
    const fr = it.fly || pet.moving ? Math.floor(pet.t * (pet.moving ? 10 : 5)) % 4 : 0;
    const x = Math.round(pet.x), y = Math.round(pet.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 4, y - 1, 8, 2);
    ctx.save(); ctx.translate(x, Math.round(y - fly)); ctx.scale(pet.face, 1);
    draw(ctx, `pet_${it.pet}_${fr}`, 0, 0);
    ctx.restore();
  }

  // 전직·환생 연출: 빛기둥 + 충격파 + 빛가루
  // 주변 몬스터를 빛으로 싹 정리 (보상 없이 사라짐) — 환생할 때
  function purge(color = '#ffffff') {
    for (const m of mobs) { if (m.dying) continue; m.dying = 0.01; burst(m.x, m.y - 6, color, 14, 60); burst(m.x, m.y - 6, '#fff4b0', 8, 40); }
    shots = [];
    for (let i = 0; i < 4; i++) setTimeout(() => ring(hero.x, hero.y - 6, i % 2 ? '#ffffff' : color, 40 + i * 30), i * 120);
  }
  function celebrate(text, tier, opts = {}) {
    const pal = auraPalette(Math.max(1, tier), st.cos?.aura, st.cls);
    if (opts.purge) { purge(pal.light); screenFlash = 0.6; }
    pillar = { life: 1.8, pal };
    shake = 0.6;
    for (let i = 0; i < 3; i++) setTimeout(() => ring(hero.x, hero.y, i === 1 ? pal.light : pal.main, 26 + i * 14), i * 180);
    burst(hero.x, hero.y - 10, pal.light, 40, 70); burst(hero.x, hero.y - 10, '#ffffff', 20, 50);
    for (let i = 0; i < 24; i++) parts.push({ x: hero.x + rng(-14, 14), y: hero.y - rng(0, 50), vx: 0, vy: -rng(10, 30), life: rng(0.8, 1.5), color: pick([pal.light, '#ffffff']), nograv: true, shape: 'star' });
    banner = { text, life: 2.8 };
    sfx('levelup');
  }

  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!running) { last = ts; return; }
    const dt = Math.min(0.05, (ts - (last || ts)) / 1000);
    last = ts;
    st = getState();          // 프레임당 한 번만 상태 조회
    if (hitStop > 0) { hitStop -= dt; if (shake > 0) shake -= dt; render(); return; } // 타격 정지
    step(dt);
    render();
  }

  resize();
  hero.x = 40; cam = hero.x - VX - VW * 0.35;
  for (let i = 0; i < 3; i++) spawn(false);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const vis = () => { running = !document.hidden; };
  document.addEventListener('visibilitychange', vis);
  raf = requestAnimationFrame(loop);

  return {
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); },
    forceMapChange(idx = null) { changeMap(idx); },
    celebrate,
    say(text, sec = 3.2) { bubble = { text, life: sec }; },
    // 세트 완료 = 용사의 강타: 가장 가까운 몬스터(또는 보스)를 크게 한 방
    strike(label = '세트 완료!', power = 1) {
      const t = (boss && !boss.defeated) ? boss : aliveMobs().sort((a, b) => dist(a, hero) - dist(b, hero))[0];
      hero.anim = 'slash'; hero.animT = 0; hero.animDur = 0.3;
      addFloat(label, hero.x, hero.y - 34, '#7cf0ff');
      hitStop = 0.14; kick(0.45, 3.5); screenFlash = Math.max(screenFlash, 0.25);
      vib(power > 1 ? 'heavy' : 'medium');
      sfx(`${st.cls}_skill`);
      if (!t) { ring(hero.x, hero.y - 6, '#ffffff', 40); burst(hero.x + 12 * hero.face, hero.y - 10, '#ffd23d', 24, 70); return; }
      ring(t.x, t.y - 8, '#ffffff', 60); ring(t.x, t.y - 8, '#ffd23d', 40);
      burst(t.x, t.y - 10, '#ffd23d', 30, 90); burst(t.x, t.y - 10, '#ffffff', 16, 60);
      if (t.isBoss) { // 보스 HP는 운동 시간으로 줄어서, 강타는 연출만
        t.flash = 0.2;
        floats.push({ text: String(Math.round(heroDamage(st.lv, st.tier, CLASSES[st.cls].dmg) * 6 * power)), x: t.x, y: t.y - 40, life: 1.2, color: '#ffd23d', pop: 2.4, t: 0 });
        return;
      }
      damage(t, t.hp + 1, '#ffd23d');
    },
    // 짧은 알림 연출 (최고 기록·업적 등)
    notice(text, color = '#f7c548') { banner = { text, life: 2.4 }; burst(hero.x, hero.y - 14, color, 26, 60); for (let i = 0; i < 10; i++) parts.push({ x: hero.x + rng(-12, 12), y: hero.y - rng(4, 30), vx: 0, vy: -rng(10, 24), life: rng(0.6, 1.1), color, nograv: true, shape: 'star' }); },
    // 디버그: 스킬 바로 쓰기
    testSkill(k) { const t = boss || aliveMobs().sort((a, b) => dist(a, hero) - dist(b, hero))[0]; if (!t) return false; const cls = CLASSES[st.cls]; addFloat(cls.skills[k] + '!', hero.x, hero.y - 30, '#ffd36b', 8); castSkill(st.cls, k, t, heroDamage(st.lv, st.tier, cls.dmg), st); sfx(`${st.cls}_skill`); return true; },
    mapName() { return MAPS[mapIdx].name; },
    isLight() { return !!MAPS[mapIdx].light; },
    mapIndex() { return mapIdx; },
    progress() { return { meters: Math.floor(metersAcc), kills: mapKills }; },
    resize,
  };
}
