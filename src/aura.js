// 전직 단계별 오라 이펙트 (필드·초상화·전직 화면 공용)
// 단계가 오를수록 요소가 하나씩 늘어나서 멀리서도 단계가 구분되게 함
//  1차: 바닥 마법진 + 올라가는 빛가루
//  2차: + 몸 뒤로 일렁이는 불꽃 오라 + 이중 마법진
//  최종: + 빛기둥 + 머리 위 광륜 + 주위를 도는 별 3개
import { TIER_AURA } from './data.js';

// 기본 색 (단계별) — 상점 오라 색을 사면 main/light가 바뀜
export const AURA_PALETTES = {
  green: { main: '#6abe30', light: '#c4f58a', deep: '#2f7a1e' },
  blue: { main: '#5fa8ff', light: '#d2ecff', deep: '#2557c9' },
  gold: { main: '#f7c548', light: '#fff4b0', deep: '#d9731e' },
  red: { main: '#ff5a5a', light: '#ffc2b0', deep: '#a0182c' },
  purple: { main: '#b46bff', light: '#ead2ff', deep: '#5b23b0' },
  pink: { main: '#ff7ad1', light: '#ffd6f2', deep: '#c22d8e' },
  white: { main: '#e9f2ff', light: '#ffffff', deep: '#8aa0c8' },
  black: { main: '#4a3d6b', light: '#a99adf', deep: '#120c22' },
};
const TIER_PAL = [null, 'green', 'blue', 'gold'];

export function auraPalette(tier, override) {
  if (!tier) return null;
  return AURA_PALETTES[override] || AURA_PALETTES[TIER_PAL[tier]] || { main: TIER_AURA[tier], light: '#fff', deep: TIER_AURA[tier] };
}

const px = (g, x, y, w = 1, h = 1) => g.fillRect(Math.round(x), Math.round(y), w, h);

// 바닥 마법진: 점선 타원이 회전
function ring(g, x, y, rx, ry, t, color, dir = 1, gap = 3) {
  g.fillStyle = color;
  const n = Math.round(rx * 2.6);
  for (let i = 0; i < n; i++) {
    if ((i + Math.floor(t * 8 * dir)) % gap === 0) continue;
    const a = (i / n) * Math.PI * 2;
    px(g, x + Math.cos(a) * rx, y + Math.sin(a) * ry);
  }
}

function flames(g, x, y, t, pal, height, alpha) {
  // 몸 뒤로 일렁이는 불꽃 기둥 (픽셀 막대)
  for (let i = -9; i <= 8; i += 2) {
    const edge = 1 - Math.abs(i + 0.5) / 10;
    const hgt = height * edge * (0.65 + 0.35 * Math.sin(t * 9 + i * 1.7)) + 3;
    g.globalAlpha = alpha * 0.55; g.fillStyle = pal.main; px(g, x + i, y - hgt, 2, hgt);
    g.globalAlpha = alpha * 0.5; g.fillStyle = pal.deep; px(g, x + i, y - hgt - 1, 2, 1);
    g.globalAlpha = alpha; g.fillStyle = pal.light; px(g, x + i, y - hgt, 2, 2);
  }
  g.globalAlpha = 1;
}

function star(g, x, y, c, big) {
  g.fillStyle = c;
  px(g, x - 1, y, 3, 1); px(g, x, y - 1, 1, 3);
  if (big) { px(g, x - 2, y, 1, 1); px(g, x + 2, y, 1, 1); px(g, x, y - 2, 1, 1); px(g, x, y + 2, 1, 1); }
}

// 몸 뒤에 그리는 부분. x,y = 발 위치
export function drawAuraBack(g, tier, x, y, t, pal) {
  if (!tier || !pal) return;
  g.save();
  if (tier >= 3) {
    // 빛기둥
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    g.globalAlpha = 0.14 + pulse * 0.08; g.fillStyle = pal.main; px(g, x - 10, y - 46, 20, 46);
    g.globalAlpha = 0.18 + pulse * 0.1; g.fillStyle = pal.light; px(g, x - 4, y - 46, 8, 46);
    g.globalAlpha = 1;
  }
  if (tier >= 2) flames(g, x, y, t, pal, tier >= 3 ? 30 : 24, tier >= 3 ? 0.7 : 0.6);
  // 바닥 마법진
  g.globalAlpha = 0.35; g.fillStyle = pal.main;
  px(g, x - 10, y - 2, 20, 3); px(g, x - 7, y - 3, 14, 5);
  // 어두운 테두리를 1px 아래에 먼저 깔아서 밝은 바닥(초원·설원)에서도 보이게
  g.globalAlpha = 0.85;
  ring(g, x, y + 1, 12, 4, t, pal.deep, 1, 3);
  if (tier >= 3) ring(g, x, y + 1, 16, 5.5, t * 0.6, pal.deep, 1, 2);
  g.globalAlpha = 0.95;
  ring(g, x, y, 12, 4, t, pal.light, 1, 3);
  if (tier >= 2) ring(g, x, y, 8, 2.5, t, pal.main, -1, 4);
  if (tier >= 3) { ring(g, x, y, 16, 5.5, t * 0.6, pal.main, 1, 2); }
  // 뒤쪽을 도는 별
  if (tier >= 3) orbit(g, x, y, t, pal, false);
  g.restore();
}

// 몸 앞에 그리는 부분
export function drawAuraFront(g, tier, x, y, t, pal) {
  if (!tier || !pal) return;
  g.save();
  if (tier >= 3) {
    // 광륜
    g.globalAlpha = 0.95;
    const hy = y - 27 + Math.round(Math.sin(t * 2.5));
    ring(g, x, hy, 5, 1.6, 0, pal.light, 1, 99);
    g.fillStyle = pal.main; px(g, x - 5, hy, 1, 1); px(g, x + 5, hy, 1, 1);
    orbit(g, x, y, t, pal, true);
  }
  g.restore();
}

function orbit(g, x, y, t, pal, front) {
  for (let k = 0; k < 3; k++) {
    const a = t * 2.2 + (k * Math.PI * 2) / 3;
    const isFront = Math.sin(a) > 0;
    if (isFront !== front) continue;
    const sx = x + Math.cos(a) * 13, sy = y - 12 + Math.sin(a) * 4;
    g.globalAlpha = isFront ? 1 : 0.6;
    star(g, sx, sy, k === 0 ? '#ffffff' : pal.light, isFront);
  }
  g.globalAlpha = 1;
}

// 매 프레임 새로 생길 오라 입자 (필드용)
export function auraParticles(tier, x, y, pal, rnd = Math.random) {
  const out = [];
  if (!tier || !pal) return out;
  const rate = [0, 0.35, 0.55, 0.8][tier];
  if (rnd() < rate) out.push({ x: x + (rnd() * 20 - 10), y: y - rnd() * 6, vx: 0, vy: -(18 + rnd() * 14), life: 0.6 + rnd() * 0.4, color: rnd() < 0.5 ? pal.light : pal.main, nograv: true, sz: 2 });
  if (tier >= 3 && rnd() < 0.18) out.push({ x: x + (rnd() * 28 - 14), y: y - 6 - rnd() * 26, vx: 0, vy: -6, life: 0.7, color: '#ffffff', nograv: true, shape: 'star' });
  return out;
}

export function drawParticle(g, p) {
  if (p.shape === 'star') { star(g, p.x, p.y, p.color, p.life > 0.4); return; }
  if (p.shape === 'heart') {
    g.fillStyle = p.color; px(g, p.x - 2, p.y - 1, 2, 2); px(g, p.x + 1, p.y - 1, 2, 2); px(g, p.x - 2, p.y, 5, 1); px(g, p.x - 1, p.y + 1, 3, 1); px(g, p.x, p.y + 2, 1, 1);
    return;
  }
  g.fillStyle = p.color; px(g, p.x, p.y, p.sz || 1, p.sz || 1);
}
