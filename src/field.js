// 자동사냥 필드 (캔버스)
// - 캐릭터가 화면 전체를 돌아다니며 몬스터를 찾아가 사냥
// - 일정 거리 이동/처치 수 → 다음 맵(테마)으로 전환
// - 직업별 일반 공격 모션 2종 + 스킬
// - 보스 도전 모드: 큰 보스를 운동 시간 동안 계속 공격
import { anim, draw, frames, tintedSheet } from './atlas.js';
import { auraPalette, drawAuraBack, drawAuraFront, auraParticles, drawParticle } from './aura.js';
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
  let shake = 0;
  let fade = 0, fadeDir = 0, banner = null;
  let mapIdx = getState().map % MAPS.length;
  let metersAcc = getState().meters || 0;

  const hero = { x: 40, y: 0, face: 1, t: 0, state: 'run', atkT: 0.4, atkN: 0, anim: null, animT: 0, animDur: 0, combo: [], blink: 0 };
  let mobs = [], shots = [], parts = [], floats = [], rings = [], coins = [];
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
    const x = ahead ? cam + W + rng(8, 50) : cam + rng(W * 0.55, W - 8);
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

  function damage(m, dmg, color = '#ffffff') {
    if (!m || m.dying) return;
    m.hp -= dmg;
    m.flash = 0.12;
    m.x += 3 * hero.face;
    addFloat(String(Math.max(1, Math.round(dmg))), m.x + rng(-3, 3), m.y - (frames[mobFrame(m)]?.h || 16) - 2, color);
    burst(m.x, m.y - 8, '#ffffff', 3, 25);
    sfx('hit');
    if (m.isBoss) return;
    if (m.hp <= 0) {
      m.dying = 0.001;
      burst(m.x, m.y - 8, m.elite ? '#f7c548' : '#c9c9c9', m.elite ? 18 : 10);
      sfx('kill');
      const r = onKill(m.elite);
      if (r) {
        if (r.gained) addFloat(`+${r.gained}XP`, m.x, m.y - 24, '#f7c548');
        else if (r.capped && !capNotified) { capNotified = true; addFloat('오늘 사냥 XP 한도!', hero.x, hero.y - 34, '#ff9b9b'); }
        coins.push({ x: m.x, y: m.y - 6, vy: -60, life: 0.8, t: 0, gy: m.y - 2 });
      }
      mapKills++;
    }
  }
  let capNotified = false;
  let mapKills = getState().mapKills || 0;

  // ── 공격 / 스킬 ─────────────────────────────────────
  function attack(target, st) {
    const cls = CLASSES[st.cls];
    const dmg = heroDamage(st.lv, st.tier, cls.dmg);
    hero.atkN++;
    const isSkill = hero.atkN % SKILL_EVERY === 0;
    sfx(`${st.cls}_${isSkill ? 'skill' : 'atk'}`);
    if (isSkill) {
      addFloat(cls.skill + '!', hero.x, hero.y - 30, '#7cf0ff', 8);
      if (st.cls === 'warrior') {
        setAnim('spin', 0.45);
        ring(hero.x, hero.y - 8, '#ffffff', 34);
        for (const m of targetsNear(hero, 36)) damage(m, dmg * 2, '#ffe08a');
        shake = 0.2;
      } else if (st.cls === 'archer') {
        setAnim('shoot', 0.3);
        const ts = targetsNear(hero, 140).slice(0, 3);
        while (ts.length < 3) ts.push(target);
        ts.forEach((t, i) => setTimeout(() => shots.push({ kind: 'arrow', x: hero.x + 7 * hero.face, y: hero.y - 12, target: t, dmg: dmg * 1.2, big: true }), i * 90));
      } else if (st.cls === 'mage') {
        setAnim('cast', 0.4);
        shots.push({ kind: 'fireball', x: hero.x + 8 * hero.face, y: hero.y - 14, target, dmg: dmg * 2.5, aoe: 30 });
      } else {
        // 그림자 연격: 적 뒤로 순간이동 후 4연타
        burst(hero.x, hero.y - 8, '#6b5b95', 12);
        hero.x = target.x + 10 * hero.face;
        hero.face *= -1;
        burst(hero.x, hero.y - 8, '#6b5b95', 12);
        setAnim('slash', 0.5);
        for (let i = 0; i < 4; i++) setTimeout(() => { damage(target, dmg * 0.8, '#d4b5ff'); burst(target.x, target.y - 8, '#b18cff', 4); }, i * 110);
      }
      return;
    }
    // 일반 공격 (모션 번갈아)
    const alt = hero.atkN % 2 === 0;
    if (cls.attack === 'melee') {
      setAnim(alt ? 'thrust' : 'slash', 0.2);
      damage(target, dmg);
    } else if (cls.attack === 'arrow') {
      setAnim('shoot', 0.2);
      shots.push({ kind: 'arrow', x: hero.x + 7 * hero.face, y: hero.y - 12, target, dmg });
    } else {
      setAnim('cast', 0.25);
      if (alt) {
        shots.push({ kind: 'magic', x: hero.x + 8 * hero.face, y: hero.y - 16, target, dmg: dmg * 0.6 });
        setTimeout(() => shots.push({ kind: 'magic', x: hero.x + 8 * hero.face, y: hero.y - 10, target, dmg: dmg * 0.6 }), 120);
      } else {
        shots.push({ kind: 'magic', x: hero.x + 8 * hero.face, y: hero.y - 14, target, dmg });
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
    mobs = []; shots = []; coins = [];
    cols.clear();
    metersAcc = 0; mapKills = 0;
    onMapChange?.(mapIdx);
    sfx('mapchange');
    banner = { text: `◆ ${MAPS[mapIdx].name} ◆`, life: 2.2 };
    fadeDir = -1;
  }

  // ── 보스 모드 ───────────────────────────────────────
  function syncBoss(st) {
    const bm = st.bossMode;
    if (bm && !boss) {
      mobs = []; shots = [];
      boss = { isBoss: true, name: bm.name, x: cam + W * 0.68, y: (playTop + playBottom) / 2 + 10, t: 0, flash: 0, hp: 1, maxHp: 1, face: -1, defeated: false, deathT: 0 };
      hero.x = cam + W * 0.3; hero.y = boss.y;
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
  function step(dt) {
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
    const camTarget = hero.x - W * 0.35;
    cam += (camTarget - cam) * Math.min(1, dt * 3);

    if (pillar) { pillar.life -= dt; if (pillar.life <= 0) pillar = null; }
    if (st.dead) { hero.state = 'dead'; stepPet(dt, []); updateFx(dt); return; }

    if (boss) {
      boss.t += dt;
      if (boss.flash > 0) boss.flash -= dt;
      if (!boss.defeated) {
        const d = boss.x - hero.x;
        const want = cls.attack === 'melee' ? 22 : 60;
        if (Math.abs(d) > want + 2) { moveHero(Math.sign(d), 0, dt, 30); hero.state = 'run'; }
        else {
          hero.state = 'fight'; hero.face = 1;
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
      if (m.dying) { m.dying += dt; if (m.dying > 0.35) m.gone = true; continue; }
      const d = dist(m, hero);
      if (d < 60) {
        const sp = 14;
        if (d > 12) { m.x += ((hero.x - m.x) / d) * sp * dt; m.y += ((hero.y - m.y) / d) * sp * dt; }
        else if (Math.random() < dt * 0.8) { m.lunge = 0.15; hero.blink = 0.12; }
        m.face = hero.x < m.x ? -1 : 1;
      } else {
        m.wanderT -= dt;
        if (m.wanderT <= 0) { m.wanderT = rng(1, 3); m.vx = rng(-8, 8); m.vy = rng(-6, 6); }
        m.x += m.vx * dt; m.y += m.vy * dt;
        if (m.vx) m.face = Math.sign(m.vx);
      }
      m.y = Math.max(playTop + 4, Math.min(playBottom, m.y));
    }

    // 히어로: 가장 가까운 몬스터를 찾아가서 공격, 없으면 오른쪽으로 탐험
    const target = alive.sort((a, b) => dist(a, hero) - dist(b, hero))[0];
    if (target && dist(target, hero) < W * 0.9) {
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
      const t = s.target;
      const tx = t.x, ty = t.y - (t.isBoss ? 18 : 8);
      const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
      const sp = s.kind === 'arrow' ? 170 : s.kind === 'fireball' ? 90 : s.kind === 'pet' ? 110 : 120;
      if (d < 4 || (t.dying && !t.isBoss)) {
        s.done = true;
        if (s.aoe) {
          ring(tx, ty, '#ff9b3d', s.aoe); shake = 0.25;
          burst(tx, ty, '#ff6b3d', 22, 60); burst(tx, ty, '#ffd23d', 12, 40);
          for (const m of targetsNear({ x: tx, y: ty + 8 }, s.aoe)) damage(m, s.dmg, '#ffb347');
        } else if (!t.dying || t.isBoss) damage(t, s.dmg, s.big ? '#9be7ff' : '#ffffff');
        continue;
      }
      s.x += (dx / d) * sp * dt; s.y += (dy / d) * sp * dt;
      s.ang = Math.atan2(dy, dx);
      if (s.kind !== 'arrow' && Math.random() < 0.7) {
        parts.push({ x: s.x, y: s.y, vx: rng(-8, 8), vy: rng(-8, 8), life: 0.25, color: s.kind === 'pet' ? s.color : s.kind === 'fireball' ? pick(['#ff6b3d', '#ffd23d']) : (st.tier >= 2 ? '#ff6b6b' : '#7cf0a0'), nograv: true });
      }
    }
    shots = shots.filter((s) => !s.done);
    for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.nograv) p.vy += 120 * dt; }
    parts = parts.filter((p) => p.life > 0);
    if (parts.length > 300) parts.splice(0, parts.length - 300);
    for (const r of rings) { r.life -= dt; r.r += (r.max - r.r) * dt * 10; }
    rings = rings.filter((r) => r.life > 0);
    for (const f of floats) { f.life -= dt; f.y -= 16 * dt; }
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
    const sx = shake > 0 ? rng(-1.5, 1.5) : 0, sy = shake > 0 ? rng(-1.5, 1.5) : 0;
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
    for (const e of ents) {
      if (e.hero) drawHero(st, cls);
      else if (e.pet) drawPet();
      else drawMob(e.m, src);
    }

    // 투사체
    for (const s of shots) {
      if (s.kind === 'arrow') draw(ctx, 'weapon_arrow', s.x, s.y, { rot: (s.ang || 0) + Math.PI / 2, anchorY: 0.5 });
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
    for (const c of coins) { const fr = anim('coin'); draw(ctx, fr[Math.floor(c.t * 12) % fr.length], c.x, c.y, { alpha: Math.min(1, c.life * 3) }); }
    for (const r of rings) {
      ctx.globalAlpha = Math.max(0, r.life * 3); ctx.strokeStyle = r.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(Math.round(r.x), Math.round(r.y), r.r, r.r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 3));
      drawParticle(ctx, p);
    }
    ctx.globalAlpha = 1;
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      pxText(f.text, f.x, f.y, f.color);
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
    const s = m.isBoss ? 2 : 1;
    const f = frames[name];
    const h = (f?.h || 16) * s;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(Math.round(m.x - 6 * s), Math.round(m.y - 2), 12 * s, 3);
    if (m.isBoss && m.defeated) {
      draw(ctx, name, m.x, m.y, { flip: true, scale: s, alpha: 0.35, rot: 0 });
      draw(ctx, 'chest_full_open_anim_f2', m.x, m.y + 2);
      return;
    }
    const alpha = m.dying ? Math.max(0, 1 - m.dying / 0.35) : 1;
    const lx = m.lunge > 0 ? m.face * 3 : 0;
    const bob = m.isBoss ? Math.round(Math.sin(m.t * 2) * 1) : 0;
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

  function drawHero(st, cls) {
    const body = `${cls.body}_${st.gender}`;
    const x = Math.round(hero.x), y = Math.round(hero.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x - 6, y - 2, 12, 3);
    if (hero.state === 'dead') {
      draw(ctx, anim(body, 'idle')[0], x, y - 4, { rot: -Math.PI / 2, alpha: 0.6, anchorY: 0.5 });
      draw(ctx, 'skull', x + 2, y - 16 + Math.sin(hero.t * 3) * 2);
      return;
    }
    const pal = auraPalette(st.tier, st.cos?.aura);
    if (pal) {
      drawAuraBack(ctx, st.tier, x, y, hero.t, pal);
      parts.push(...auraParticles(st.tier, hero.x, hero.y, pal));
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
    ctx.save(); ctx.scale(spread, 1);
    draw(ctx, name, lean, 0);
    ctx.restore();
    if (spread !== 1) ctx.translate((spread - 1) * 6, 0);
    // 무기
    const wpn = st.cos?.weapon || cls.weapons[st.tier];
    if (cls.attack === 'melee') {
      let rot = 0.35, wx = 5, wy = -9;
      if (hero.anim === 'slash') rot = -0.9 + k * 2.6;
      else if (hero.anim === 'thrust') { rot = Math.PI / 2; wx = 3 + Math.sin(k * Math.PI) * 8; wy = -8; }
      else if (hero.anim === 'spin') { rot = k * Math.PI * 4; wx = 0; wy = -10; }
      draw(ctx, wpn, wx + lean, wy, { rot, anchorY: 0.9 });
    } else if (cls.attack === 'arrow') {
      const pull = hero.anim === 'shoot' ? -Math.sin(k * Math.PI) * 2 : 0;
      draw(ctx, wpn, 7 + pull, -6, { anchorY: 0.75 });
    } else {
      const raise = hero.anim === 'cast' ? -Math.sin(k * Math.PI) * 5 : 0;
      draw(ctx, wpn, 7, -2 + raise, { anchorY: 1, rot: 0.1 });
      if (hero.anim === 'cast') { ctx.fillStyle = st.tier >= 2 ? '#ff6b6b' : '#7cf0a0'; ctx.fillRect(6, -32 + raise, 3, 3); }
    }
    ctx.restore();
    if (pal) drawAuraFront(ctx, st.tier, x, y, hero.t, pal);
  }

  const RAINBOW = ['#ff5a5a', '#ff9f3d', '#ffe14d', '#6be36b', '#4dc3ff', '#5b6bff', '#b46bff'];
  function trailParticles(kind) {
    const fx = hero.x - hero.face * 4, fy = hero.y - 1;
    if (kind === 'star' && Math.random() < 0.35) parts.push({ x: fx + rng(-3, 3), y: fy - rng(0, 10), vx: 0, vy: -4, life: 0.7, color: pick(['#fff6a8', '#ffffff', '#9be7ff']), nograv: true, shape: 'star' });
    if (kind === 'heart' && Math.random() < 0.22) parts.push({ x: fx, y: fy - rng(2, 12), vx: rng(-4, 4), vy: -12, life: 0.8, color: pick(['#ff7ad1', '#ff5a7a', '#ffb3d9']), nograv: true, shape: 'heart' });
    if (kind === 'fire' && Math.random() < 0.6) parts.push({ x: fx + rng(-2, 2), y: fy - rng(0, 2), vx: 0, vy: -rng(6, 16), life: rng(0.3, 0.6), color: pick(['#ff6b3d', '#ffd23d', '#ff9f3d']), nograv: true, sz: 2 });
    if (kind === 'rainbow') { const c = RAINBOW[Math.floor(hero.t * 14) % RAINBOW.length]; parts.push({ x: fx, y: fy - 2 - rng(0, 3), vx: 0, vy: 0, life: 0.55, color: c, nograv: true, sz: 2 }); }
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
  function celebrate(text, tier) {
    const pal = auraPalette(Math.max(1, tier), st.cos?.aura);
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
    step(dt);
    render();
  }

  resize();
  hero.x = 40; cam = hero.x - W * 0.35;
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
    mapName() { return MAPS[mapIdx].name; },
    isLight() { return !!MAPS[mapIdx].light; },
    mapIndex() { return mapIdx; },
    progress() { return { meters: Math.floor(metersAcc), kills: mapKills }; },
    resize,
  };
}
