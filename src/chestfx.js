// 보물상자 연출: 탭할 때 튀는 불꽃·새어 나오는 빛, 열 때 등급별로 점점 화려해지는 폭발
//   나무: 먼지 + 동전 몇 개
//   강철: 하얀 섬광 + 반짝이 + 고리 2개 + 동전
//   황금: 금빛 섬광 + 도는 빛줄기 + 동전 분수 + 별 + 고리 3개
//   전설: 화면 전체 섬광 + 무지개 빛줄기 + 충격파 4겹 + 색종이 + 보석 + 별비
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const RAINBOW = ['#ff5a5a', '#ffb02e', '#ffe14a', '#6abe30', '#3dffd8', '#5fa8ff', '#b46bff', '#ff7ad1'];
const COIN = ['#ffd23d', '#f7c548', '#fff2a8'];

// stage(상자 요소)에 붙는 연출기. 뒤쪽 캔버스(빛줄기·후광)는 stage 안, 앞쪽(입자)은 화면 전체
export function chestFx(stage) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const back = document.createElement('canvas'); back.className = 'chest-fx-back';
  const front = document.createElement('canvas'); front.className = 'chest-fx-front';
  stage.style.position = 'relative';
  stage.prepend(back);
  document.body.append(front);
  const bctx = back.getContext('2d'); const fctx = front.getContext('2d');
  const BS = 340; // 뒤 캔버스 크기(CSS px)
  back.width = BS * dpr; back.height = BS * dpr; back.style.width = back.style.height = `${BS}px`;
  let parts = [], rings = [], rays = null, glow = null, flash = null, leak = 0, leakColor = '#fff', raf = 0, last = 0, alive = true;

  const resize = () => { front.width = innerWidth * dpr; front.height = innerHeight * dpr; front.style.width = `${innerWidth}px`; front.style.height = `${innerHeight}px`; };
  resize(); addEventListener('resize', resize);
  const center = () => { const r = stage.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  // 상자 기준 좌표로 입자 추가 (화면 좌표로 저장)
  const add = (p) => { const c = center(); parts.push({ x: c.x + (p.dx || 0), y: c.y + (p.dy || 0), vx: 0, vy: 0, g: 300, life: 1, max: p.life || 1, size: 3, rot: rnd(0, TAU), vr: rnd(-8, 8), ...p }); };
  const burst = (n, o) => { for (let i = 0; i < n; i++) { const a = o.dir != null ? o.dir + rnd(-o.spread, o.spread) : rnd(0, TAU); const sp = rnd(o.min, o.max); add({ ...o, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(o.life * 0.6, o.life), size: rnd(o.size * 0.7, o.size * 1.3), color: Array.isArray(o.color) ? pick(o.color) : o.color }); } };
  const ring = (color, r1, life = 0.6, w = 4, delay = 0) => setTimeout(() => alive && rings.push({ color, r: 8, r1, t: 0, life, w }), delay);

  function drawShape(ctx, p, a) {
    ctx.globalAlpha = a; ctx.fillStyle = p.color;
    const s = p.size;
    if (p.shape === 'star') { // 4갈래 반짝임
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-s * 1.6, -s / 4, s * 3.2, s / 2); ctx.fillRect(-s / 4, -s * 1.6, s / 2, s * 3.2); ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    } else if (p.shape === 'coin') { // 도는 동전: 폭이 줄었다 늘었다
      const w = Math.max(1, Math.abs(Math.cos(p.rot)) * s);
      ctx.fillRect(p.x - w / 2, p.y - s / 2, w, s); ctx.fillStyle = '#b5481a'; ctx.globalAlpha = a * 0.6; ctx.fillRect(p.x - w / 2, p.y + s / 2 - 1, w, 1);
    } else if (p.shape === 'conf') { // 색종이
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-s, -s / 3, s * 2, (s * 2) / 3 * Math.abs(Math.sin(p.rot * 1.3)) + 1); ctx.restore();
    } else if (p.shape === 'gem') { // 마름모 보석
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 4); ctx.fillRect(-s / 2, -s / 2, s, s); ctx.fillStyle = '#ffffff'; ctx.globalAlpha = a * 0.7; ctx.fillRect(-s / 2, -s / 2, s / 3, s / 3); ctx.restore();
    } else { ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
  }

  function loop(ts) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
    // ── 뒤: 후광 + 빛줄기 + 틈새로 새는 빛
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0); bctx.clearRect(0, 0, BS, BS);
    const cx = BS / 2, cy = BS / 2;
    if (glow) {
      glow.t += dt; const k = Math.min(1, glow.t / 0.3) * (glow.life ? Math.max(0, 1 - glow.t / glow.life) : 1);
      const pulse = 1 + Math.sin(glow.t * 4) * 0.06;
      const g = bctx.createRadialGradient(cx, cy, 0, cx, cy, 150 * pulse);
      g.addColorStop(0, glow.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.globalAlpha = 0.75 * k; bctx.fillStyle = g; bctx.fillRect(0, 0, BS, BS);
    }
    if (rays) {
      rays.t += dt; rays.rot += dt * rays.speed;
      const k = Math.min(1, rays.t / 0.4) * Math.max(0, Math.min(1, (rays.life - rays.t) / 0.8));
      for (let i = 0; i < rays.n; i++) {
        const a = rays.rot + (i / rays.n) * TAU;
        bctx.globalAlpha = k * (0.35 + 0.25 * Math.sin(rays.t * 3 + i));
        bctx.fillStyle = rays.colors[i % rays.colors.length];
        bctx.beginPath(); bctx.moveTo(cx, cy);
        bctx.arc(cx, cy, 170, a - rays.w, a + rays.w); bctx.closePath(); bctx.fill();
      }
      if (rays.t > rays.life) rays = null;
    }
    if (leak > 0) { // 뚜껑 틈으로 새어 나오는 빛 (탭할수록 굵어짐)
      const n = 3 + leak * 2;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.28 + Math.sin(ts / 300 + i) * 0.05;
        bctx.globalAlpha = Math.min(0.55, 0.12 + leak * 0.06) * (0.7 + 0.3 * Math.sin(ts / 120 + i * 2));
        bctx.fillStyle = leakColor;
        bctx.beginPath(); bctx.moveTo(cx, cy - 6); bctx.arc(cx, cy - 6, 60 + leak * 18, a - 0.05, a + 0.05); bctx.closePath(); bctx.fill();
      }
    }
    bctx.globalAlpha = 1;
    // ── 앞: 입자·고리·섬광
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.clearRect(0, 0, innerWidth, innerHeight);
    const c = center();
    for (const r of rings) {
      r.t += dt; const k = r.t / r.life; const rad = 8 + (r.r1 - 8) * (1 - (1 - k) ** 3);
      fctx.globalAlpha = Math.max(0, 1 - k); fctx.strokeStyle = r.color; fctx.lineWidth = r.w * (1 - k * 0.6);
      fctx.beginPath(); fctx.arc(c.x, c.y, rad, 0, TAU); fctx.stroke();
    }
    rings = rings.filter((r) => r.t < r.life);
    for (const p of parts) {
      p.life -= dt / p.max; p.vy += (p.g || 0) * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      drawShape(fctx, p, Math.max(0, Math.min(1, p.life * 2)));
    }
    parts = parts.filter((p) => p.life > 0 && p.y < innerHeight + 40);
    if (flash) {
      flash.t += dt; const k = Math.max(0, 1 - flash.t / flash.life);
      fctx.globalAlpha = flash.a * k; fctx.fillStyle = flash.color; fctx.fillRect(0, 0, innerWidth, innerHeight);
      if (k <= 0) flash = null;
    }
    fctx.globalAlpha = 1;
  }
  raf = requestAnimationFrame(loop);

  return {
    // 탭: 불꽃 + 새는 빛. progress 0~1 (열기까지 남은 정도), tier = 지금 보이는 상자 색
    tap(progress, color) {
      leakColor = color; leak = Math.round(progress * 6);
      burst(6 + Math.round(progress * 10), { dy: -10, min: 60, max: 160 + progress * 120, life: 0.5, size: 3, color: [color, '#ffffff'], shape: 'star', g: 200, drag: 2 });
      ring(color, 40 + progress * 40, 0.35, 3);
    },
    // 상자 색이 한 단계 오를 때
    upgrade(color, glowColor) {
      glow = { color: glowColor, t: 0 };
      flash = { color: '#ffffff', a: 0.35, t: 0, life: 0.3 };
      ring('#ffffff', 90, 0.45, 5); ring(color, 70, 0.5, 4, 80);
      burst(24, { min: 80, max: 220, life: 0.7, size: 3, color: [color, '#ffffff'], shape: 'star', g: 120, drag: 1.5 });
    },
    // 열기: 등급별 폭발
    open(tier, color, glowColor) {
      leak = 0;
      const coins = (n, power) => burst(n, { dy: -8, dir: -Math.PI / 2, spread: 0.9, min: power * 0.5, max: power, life: 1.6, size: 6, color: COIN, shape: 'coin', g: 520, vr: 14 });
      if (tier === 0) {
        burst(14, { dy: 6, min: 30, max: 90, life: 0.7, size: 4, color: ['#c9b49a', '#a0714f', '#e8dcc8'], g: -20, drag: 3 });
        coins(8, 300);
        ring(color, 60, 0.4, 3);
        return;
      }
      flash = { color: tier >= 3 ? '#ffffff' : tier === 2 ? '#fff2a8' : '#ffffff', a: [0, 0.35, 0.55, 0.9][tier], t: 0, life: [0, 0.35, 0.5, 0.9][tier] };
      glow = { color: glowColor, t: 0, life: [0, 1.6, 3.5, 0][tier] || 0 }; // 전설은 계속 빛남
      ring('#ffffff', 90, 0.5, 5); ring(color, 120, 0.6, 4, 90);
      burst(18 + tier * 14, { min: 80, max: 200 + tier * 60, life: 0.9, size: 3 + tier * 0.5, color: [color, '#ffffff', glowColor], shape: 'star', g: 60, drag: 1.2 });
      coins(10 + tier * 12, 300 + tier * 80);
      if (tier >= 2) {
        rays = { n: tier >= 3 ? 16 : 12, w: tier >= 3 ? 0.07 : 0.09, rot: 0, speed: tier >= 3 ? 0.9 : 0.5, t: 0, life: tier >= 3 ? 999 : 3, colors: tier >= 3 ? RAINBOW : [color, glowColor] };
        ring(glowColor, 170, 0.8, 6, 180);
        // 위로 떠오르는 별
        const rise = () => { if (!alive) return; for (let i = 0; i < 2 + tier; i++) add({ dx: rnd(-90, 90), dy: rnd(-10, 60), vy: -rnd(30, 70), vx: rnd(-10, 10), g: 0, life: rnd(1, 1.8), size: rnd(2, 4), color: pick([glowColor, '#ffffff']), shape: 'star' }); };
        for (let i = 0; i < 12; i++) setTimeout(rise, i * 140);
      }
      if (tier >= 3) {
        for (let i = 0; i < 4; i++) ring(RAINBOW[i * 2], 160 + i * 70, 0.9, 6, 120 + i * 160);
        // 색종이: 화면 위에서 쏟아짐 + 상자에서 터짐
        burst(60, { dy: -10, dir: -Math.PI / 2, spread: 1.3, min: 250, max: 520, life: 2.6, size: 4, color: RAINBOW, shape: 'conf', g: 260, drag: 1.1 });
        const c = center();
        for (let i = 0; i < 80; i++) parts.push({ x: rnd(0, innerWidth), y: rnd(-200, -10), vx: rnd(-30, 30), vy: rnd(40, 120), g: 60, drag: 0.4, life: 1, max: rnd(2.6, 4), size: rnd(3, 5), rot: rnd(0, TAU), vr: rnd(-8, 8), color: pick(RAINBOW), shape: 'conf' });
        burst(10, { min: 120, max: 260, life: 1.8, size: 7, color: ['#7dd8ff', '#b46bff', '#ff7ad1'], shape: 'gem', g: 380 });
        void c;
        // 두 번째 폭발
        setTimeout(() => { if (!alive) return; flash = { color: '#d6a8ff', a: 0.5, t: 0, life: 0.6 }; burst(40, { min: 100, max: 320, life: 1.2, size: 4, color: RAINBOW, shape: 'star', g: 40, drag: 1 }); coins(20, 520); }, 650);
      }
    },
    destroy() { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); front.remove(); back.remove(); },
  };
}
