// 전직 오라 이펙트 (필드·초상화·전직 화면·상점 미리보기 공용)
// 직업마다 테마가 다르고, 전직 단계가 오를수록 요소가 하나씩 늘어남
//   전사  "투기"   : 불씨가 튀고 → 몸 뒤로 불꽃 → 빛기둥 + 광륜 + 도는 불덩이
//   궁수  "바람"   : 나뭇잎이 날리고 → 몸을 감는 바람 고리 → 빛기둥 + 광륜 + 도는 깃털
//   마법사 "비전"  : 룬 마법진 + 빛가루 → 주위를 도는 마력 구슬 → 빛기둥 + 광륜 + 도는 룬 문자
//   도적  "그림자" : 발밑 연기 → 그림자 촉수 + 잔상 → 검붉은 기둥 + 붉은 눈 + 도는 단검
// 상점 오라 색을 사면 모양은 그대로, 색만 바뀜

export const AURA_PALETTES = {
  green: { main: '#6abe30', light: '#c4f58a', deep: '#2f7a1e' },
  blue: { main: '#5fa8ff', light: '#d2ecff', deep: '#2557c9' },
  gold: { main: '#f7c548', light: '#fff4b0', deep: '#d9731e' },
  red: { main: '#ff5a5a', light: '#ffc2b0', deep: '#a0182c' },
  purple: { main: '#b46bff', light: '#ead2ff', deep: '#5b23b0' },
  pink: { main: '#ff7ad1', light: '#ffd6f2', deep: '#c22d8e' },
  white: { main: '#e9f2ff', light: '#ffffff', deep: '#8aa0c8' },
  black: { main: '#4a3d6b', light: '#a99adf', deep: '#120c22' },
  // 보스 상자 / 유산소 전용
  emerald: { main: '#2fd47a', light: '#c9ffe0', deep: '#0d6b3a' },
  sunset: { main: '#ff8a5a', light: '#ffe1b0', deep: '#a0306b' },
  ocean: { main: '#2f8fd4', light: '#b8f0ff', deep: '#0d2f6b' },
  neon: { main: '#3dffd8', light: '#ff5af0', deep: '#2a1a6b' },
  sunrise: { main: '#ffb02e', light: '#fff2c4', deep: '#e04a3a' },
  // 💎 전용
  galaxy: { main: '#6b5bff', light: '#ffd6ff', deep: '#120a3a' },
  aurora: { main: '#3dffa0', light: '#d6a8ff', deep: '#1a3a6b' },
  diamond: { main: '#bfefff', light: '#ffffff', deep: '#4a8ac8' },
  phoenix: { main: '#ffb02e', light: '#fff6c4', deep: '#d42a1a' },
  rosegold: { main: '#f4a6a0', light: '#fff0e8', deep: '#b5655a' },
  // 레이드 전용
  infernal: { main: '#ff3d2e', light: '#ffd27a', deep: '#4a0606' },
  jade: { main: '#3ddc84', light: '#e0ffd0', deep: '#0b4a2a' },
  kraken: { main: '#3a6bff', light: '#7dffe8', deep: '#1a0a4a' },
  shogun: { main: '#e8e8f0', light: '#ff4a5a', deep: '#3a3a4a' },
  golden: { main: '#ffe14a', light: '#ffffff', deep: '#c27a00' },
  // 직업 기본색
  ember: { main: '#ff9f3d', light: '#ffe0a0', deep: '#b5481a' },
  blaze: { main: '#ff5a3d', light: '#ffc9a8', deep: '#8a1c12' },
  teal: { main: '#3ad6b0', light: '#c8fff0', deep: '#127a62' },
  leaf: { main: '#9dff6b', light: '#f4ffd0', deep: '#3a8a20' },
  arcane: { main: '#7ff0ff', light: '#ffffff', deep: '#3a5bd9' },
  shade: { main: '#7a5ad6', light: '#c9b8ff', deep: '#2a1650' },
  crimson: { main: '#d63a5a', light: '#ffb0c0', deep: '#4a0a1a' },
  abyss: { main: '#5a2a4a', light: '#ff4a6a', deep: '#0a0510' },
};
const CLASS_PAL = {
  warrior: [null, 'ember', 'blaze', 'gold'],
  archer: [null, 'green', 'teal', 'leaf'],
  mage: [null, 'blue', 'purple', 'arcane'],
  rogue: [null, 'shade', 'crimson', 'abyss'],
};
export const AURA_THEME = { warrior: '투기', archer: '바람', mage: '비전', rogue: '그림자' };

export function auraPalette(tier, override, cls = 'warrior') {
  if (!tier) return null;
  return AURA_PALETTES[override] || AURA_PALETTES[(CLASS_PAL[cls] || CLASS_PAL.warrior)[tier]];
}

const px = (g, x, y, w = 1, h = 1) => g.fillRect(Math.round(x), Math.round(y), w, h);

// 점선 타원(마법진)이 회전
function ring(g, x, y, rx, ry, t, color, dir = 1, gap = 3) {
  g.fillStyle = color;
  const n = Math.round(rx * 2.6);
  for (let i = 0; i < n; i++) {
    if ((i + Math.floor(t * 8 * dir)) % gap === 0) continue;
    const a = (i / n) * Math.PI * 2;
    px(g, x + Math.cos(a) * rx, y + Math.sin(a) * ry);
  }
}
function groundRing(g, x, y, t, pal, tier, gap = 3) {
  g.globalAlpha = 0.3; g.fillStyle = pal.main;
  px(g, x - 10, y - 2, 20, 3); px(g, x - 7, y - 3, 14, 5);
  g.globalAlpha = 0.85; ring(g, x, y + 1, 12, 4, t, pal.deep, 1, gap);
  g.globalAlpha = 0.95; ring(g, x, y, 12, 4, t, pal.light, 1, gap);
  if (tier >= 3) { g.globalAlpha = 0.8; ring(g, x, y + 1, 16, 5.5, t * 0.6, pal.deep, -1, 2); ring(g, x, y, 16, 5.5, t * 0.6, pal.main, -1, 2); }
  g.globalAlpha = 1;
}
function flames(g, x, y, t, pal, height, alpha) {
  for (let i = -9; i <= 8; i += 2) {
    const edge = 1 - Math.abs(i + 0.5) / 10;
    const hgt = height * edge * (0.65 + 0.35 * Math.sin(t * 9 + i * 1.7)) + 3;
    g.globalAlpha = alpha * 0.5; g.fillStyle = pal.deep; px(g, x + i, y - hgt - 1, 2, 1);
    g.globalAlpha = alpha * 0.55; g.fillStyle = pal.main; px(g, x + i, y - hgt, 2, hgt);
    g.globalAlpha = alpha; g.fillStyle = pal.light; px(g, x + i, y - hgt, 2, 2);
  }
  g.globalAlpha = 1;
}
function pillar(g, x, y, t, pal, dark = false) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  g.globalAlpha = (dark ? 0.3 : 0.14) + pulse * 0.08; g.fillStyle = dark ? pal.deep : pal.main; px(g, x - 10, y - 46, 20, 46);
  g.globalAlpha = (dark ? 0.25 : 0.18) + pulse * 0.1; g.fillStyle = dark ? pal.main : pal.light; px(g, x - 4, y - 46, 8, 46);
  g.globalAlpha = 1;
}
function halo(g, x, y, t, pal) {
  const hy = y - 27 + Math.round(Math.sin(t * 2.5));
  g.globalAlpha = 0.95;
  ring(g, x, hy, 5, 1.6, 0, pal.light, 1, 99);
  g.fillStyle = pal.main; px(g, x - 5, hy, 1, 1); px(g, x + 5, hy, 1, 1);
  g.globalAlpha = 1;
}
function star(g, x, y, c, big) {
  g.fillStyle = c;
  px(g, x - 1, y, 3, 1); px(g, x, y - 1, 1, 3);
  if (big) { px(g, x - 2, y, 1, 1); px(g, x + 2, y, 1, 1); px(g, x, y - 2, 1, 1); px(g, x, y + 2, 1, 1); }
}
// 주위를 도는 장식 (kind: fire / feather / rune / dagger)
function orbiters(g, x, y, t, pal, front, kind, n = 3, r = 13) {
  for (let k = 0; k < n; k++) {
    const a = t * 2.2 + (k * Math.PI * 2) / n;
    const isFront = Math.sin(a) > 0;
    if (isFront !== front) continue;
    // 몸을 가리지 않게: 몸보다 넓게, 허리 아래 높이로, 앞쪽은 반투명
    const sx = Math.round(x + Math.cos(a) * (r + 4)), sy = Math.round(y - 5 + Math.sin(a) * 3);
    g.globalAlpha = isFront ? 0.45 : 0.5;
    if (kind === 'fire') { g.fillStyle = pal.main; px(g, sx - 1, sy - 1, 3, 3); g.fillStyle = pal.light; px(g, sx, sy - 2, 1, 2); px(g, sx, sy, 1, 1); }
    else if (kind === 'feather') { g.fillStyle = pal.light; px(g, sx - 2, sy + 1, 1, 1); px(g, sx - 1, sy, 2, 1); px(g, sx + 1, sy - 1, 2, 1); g.fillStyle = pal.main; px(g, sx - 1, sy + 1, 2, 1); px(g, sx + 1, sy, 1, 1); }
    else if (kind === 'rune') { g.fillStyle = pal.light; const m = (k + Math.floor(t * 2)) % 3; if (m === 0) { px(g, sx - 1, sy - 2, 3, 1); px(g, sx, sy - 1, 1, 3); px(g, sx - 1, sy + 2, 3, 1); } else if (m === 1) { px(g, sx - 1, sy - 2, 1, 5); px(g, sx, sy, 2, 1); px(g, sx + 1, sy - 2, 1, 2); } else { px(g, sx - 2, sy, 5, 1); px(g, sx - 1, sy - 1, 1, 1); px(g, sx + 1, sy + 1, 1, 1); } g.fillStyle = pal.main; px(g, sx, sy, 1, 1); }
    else if (kind === 'orb') { g.fillStyle = pal.deep; px(g, sx - 2, sy - 1, 5, 3); px(g, sx - 1, sy - 2, 3, 5); g.fillStyle = pal.main; px(g, sx - 1, sy - 1, 3, 3); g.fillStyle = '#ffffff'; px(g, sx - 1, sy - 1, 1, 1); }
    else if (kind === 'dagger') { const dir = Math.cos(a) > 0 ? 1 : -1; g.fillStyle = pal.light; px(g, sx - 2 * dir, sy, 4, 1); g.fillStyle = pal.deep; px(g, sx + 2 * dir, sy - 1, 1, 3); }
    else star(g, sx, sy, k === 0 ? '#ffffff' : pal.light, isFront);
  }
  g.globalAlpha = 1;
}
// 몸을 감는 바람 고리 (기울어진 타원 일부)
function windBands(g, x, y, t, pal, front, faint = false) {
  for (let b = 0; b < (faint ? 1 : 2); b++) {
    const cy = y - 8 - b * 9, rx = 12 - b * 2, ry = 3;
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t * (b ? -4 : 4);
      const isFront = Math.sin(a) > 0;
      if (isFront !== front) continue;
      const seg = (i + Math.floor(t * 10)) % 13;
      if (seg > 6) continue;
      g.globalAlpha = (isFront ? (faint ? 0.4 : 0.95) : 0.5) * (1 - seg / 8);
      g.fillStyle = seg < 2 ? pal.light : pal.main;
      px(g, x + Math.cos(a) * rx, cy + Math.sin(a) * ry + (Math.cos(a) * 2));
    }
  }
  g.globalAlpha = 1;
}
// 그림자 촉수 (발밑에서 꿈틀)
function tendrils(g, x, y, t, pal, height) {
  for (let i = -10; i <= 10; i += 3) {
    const hgt = Math.max(2, height * (0.5 + 0.5 * Math.sin(t * 5 + i)) * (1 - Math.abs(i) / 14));
    const sway = Math.round(Math.sin(t * 3 + i) * 1.5);
    g.globalAlpha = 0.75; g.fillStyle = pal.deep; px(g, x + i + sway, y - hgt, 2, hgt);
    g.globalAlpha = 0.9; g.fillStyle = pal.main; px(g, x + i + sway, y - hgt, 2, 1);
  }
  g.globalAlpha = 1;
}
// 룬 마법진 눈금
function runeTicks(g, x, y, t, pal) {
  g.fillStyle = pal.light;
  for (let k = 0; k < 6; k++) {
    const a = t * 0.8 + (k * Math.PI) / 3;
    const sx = x + Math.cos(a) * 12, sy = y + Math.sin(a) * 4;
    px(g, sx - 1, sy, 3, 1); px(g, sx, sy - 1, 1, 1);
  }
}

// 몸 뒤에 그리는 부분. x,y = 발 위치
export function drawAuraBack(g, tier, x, y, t, pal, cls = 'warrior') {
  if (!tier || !pal) return;
  g.save();
  if (cls === 'rogue') {
    if (tier >= 3) pillar(g, x, y, t, pal, true);
    // 발밑 연기 그림자
    g.globalAlpha = 0.45; g.fillStyle = pal.deep; px(g, x - 11, y - 2, 22, 4); px(g, x - 8, y - 3, 16, 6);
    g.globalAlpha = 1;
    if (tier >= 2) tendrils(g, x, y, t, pal, tier >= 3 ? 16 : 11);
    g.globalAlpha = 0.9; ring(g, x, y, 12, 4, t, pal.main, -1, 2); g.globalAlpha = 1;
    if (tier >= 3) orbiters(g, x, y, t, pal, false, 'dagger');
  } else if (cls === 'archer') {
    if (tier >= 3) pillar(g, x, y, t, pal);
    groundRing(g, x, y, t, pal, tier, 4);
    if (tier >= 2) windBands(g, x, y, t, pal, false);
    if (tier >= 3) orbiters(g, x, y, t, pal, false, 'feather');
  } else if (cls === 'mage') {
    if (tier >= 3) pillar(g, x, y, t, pal);
    groundRing(g, x, y, t, pal, tier, 5);
    runeTicks(g, x, y, t, pal);
    if (tier >= 2) orbiters(g, x, y + 2, t * 0.8, pal, false, 'orb', 2, 11);
    if (tier >= 3) orbiters(g, x, y - 6, t, pal, false, 'rune', 3, 15);
  } else {
    if (tier >= 3) pillar(g, x, y, t, pal);
    if (tier >= 2) flames(g, x, y, t, pal, tier >= 3 ? 30 : 24, tier >= 3 ? 0.75 : 0.65);
    groundRing(g, x, y, t, pal, tier, 3);
    if (tier >= 3) orbiters(g, x, y, t, pal, false, 'fire');
  }
  g.restore();
}

// 몸 앞에 그리는 부분
export function drawAuraFront(g, tier, x, y, t, pal, cls = 'warrior') {
  if (!tier || !pal) return;
  g.save();
  if (cls === 'rogue') {
    if (tier >= 3) {
      // 어둠 속 붉은 눈
      const blink = Math.sin(t * 1.3) > -0.9;
      if (blink) { g.globalAlpha = 0.9; g.fillStyle = pal.light; px(g, x - 15, y - 22, 2, 1); px(g, x - 11, y - 22, 2, 1); px(g, x + 11, y - 18, 2, 1); px(g, x + 15, y - 18, 2, 1); }
      orbiters(g, x, y, t, pal, true, 'dagger');
    }
  } else if (cls === 'archer') {
    if (tier >= 2) { g.globalAlpha = 0.5; windBands(g, x, y, t, pal, true, true); }
    if (tier >= 3) { halo(g, x, y, t, pal); orbiters(g, x, y, t, pal, true, 'feather'); }
  } else if (cls === 'mage') {
    if (tier >= 2) orbiters(g, x, y + 2, t * 0.8, pal, true, 'orb', 2, 11);
    if (tier >= 3) { halo(g, x, y, t, pal); orbiters(g, x, y - 6, t, pal, true, 'rune', 3, 15); }
  } else if (tier >= 3) { halo(g, x, y, t, pal); orbiters(g, x, y, t, pal, true, 'fire'); }
  g.restore();
}

// 매 프레임 새로 생길 오라 입자 (필드용)
export function auraParticles(tier, x, y, pal, cls = 'warrior', rnd = Math.random) {
  const out = [];
  // 만든 입자는 캐릭터 뒤에 그림 (behind)
  if (!tier || !pal) return out;
  const rate = [0, 0.35, 0.5, 0.7][tier];
  if (rnd() > rate) return out;
  if (cls === 'warrior') out.push({ x: x + (rnd() * 18 - 9), y: y - rnd() * 6, vx: rnd() * 10 - 5, vy: -(20 + rnd() * 20), life: 0.5 + rnd() * 0.3, color: rnd() < 0.5 ? pal.light : pal.main, nograv: true, sz: 2 });
  else if (cls === 'archer') out.push({ x: x - 14 + rnd() * 4, y: y - 4 - rnd() * 22, vx: 22 + rnd() * 14, vy: -4 + rnd() * 8, life: 0.9, color: rnd() < 0.5 ? pal.light : pal.main, nograv: true, shape: 'leaf' });
  else if (cls === 'mage') out.push({ x: x + (rnd() * 24 - 12), y: y - rnd() * 26, vx: 0, vy: -6, life: 0.8, color: rnd() < 0.6 ? pal.light : pal.main, nograv: true, shape: 'star' });
  else out.push({ x: x + (rnd() * 20 - 10), y: y - rnd() * 4, vx: rnd() * 6 - 3, vy: -(8 + rnd() * 8), life: 0.9, color: rnd() < 0.7 ? pal.deep : pal.main, nograv: true, sz: 3 });
  for (const p of out) p.behind = true;
  return out;
}

export function drawParticle(g, p) {
  if (p.shape === 'star') { star(g, p.x, p.y, p.color, p.life > 0.4); return; }
  if (p.shape === 'bubble') { g.fillStyle = p.color; px(g, p.x - 1, p.y - 2, 3, 1); px(g, p.x - 1, p.y + 2, 3, 1); px(g, p.x - 2, p.y - 1, 1, 3); px(g, p.x + 2, p.y - 1, 1, 3); g.fillStyle = '#ffffff'; px(g, p.x - 1, p.y - 1, 1, 1); return; }
  if (p.shape === 'line') { g.fillStyle = p.color; px(g, p.x - 5, p.y, 10, 1); return; }
  if (p.shape === 'leaf') { g.fillStyle = p.color; px(g, p.x, p.y, 2, 1); px(g, p.x + 1, p.y - 1, 2, 1); return; }
  if (p.shape === 'heart') {
    g.fillStyle = p.color; px(g, p.x - 2, p.y - 1, 2, 2); px(g, p.x + 1, p.y - 1, 2, 2); px(g, p.x - 2, p.y, 5, 1); px(g, p.x - 1, p.y + 1, 3, 1); px(g, p.x, p.y + 2, 1, 1);
    return;
  }
  g.fillStyle = p.color; px(g, p.x, p.y, p.sz || 1, p.sz || 1);
}

// 발자국 효과 입자 (필드·상점 미리보기 공용). fx,fy = 발 뒤쪽 위치
const RAINBOW = ['#ff5a5a', '#ff9f3d', '#ffe14d', '#6be36b', '#4dc3ff', '#5b6bff', '#b46bff'];
const pickOf = (a, rnd) => a[Math.floor(rnd() * a.length)];
export function makeTrail(kind, fx, fy, t, face = 1, rnd = Math.random) {
  const r = (a, b) => a + rnd() * (b - a);
  if (kind === 'star' && rnd() < 0.35) return [{ x: fx + r(-3, 3), y: fy - r(0, 10), vx: 0, vy: -4, life: 0.7, color: pickOf(['#fff6a8', '#ffffff', '#9be7ff'], rnd), nograv: true, shape: 'star' }];
  if (kind === 'heart' && rnd() < 0.22) return [{ x: fx, y: fy - r(2, 12), vx: r(-4, 4), vy: -12, life: 0.8, color: pickOf(['#ff7ad1', '#ff5a7a', '#ffb3d9'], rnd), nograv: true, shape: 'heart' }];
  if (kind === 'fire' && rnd() < 0.6) return [{ x: fx + r(-2, 2), y: fy - r(0, 2), vx: 0, vy: -r(6, 16), life: r(0.3, 0.6), color: pickOf(['#ff6b3d', '#ffd23d', '#ff9f3d'], rnd), nograv: true, sz: 2 }];
  if (kind === 'bubble' && rnd() < 0.3) return [{ x: fx + r(-3, 3), y: fy - r(2, 10), vx: r(-3, 3), vy: -r(8, 14), life: 0.9, color: pickOf(['#bfefff', '#ffffff', '#7fd4ff'], rnd), nograv: true, shape: 'bubble' }];
  if (kind === 'sakura' && rnd() < 0.3) return [{ x: fx + r(-4, 4), y: fy - r(6, 16), vx: r(-10, -2), vy: r(4, 10), life: 1.0, color: pickOf(['#ffc2dd', '#ff9acb', '#ffe4f0'], rnd), nograv: true, shape: 'leaf' }];
  if (kind === 'sparkle' && rnd() < 0.45) return [{ x: fx + r(-6, 6), y: fy - r(0, 18), vx: 0, vy: 0, life: 0.5, color: pickOf(['#ffffff', '#fff6a8', '#ffd6f2', '#c8fff0'], rnd), nograv: true, shape: 'star' }];
  if (kind === 'speed') return rnd() < 0.5 ? [{ x: fx - 2, y: fy - r(3, 18), vx: -face * 90, vy: 0, life: 0.18, color: pickOf(['#ffffff', '#c8fff0'], rnd), nograv: true, shape: 'line' }] : [];
  if (kind === 'comet') return [{ x: fx + r(-1, 1), y: fy - 8 + r(-2, 2), vx: -face * 10, vy: 0, life: 0.45, color: pickOf(['#7ff0ff', '#ffffff', '#3a8cff'], rnd), nograv: true, sz: 2 }];
  if (kind === 'galaxy' && rnd() < 0.5) return [{ x: fx + r(-5, 5), y: fy - r(0, 16), vx: r(-3, 3), vy: -r(2, 6), life: 0.8, color: pickOf(['#b9a8ff', '#ffffff', '#ff9ef2', '#6b8bff'], rnd), nograv: true, shape: rnd() < 0.4 ? 'star' : undefined, sz: 1 }];
  if (kind === 'coin' && rnd() < 0.18) return [{ x: fx, y: fy - 4, vx: r(-20, 5) * face, vy: -r(30, 50), life: 0.7, color: pickOf(['#ffd23d', '#f7c548', '#fff2a8'], rnd), sz: 2 }];
  if (kind === 'bolt' && rnd() < 0.25) return [{ x: fx + r(-2, 2), y: fy - r(4, 18), vx: 0, vy: 0, life: 0.15, color: pickOf(['#fff27a', '#7ff0ff', '#ffffff'], rnd), nograv: true, shape: 'line' }, { x: fx, y: fy - 2, vx: r(-15, 15), vy: -r(10, 20), life: 0.25, color: '#fff27a', sz: 1 }];
  if (kind === 'snow' && rnd() < 0.3) return [{ x: fx + r(-6, 6), y: fy - r(14, 22), vx: r(-3, 3), vy: r(6, 10), life: 1.1, color: pickOf(['#ffffff', '#dff4ff'], rnd), nograv: true, sz: 1 }];
  if (kind === 'rainbow') return [{ x: fx, y: fy - 2 - r(0, 3), vx: 0, vy: 0, life: 0.55, color: RAINBOW[Math.floor(t * 14) % RAINBOW.length], nograv: true, sz: 2 }];
  return [];
}
