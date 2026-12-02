// 장비 미리보기 "훈련장": 캐릭터가 허수아비를 공격하는 모습으로 펫·무기·오라·발자국을 보여줌
import { anim, draw, drawGear, tierSrc, drawWeaponFx } from './atlas.js';
import { auraPalette, drawAuraBack, drawAuraFront, drawParticle, makeTrail, auraParticles } from './aura.js';
import { CLASSES } from './data.js';

// opt: { cls, gender, tier, equip: { weapon, aura, trail, pet } (상점 item 객체), focus: 'pet'|'weapon'|'aura'|'trail' }
export function trainingCanvas(opt) {
  const W = 120, H = 64, S = 3;
  const c = document.createElement('canvas');
  c.width = W * S; c.height = H * S; c.className = 'px-icon train-canvas';
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const cls = CLASSES[opt.cls];
  const body = `${cls.body}_${opt.gender || 'm'}`;
  const tier = opt.focus === 'aura' ? Math.max(1, opt.tier) : opt.tier;
  const wpn = opt.equip.weapon?.weapon || cls.weapons[opt.tier];
  const pal = auraPalette(tier, opt.equip.aura?.aura, opt.cls);
  const petIt = opt.equip.pet;
  const trail = opt.equip.trail?.trail;
  const groundY = 54;
  const hero = { x: 52, y: groundY, anim: null, animT: 0, animDur: 0.32, cd: 0.6 };
  const dummy = { x: 96, y: groundY, flash: 0 };
  const pet = { x: 34, y: groundY + 2, mode: 'home', t: 0, cd: 1.1, face: 1 };
  const parts = [], shots = [], floats = [];
  let t = 0, last = 0, shake = 0, raf = 0, seen = false;
  // 발자국을 볼 때는 앞으로 달리는 장면(바닥이 흐름), 아니면 제자리 공격
  const running = opt.focus === 'trail';
  const hit = (dmg, color = '#ffffff') => { dummy.flash = 0.15; shake = 0.12; floats.push({ x: dummy.x + (Math.random() * 6 - 3), y: dummy.y - 22, life: 0.8, text: String(dmg), color }); for (let i = 0; i < 6; i++) parts.push({ x: dummy.x, y: dummy.y - 10, vx: Math.random() * 40 - 10, vy: -Math.random() * 40, life: 0.4, color: color, sz: 1 }); };
  function step(dt) {
    t += dt;
    // 영웅 공격
    hero.cd -= dt;
    if (hero.anim) { hero.animT += dt; if (hero.animT >= hero.animDur) hero.anim = null; }
    if (!running && hero.cd <= 0 && !hero.anim) {
      hero.anim = cls.attack === 'melee' ? 'slash' : cls.attack === 'arrow' ? 'shoot' : 'cast'; hero.animT = 0; hero.cd = 1.3;
      if (cls.attack === 'melee') setTimeout(() => hit(12 + Math.round(Math.random() * 6)), 120);
      else shots.push({ x: hero.x + 10, y: hero.y - (cls.attack === 'arrow' ? 8 : 14), vx: 140, color: cls.attack === 'arrow' ? '#e8d2a0' : (pal?.light || '#7cf0a0'), kind: cls.attack, dmg: 10 + Math.round(Math.random() * 6) });
    }
    // 펫
    if (petIt) {
      pet.t += dt; pet.cd -= dt;
      const homeX = hero.x - 16, flyY = petIt.fly ? groundY - 12 + Math.sin(t * 4) * 2 : groundY + 2;
      if (petIt.atk === 'shot') {
        pet.x += (homeX - pet.x) * Math.min(1, dt * 5); pet.y = flyY;
        if (pet.cd <= 0) { pet.cd = 1.6; shots.push({ x: pet.x + 6, y: pet.y - 6, vx: 110, color: petIt.shot || '#ffffff', kind: 'pet', dmg: Math.round(5 * (petIt.power || 1)) }); }
      } else {
        if (pet.mode === 'home') { pet.x += (homeX - pet.x) * Math.min(1, dt * 6); pet.y = flyY; if (pet.cd <= 0) { pet.mode = 'go'; } }
        else if (pet.mode === 'go') { pet.x += 120 * dt; pet.face = 1; if (pet.x >= dummy.x - 10) { pet.mode = 'back'; hit(Math.round(5 * (petIt.power || 1)), '#ffd23d'); } }
        else { pet.x -= 90 * dt; pet.face = -1; if (pet.x <= homeX) { pet.mode = 'home'; pet.face = 1; pet.cd = 1.4; } }
      }
    }
    for (const s of shots) { s.x += s.vx * dt; if (s.x >= dummy.x - 4 && !s.done) { s.done = true; hit(s.dmg, s.kind === 'pet' ? '#ffd23d' : '#ffffff'); } }
    for (let i = shots.length - 1; i >= 0; i--) if (shots[i].done) shots.splice(i, 1);
    if (pal) parts.push(...auraParticles(tier, hero.x, hero.y, pal, opt.cls));
    if (running && trail) parts.push(...makeTrail(trail, hero.x - 4, hero.y - 1, t, 1));
    for (const p of parts) { p.life -= dt; p.x += (p.vx - (running ? 40 : 0)) * dt; p.y += p.vy * dt; if (!p.nograv && p.sz) p.vy += 120 * dt; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    for (const f of floats) { f.life -= dt; f.y -= 14 * dt; }
    for (let i = floats.length - 1; i >= 0; i--) if (floats[i].life <= 0) floats.splice(i, 1);
    if (dummy.flash > 0) dummy.flash -= dt;
    if (shake > 0) shake -= dt;
  }
  function render() {
    g.setTransform(S, 0, 0, S, 0, 0);
    g.fillStyle = '#1c1219'; g.fillRect(0, 0, W, H);
    const sx = shake > 0 ? Math.round(Math.random() * 2 - 1) : 0;
    g.translate(sx, 0);
    // 바닥
    g.fillStyle = '#2f2129'; g.fillRect(0, groundY, W, H - groundY);
    g.fillStyle = '#3e2c36'; const off = running ? (t * 40) % 8 : 0; for (let x = -off; x < W; x += 8) g.fillRect(Math.round(x), groundY + 2, 4, 1);
    // 허수아비 (달리기 장면엔 없음)
    if (!running) {
      const fr = anim('skelet', 'idle');
      g.save(); if (dummy.flash > 0) g.filter = 'brightness(3)';
      draw(g, fr[Math.floor(t * 5) % fr.length], dummy.x + (dummy.flash > 0 ? 2 : 0), dummy.y, { flip: true });
      g.restore();
    }
    if (pal) drawAuraBack(g, tier, hero.x, hero.y, t, pal, opt.cls);
    for (const p of parts) { g.globalAlpha = Math.max(0, Math.min(1, p.life * 3)); drawParticle(g, p); }
    g.globalAlpha = 1;
    // 펫
    if (petIt) {
      const name = `pet_${petIt.pet}_${Math.floor(pet.t * (pet.mode === 'home' && petIt.atk !== 'shot' ? 3 : 8)) % 4}`;
      draw(g, name, pet.x, pet.y, { flip: pet.face < 0 });
    }
    // 영웅
    const kind = running ? 'run' : 'idle';
    const fr = anim(body, kind);
    const name = fr[Math.floor(t * (running ? 10 : 6)) % fr.length];
    const k = hero.anim ? hero.animT / hero.animDur : 0;
    g.save(); g.translate(hero.x, hero.y);
    drawGear(g, tier, opt.cls, name, 0, 0, t, true);
    draw(g, name, 0, 0, { src: tierSrc(tier, opt.cls) });
    drawGear(g, tier, opt.cls, name, 0, 0, t, false);
    if (cls.attack === 'melee') {
      const rot = hero.anim === 'slash' ? -0.9 + k * 2.6 : 0.35;
      drawWeaponFx(g, wpn, 5, -9, { rot, anchorY: 0.9, glowScale: S }, tier, pal, t);
      if (hero.anim === 'slash' && k > 0.2 && k < 0.8) { g.strokeStyle = pal?.light || '#ffffff'; g.globalAlpha = 0.6; g.beginPath(); g.arc(4, -8, 13, -1.2, 0.9); g.stroke(); g.globalAlpha = 1; }
    } else if (cls.attack === 'arrow') {
      const pull = hero.anim === 'shoot' ? -Math.sin(k * Math.PI) * 2 : 0;
      drawWeaponFx(g, wpn, 7 + pull, -6, { anchorY: 0.75, glowScale: S }, tier, pal, t);
    } else {
      const raise = hero.anim === 'cast' ? -Math.sin(k * Math.PI) * 5 : 0;
      drawWeaponFx(g, wpn, 7, -2 + raise, { anchorY: 1, rot: 0.1, glowScale: S }, tier, pal, t);
    }
    g.restore();
    if (pal) drawAuraFront(g, tier, hero.x, hero.y, t, pal, opt.cls);
    // 투사체
    for (const s of shots) {
      g.fillStyle = s.color;
      if (s.kind === 'arrow') g.fillRect(Math.round(s.x) - 5, Math.round(s.y), 6, 1);
      else g.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3);
    }
    // 데미지 숫자
    g.font = '7px monospace'; g.textAlign = 'center';
    for (const f of floats) { g.globalAlpha = Math.min(1, f.life * 2); g.fillStyle = '#1a0f14'; g.fillText(f.text, f.x + 1, f.y + 1); g.fillStyle = f.color; g.fillText(f.text, f.x, f.y); }
    g.globalAlpha = 1;
  }
  const loop = (ts) => {
    if (c.isConnected) seen = true; else if (seen) { raf = 0; return; } // 화면에서 빠지면 멈춤
    const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016); last = ts;
    step(dt); render();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return c;
}
