// 자동사냥 필드 (캔버스). 캐릭터가 던전을 달리며 몬스터를 자동으로 처치.
import { anim, draw, frames } from './atlas.js';
import { CLASSES, TIER_AURA, bandForLevel, MONSTER_BANDS } from './data.js';

const TILE = 16;
const FLOORS = ['floor_1', 'floor_1', 'floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8'];
const DECOR = ['wall_banner_red', 'wall_banner_blue', 'wall_banner_green', 'wall_banner_yellow'];

export function createField(canvas, { getState, onKill }) {
  const ctx = canvas.getContext('2d');
  let W = 160, H = 120, scale = 3;
  let raf = 0, last = 0, running = true;
  let scroll = 0;
  const rng = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // 바닥 패턴 (열 단위로 랜덤 고정)
  const colCache = new Map();
  function column(ix) {
    if (!colCache.has(ix)) {
      const rows = [];
      for (let r = 0; r < 30; r++) rows.push(pick(FLOORS));
      const banner = Math.random() < 0.12 ? pick(DECOR) : null;
      colCache.set(ix, { rows, banner });
      if (colCache.size > 200) colCache.delete(colCache.keys().next().value);
    }
    return colCache.get(ix);
  }

  const hero = { x: 0, y: 0, t: 0, state: 'run', atkT: 0, swing: 0, hitFlash: 0 };
  let mobs = [];
  let shots = [];
  let parts = [];
  let floats = [];
  let spawnT = 1;
  let killCount = 0;

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = 1; // 픽셀아트는 정수 배율이 중요
    scale = Math.max(2, Math.floor(Math.min(r.width / 115, r.height / 150)));
    W = Math.ceil(r.width / scale);
    H = Math.ceil(r.height / scale);
    canvas.width = W * scale * dpr;
    canvas.height = H * scale * dpr;
    ctx.imageSmoothingEnabled = false;
  }

  function groundY() { return Math.round(H * 0.42); }

  function spawn() {
    const st = getState();
    const band = bandForLevel(st.lv);
    killCount += 0;
    const isBoss = (st.kills + mobs.length + 1) % 10 === 0;
    const name = isBoss ? band.boss : pick(band.mobs);
    const hpBase = band.hp + Math.floor(st.stage / 5);
    mobs.push({
      name, boss: isBoss, x: W + 20, y: groundY() + rng(-2, 4),
      hp: isBoss ? hpBase * 3 : hpBase, maxHp: isBoss ? hpBase * 3 : hpBase,
      t: Math.random() * 10, flash: 0, dying: 0, speed: rng(8, 16),
    });
  }

  function addFloat(text, x, y, color) {
    floats.push({ text, x, y, life: 1.1, color });
  }
  function burst(x, y, color, n = 8) {
    for (let i = 0; i < n; i++) {
      parts.push({ x, y, vx: rng(-30, 30), vy: rng(-50, -10), life: rng(0.3, 0.7), color });
    }
  }

  function step(dt) {
    const st = getState();
    const cls = CLASSES[st.cls];
    hero.t += dt;
    hero.x = Math.round(W * 0.3);
    hero.y = groundY();

    if (st.dead) {
      hero.state = 'dead';
      mobs = mobs.filter((m) => m.x < W + 40);
      return;
    }

    const target = mobs.find((m) => !m.dying && m.x > hero.x);
    const dist = target ? target.x - hero.x : 999;
    hero.state = dist <= cls.range ? 'fight' : 'run';

    const runSpeed = 28;
    if (hero.state === 'run') {
      scroll += runSpeed * dt;
      for (const m of mobs) m.x -= runSpeed * dt;
    }
    // 몬스터는 플레이어 쪽으로 다가옴
    for (const m of mobs) {
      m.t += dt;
      if (m.flash > 0) m.flash -= dt;
      if (m.dying) { m.dying += dt; continue; }
      if (m.x - hero.x > cls.range - 2) m.x -= m.speed * dt;
    }

    // 공격
    hero.atkT -= dt;
    if (hero.swing > 0) hero.swing -= dt;
    if (hero.state === 'fight' && hero.atkT <= 0 && target) {
      hero.atkT = cls.atkInterval;
      const dmg = cls.dmg * (1 + st.tier * 0.5);
      if (cls.attack === 'melee') {
        hero.swing = 0.18;
        hit(target, dmg);
      } else {
        shots.push({ kind: cls.attack, x: hero.x + 8, y: hero.y - 12, target, dmg, tier: st.tier });
      }
    }

    // 투사체
    for (const s of shots) {
      const tx = s.target.x, ty = s.target.y - 8;
      const dx = tx - s.x, dy = ty - s.y;
      const d = Math.hypot(dx, dy);
      const sp = s.kind === 'arrow' ? 160 : 110;
      if (d < 4 || s.target.dying) { s.done = true; if (!s.target.dying) hit(s.target, s.dmg); continue; }
      s.x += (dx / d) * sp * dt; s.y += (dy / d) * sp * dt;
      if (s.kind === 'magic' && Math.random() < 0.6) {
        parts.push({ x: s.x, y: s.y, vx: rng(-8, 8), vy: rng(-8, 8), life: 0.25, color: s.tier >= 2 ? '#ff6b6b' : '#7cf0a0' });
      }
    }
    shots = shots.filter((s) => !s.done);

    // 사망 처리
    for (const m of mobs) {
      if (m.dying && m.dying > 0.35 && !m.gone) {
        m.gone = true;
        const r = onKill(m.boss);
        if (r) {
          addFloat(`+${r.gained}XP`, m.x, m.y - 24, '#f7c548');
          coins.push({ x: m.x, y: m.y - 6, vy: -60, life: 0.8, t: 0 });
        }
      }
    }
    mobs = mobs.filter((m) => !m.gone && m.x > -30);

    spawnT -= dt;
    if (spawnT <= 0 && mobs.filter((m) => !m.dying).length < 2) {
      spawn();
      spawnT = rng(1.2, 2.6);
    }

    for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.nograv) p.vy += 120 * dt; }
    parts = parts.filter((p) => p.life > 0);
    for (const f of floats) { f.life -= dt; f.y -= 14 * dt; }
    floats = floats.filter((f) => f.life > 0);
    for (const c of coins) { c.t += dt; c.life -= dt; c.y += c.vy * dt; c.vy += 200 * dt; if (c.y > groundY() - 2) { c.y = groundY() - 2; c.vy *= -0.4; } }
    coins = coins.filter((c) => c.life > 0);
  }
  let coins = [];

  function hit(m, dmg) {
    m.hp -= dmg;
    m.flash = 0.12;
    m.x += 3;
    burst(m.x, m.y - 8, '#ffffff', 4);
    if (m.hp <= 0 && !m.dying) {
      m.dying = 0.001;
      burst(m.x, m.y - 8, m.boss ? '#f7c548' : '#c9c9c9', m.boss ? 18 : 10);
    }
  }

  function render() {
    const st = getState();
    const cls = CLASSES[st.cls];
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#25131a';
    ctx.fillRect(0, 0, W, H);

    // 벽(상단) + 바닥
    const gy = groundY();
    const wallBottom = gy - 40;
    const off = scroll % TILE;
    const base = Math.floor(scroll / TILE);
    const cols = Math.ceil(W / TILE) + 2;
    for (let i = -1; i < cols; i++) {
      const col = column(base + i);
      const x = i * TILE - off;
      // 벽
      for (let y = wallBottom - TILE; y > -TILE; y -= TILE) draw(ctx, 'wall_mid', x, y + TILE, { anchorX: 0 });
      draw(ctx, 'wall_mid', x, wallBottom, { anchorX: 0 });
      draw(ctx, 'wall_top_mid', x, wallBottom - TILE, { anchorX: 0 });
      if (col.banner) draw(ctx, col.banner, x, wallBottom, { anchorX: 0 });
      // 바닥
      let r = 0;
      for (let y = wallBottom; y < H + TILE; y += TILE) draw(ctx, col.rows[r++ % 30], x, y + TILE, { anchorX: 0 });
    }
    // 하단 어둡게 (UI 가독성)
    const grad = ctx.createLinearGradient(0, gy + 10, 0, H);
    grad.addColorStop(0, 'rgba(20,10,16,0)');
    grad.addColorStop(1, 'rgba(20,10,16,0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, gy + 10, W, H);

    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(hero.x - 6, hero.y - 2, 12, 3);
    for (const m of mobs) { ctx.fillRect(m.x - 6, m.y - 2, 12, 3); }

    // 몬스터
    for (const m of mobs) {
      const fr = anim(m.name, 'run');
      const name = fr[Math.floor(m.t * 8) % fr.length];
      const alpha = m.dying ? Math.max(0, 1 - m.dying / 0.35) : 1;
      draw(ctx, name, m.x, m.y, { flip: true, alpha });
      if (m.flash > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        draw(ctx, name, m.x, m.y, { flip: true, alpha: 0.6 });
        ctx.restore();
      }
      if (!m.dying && m.hp < m.maxHp) {
        const f = frames[name];
        const top = m.y - (f ? f.h : 16) - 4;
        ctx.fillStyle = '#000'; ctx.fillRect(m.x - 7, top, 14, 3);
        ctx.fillStyle = '#d64c4c'; ctx.fillRect(m.x - 6, top + 1, Math.max(0, 12 * m.hp / m.maxHp), 1);
      }
      if (m.boss && !m.dying) {
        ctx.fillStyle = '#f7c548';
        ctx.font = '8px Galmuri7, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('BOSS', m.x, m.y - (frames[name]?.h || 30) - 7);
      }
    }

    // 히어로
    const body = `${cls.body}_${st.gender}`;
    const aura = TIER_AURA[st.tier];
    if (hero.state === 'dead') {
      draw(ctx, anim(body, 'idle')[0], hero.x, hero.y - 4, { rot: -Math.PI / 2, alpha: 0.6, anchorY: 0.5 });
      draw(ctx, 'skull', hero.x + 2, hero.y - 16 + Math.sin(hero.t * 3) * 2);
    } else {
      if (aura) {
        const p = 0.25 + Math.sin(hero.t * 4) * 0.1;
        ctx.globalAlpha = p; ctx.fillStyle = aura;
        ctx.fillRect(hero.x - 9, hero.y - 2, 18, 3);
        ctx.fillRect(hero.x - 7, hero.y - 3, 14, 5);
        ctx.globalAlpha = 1;
        if (Math.random() < 0.15 + st.tier * 0.05) {
          parts.push({ x: hero.x + rng(-7, 7), y: hero.y - rng(0, 20), vx: 0, vy: -20, life: 0.5, color: aura, nograv: true });
        }
      }
      const kind = hero.state === 'run' ? 'run' : 'idle';
      const fr = anim(body, kind);
      const name = fr[Math.floor(hero.t * (kind === 'run' ? 10 : 6)) % fr.length];
      const bob = hero.swing > 0 ? 1 : 0;
      draw(ctx, name, hero.x + bob, hero.y);
      // 무기
      const wpn = cls.weapons[st.tier];
      if (cls.attack === 'melee') {
        const k = hero.swing > 0 ? 1 - hero.swing / 0.18 : 0;
        const rot = hero.swing > 0 ? -0.6 + k * 2.4 : 0.35;
        draw(ctx, wpn, hero.x + 5, hero.y - 9, { rot, anchorY: 0.9 });
      } else if (cls.attack === 'arrow') {
        draw(ctx, wpn, hero.x + 7, hero.y - 6, { anchorY: 0.75, rot: 0.0 });
      } else {
        draw(ctx, wpn, hero.x + 7, hero.y - 2, { anchorY: 1, rot: 0.1 });
      }
    }

    // 투사체
    for (const s of shots) {
      if (s.kind === 'arrow') {
        draw(ctx, 'weapon_arrow', s.x, s.y, { rot: Math.PI / 2, anchorY: 0.5 });
      } else {
        ctx.fillStyle = s.tier >= 2 ? '#ff6b6b' : '#7cf0a0';
        ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 2, 2);
      }
    }
    // 코인
    for (const c of coins) {
      const fr = anim('coin');
      draw(ctx, fr[Math.floor(c.t * 12) % fr.length], c.x, c.y, { alpha: Math.min(1, c.life * 3) });
    }
    // 파티클
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 3));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    ctx.globalAlpha = 1;
    // 떠오르는 글자
    ctx.font = '8px Galmuri7, monospace';
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
    }
    ctx.globalAlpha = 1;
  }

  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!running) { last = ts; return; }
    const dt = Math.min(0.05, (ts - (last || ts)) / 1000);
    last = ts;
    step(dt);
    render();
  }

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const vis = () => { running = !document.hidden; };
  document.addEventListener('visibilitychange', vis);
  raf = requestAnimationFrame(loop);

  return {
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); },
    clear() { mobs = []; shots = []; },
  };
}

export { MONSTER_BANDS };
