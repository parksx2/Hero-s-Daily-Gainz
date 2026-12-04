// 0x72 스프라이트 시트 로더 + 그리기 도우미
import sheetUrl from './assets/0x72/0x72_DungeonTilesetII_v1.7.png?url';
import listText from './assets/0x72/tile_list_v1.7?raw';
import naFloorUrl from './assets/na/tileset_floor.png?url';
import naVillageUrl from './assets/na/tileset_village_abandoned.png?url';
import dcUrl from './assets/dcss/dcss_tiles.png?url';
import { DC_TILES } from './assets/dcss/dcss_tiles.js';
import caveUrl from './assets/cave/cave_tiles.png?url';
import { CAVE_TILES } from './assets/cave/cave_tiles.js';
import petsUrl from './assets/pets/pets.png?url';
import { PET_ROWS, PET_CELL } from './assets/pets/pets.js';
import bossUrl from './assets/bosses/bosses.png?url';
import { NA_BOSSES } from './assets/bosses/bosses.js';
import wxUrl from './assets/weapons/weapons.png?url';
import { WX } from './assets/weapons/weapons.js';
import { auraPalette, drawAuraBack, drawAuraFront } from './aura.js';

// Ninja Adventure(CC0) 실외 소품 영역 (tileset_village_abandoned.png)
const NA_PROPS = {
  tree_big: [0, 96, 64, 48], tree_b2: [0, 144, 64, 48], tree_small: [64, 96, 32, 32],
  bush1: [64, 80, 16, 16], bush2: [80, 80, 16, 16], rock_s: [112, 48, 16, 16], rock_m: [128, 64, 16, 16],
  boulder: [112, 80, 32, 32], stump: [96, 176, 16, 16], leaves: [64, 128, 16, 16], tuft: [64, 176, 16, 16],
  tuft2: [80, 176, 16, 16], rocks2: [144, 48, 32, 16], log: [96, 96, 16, 48],
};
const loadImg = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });

export const frames = {};

// 맵 테마용 색 보정 시트 (캐시)
const tinted = {};
export function tintedSheet(filter, base) {
  const src = base || sheet;
  if (!filter || filter === 'none' || !src) return src;
  const key = `${filter}|${src === sheet ? 'main' : src.src}`;
  if (tinted[key]) return tinted[key];
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d');
  if (!('filter' in g)) return (tinted[key] = src);
  g.filter = filter;
  g.drawImage(src, 0, 0);
  return (tinted[key] = c);
}
export function naImage(kind) { return (kind === 'floor' ? frames.naf_0_0 : frames.na_bush1)?.img; }
export let sheet = null;

export async function loadAtlas() {
  for (const line of listText.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p.length < 5) continue;
    let name = p[0];
    if (name === 'zombie_anim_f10') name = 'zombie_anim_f0'; // 원본 목록 오타 보정
    frames[name] = { x: +p[1], y: +p[2], w: +p[3], h: +p[4] };
  }
  const [main, naFloor, naVillage, dc, cave, pets, wx, bossImg] = await Promise.all([loadImg(sheetUrl), loadImg(naFloorUrl), loadImg(naVillageUrl), loadImg(dcUrl), loadImg(caveUrl), loadImg(petsUrl), loadImg(wxUrl), loadImg(bossUrl)]);
  sheet = main;
  // 실외 바닥 타일: naf_x_y (16x16 격자 좌표)
  for (let y = 0; y < Math.floor(naFloor.height / 16); y++) for (let x = 0; x < Math.floor(naFloor.width / 16); x++) {
    frames[`naf_${x}_${y}`] = { x: x * 16, y: y * 16, w: 16, h: 16, img: naFloor };
  }
  for (const [k, [x, y, w, h]] of Object.entries(NA_PROPS)) frames[`na_${k}`] = { x, y, w, h, img: naVillage };
  // 동굴 테마 타일 (DCSS, 32x32): dc_<이름>
  for (const [k, [x, y]] of Object.entries(DC_TILES)) frames[`dc_${k}`] = { x, y, w: 32, h: 32, img: dc };
  // 이끼 동굴·용암 지대 (Ninja Adventure 재배색, 16px): cv_<이름>
  for (const [k, [x, y, w, h]] of Object.entries(CAVE_TILES)) frames[`cv_${k}`] = { x, y, w, h, img: cave };
  // 추가 무기 외형: wx_<이름>
  for (const [k, [x, y, w, h]] of Object.entries(WX)) frames[`wx_${k}`] = { x, y, w, h, img: wx };
  // 펫: pet_<id>_<프레임 0~3>
  for (const [k, r] of Object.entries(PET_ROWS)) for (let i = 0; i < 4; i++) frames[`pet_${k}_${i}`] = { x: i * PET_CELL[0], y: r * PET_CELL[1], w: PET_CELL[0], h: PET_CELL[1], img: pets };
  // 보스: nb_<id>_<프레임>, 얼굴: nbface_<id>
  for (const [k, b] of Object.entries(NA_BOSSES)) {
    for (let i = 0; i < b.n; i++) frames[`nb_${k}_${i}`] = { x: b.x + i * b.w, y: b.y, w: b.w, h: b.h, img: bossImg };
    frames[`nbface_${k}`] = { x: b.face[0], y: b.face[1], w: 38, h: 38, img: bossImg };
  }
}

// 애니메이션 프레임 목록: name_kind_anim_fN → 없으면 name_anim_fN → 없으면 정지 이미지
const animCache = {};
export function anim(name, kind = 'idle') {
  const k = `${name}|${kind}`;
  if (animCache[k]) return animCache[k];
  const out = [];
  for (const pat of [`${name}_${kind}_anim_f`, `${name}_idle_anim_f`, `${name}_anim_f`]) {
    for (let i = 0; i < 8; i++) if (frames[pat + i]) out.push(pat + i);
    if (out.length) break;
  }
  if (!out.length) for (let i = 0; i < 16; i++) if (frames[`${name}_${i}`]) out.push(`${name}_${i}`); // nb_<보스>_<n>
  if (!out.length && frames[name]) out.push(name);
  animCache[k] = out;
  return out;
}

// 발(아래 중앙) 기준으로 그림
export function draw(ctx, name, x, y, opt = {}) {
  const f = frames[name];
  if (!f || !sheet) return;
  const s = opt.scale || 1;
  ctx.save();
  if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (opt.rot) ctx.rotate(opt.rot);
  if (opt.flip) ctx.scale(-1, 1);
  const ax = opt.anchorX ?? 0.5, ay = opt.anchorY ?? 1;
  ctx.drawImage(opt.src || f.img || sheet, f.x, f.y, f.w, f.h, -f.w * s * ax, -f.h * s * ay, f.w * s, f.h * s);
  ctx.restore();
}

// 전직 무기 오라: 1차부터 무기가 직업 오라색으로 은은하게 빛나고, 단계가 오를수록 강해짐
// (캔버스 그림자 흐림으로 빛 번짐. pal = 오라 팔레트)
export function drawWeaponFx(g, name, x, y, opt, tier, pal, t = 0) {
  if (!tier || !pal) return draw(g, name, x, y, opt);
  const pulse = 0.75 + 0.25 * Math.sin(t * 4);
  g.save();
  g.shadowColor = tier >= 3 ? pal.light : pal.main;
  g.shadowBlur = (1.5 + tier * 1.5) * pulse * (opt?.glowScale || 1);
  draw(g, name, x, y, opt);
  if (tier >= 2) { g.shadowBlur *= 1.8; g.globalAlpha = 0.5 * pulse; draw(g, name, x, y, opt); } // 2차부터 한 겹 더
  g.restore();
}

// 그림 위쪽 투명 여백(픽셀) — 머리 꼭대기 위치 (전직 장비 그릴 때)
const topCache = {};
export function topPad(name) {
  if (topCache[name] != null) return topCache[name];
  const f = frames[name]; const img = f && (f.img || sheet);
  if (!f || !img || !img.complete) return 6;
  try {
    const c = document.createElement('canvas'); c.width = f.w; c.height = f.h;
    const g = c.getContext('2d'); g.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    const d = g.getImageData(0, 0, f.w, f.h).data;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (d[(y * f.w + x) * 4 + 3] > 20) return (topCache[name] = y);
  } catch {}
  return (topCache[name] = 6);
}

// ── 전직 장비: 단계마다 겉모습이 달라짐 ──
// 1차: 망토 · 2차: 어깨 갑옷 + 머리 장식 · 최종: 왕관 + 금테 망토
// (x, y) = 발 위치, 오른쪽을 보는 기준. back=true면 몸 뒤(망토), false면 몸 앞
const GEAR_COL = {
  warrior: { cape: '#b13e53', dark: '#6e2134', trim: '#f7c548', plume: '#e43b44' },
  archer: { cape: '#38b764', dark: '#1f6b3b', trim: '#f7c548', plume: '#a7f070' },
  mage: { cape: '#7b3fbf', dark: '#43216b', trim: '#f7c548', plume: '#41a6f6' },
  rogue: { cape: '#333c57', dark: '#1a1c2c', trim: '#c0cbdc', plume: '#b13e53' },
};
export function drawGear(g, tier, cls, body, x, y, t = 0, back = false) {
  if (!tier) return;
  const c = GEAR_COL[cls] || GEAR_COL.warrior;
  const f = frames[body]; if (!f) return;
  const head = y - f.h + topPad(body); // 머리 꼭대기
  const px = (dx, dy, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x + dx), Math.round(dy), w, h); };
  if (back) {
    // 망토: 등 뒤로 늘어지고 끝이 살랑거림 (몸 옆으로 삐져나오게)
    const top = head + 8, len = 10 + (tier >= 3 ? 2 : 0);
    const wave = Math.round(Math.sin(t * 4) * 1);
    px(-8, top, 6, len - 2, c.cape);
    px(-9 + wave, top + len - 3, 7, 3, c.cape);
    px(-8, top, 1, len - 2, c.dark);
    px(-9 + wave, top + len - 1, 7, 1, tier >= 3 ? c.trim : c.dark);
    return;
  }
  if (tier >= 2) {
    // 어깨 갑옷
    px(-4, head + 8, 4, 2, tier >= 3 ? '#f7c548' : '#c0cbdc');
    px(-4, head + 8, 4, 1, '#ffffff');
  }
  if (tier === 2) {
    // 머리 장식(깃털)
    px(-1, head - 2, 2, 3, c.plume); px(-2, head - 3, 2, 1, c.plume);
  }
  if (tier >= 3) {
    // 왕관 (머리에 얹힘)
    const cy = head - 1 + Math.round(Math.sin(t * 3) * 0.5);
    px(-3, cy + 1, 7, 2, '#f7c548');
    px(-3, cy - 1, 1, 2, '#f7c548'); px(0, cy - 2, 1, 3, '#f7c548'); px(3, cy - 1, 1, 2, '#f7c548');
    px(0, cy + 1, 1, 1, '#e43b44'); px(-2, cy + 2, 5, 1, '#c28d2c');
    if (Math.sin(t * 5) > 0.7) px(1, cy - 2, 1, 1, '#ffffff');
  }
}
// 전직 단계별 몸 색 (2차: 은빛 · 최종: 직업별 변신 — 전사 황금 / 궁수 에메랄드 / 마법사 비전 / 도적 그림자)
const SILVER = 'saturate(0.55) brightness(1.18) contrast(1.05)';
const FINAL = {
  warrior: 'sepia(1) saturate(3.2) hue-rotate(-8deg) brightness(1.12)',
  archer: 'sepia(1) saturate(2.6) hue-rotate(70deg) brightness(1.05)',
  mage: 'sepia(1) saturate(2.8) hue-rotate(215deg) brightness(1.1)',
  rogue: 'grayscale(0.5) brightness(0.62) contrast(1.35)',
};
export function tierSrc(tier, cls = 'warrior') { const f = tier >= 3 ? FINAL[cls] || FINAL.warrior : tier === 2 ? SILVER : null; return f ? tintedSheet(f) : undefined; }

// 그림 아래쪽 투명 여백(픽셀) — 큰 보스가 붕 떠 보이지 않게 발을 바닥에 붙일 때 씀
const padCache = {};
export function footPad(name) {
  if (padCache[name] != null) return padCache[name];
  const f = frames[name]; const img = f && (f.img || sheet);
  if (!f || !img || !img.complete) return 0;
  try {
    const c = document.createElement('canvas'); c.width = f.w; c.height = f.h;
    const g = c.getContext('2d'); g.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    const d = g.getImageData(0, 0, f.w, f.h).data;
    let pad = 0;
    for (let y = f.h - 1; y >= 0; y--) {
      let any = false;
      for (let x = 0; x < f.w; x++) if (d[(y * f.w + x) * 4 + 3] > 20) { any = true; break; }
      if (any) break; pad++;
    }
    return (padCache[name] = pad >= f.h ? 0 : pad);
  } catch { return 0; }
}

// DOM용 아이콘 캔버스
export function icon(name, scale = 2, cls = '') {
  const f = frames[name] || frames[anim(name)[0]];
  const c = document.createElement('canvas');
  if (!f) return c;
  c.width = f.w * scale; c.height = f.h * scale;
  c.className = `px-icon ${cls}`;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(f.img || sheet, f.x, f.y, f.w, f.h, 0, 0, f.w * scale, f.h * scale);
  return c;
}

// 운동 종목 아이콘: 망치(세로로 김)·물약(작음)처럼 크기가 달라도 같은 칸(40×40)에 맞춰서 카드 머리 높이가 같게
export function sportIcon(name) {
  const box = document.createElement('span');
  box.className = 'sp-ico';
  box.append(icon(name, 2));
  return box;
}

// 히어로 이미지(몸 + 무기 + 전직 오라) — 캐릭터 선택/프로필/전직 화면용
// tier: 전직 단계(오라 모양), auraKey: 상점 오라 색, t: 오라 애니메이션 시각
export function heroCanvas({ body, weapon, tier = 0, auraKey = null, cls = 'warrior', scale = 3, frame = 0, spread = 1, t = 0.6, pet = null, wscale = 1 }) {
  const W = 44, H = 54, fx = 22, fy = 49;
  const c = document.createElement('canvas');
  c.width = W * scale; c.height = H * scale;
  c.className = 'px-icon';
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.scale(scale, scale);
  const pal = auraPalette(tier, auraKey, cls);
  if (pal) drawAuraBack(g, tier, fx, fy, t, pal, cls);
  const fr = anim(body, 'idle');
  const fname = fr[frame % fr.length];
  drawGear(g, tier, cls, fname, fx - 1, fy, t, true);
  const src = tierSrc(tier, cls);
  if (spread !== 1) { g.save(); g.translate(fx - 1, 0); g.scale(spread, 1); draw(g, fname, 0, fy, { src }); g.restore(); }
  else draw(g, fname, fx - 1, fy, { src });
  drawGear(g, tier, cls, fname, fx - 1, fy, t, false);
  if (weapon) drawWeaponFx(g, weapon, fx + 7, fy - 2, { rot: 0.25, anchorY: 0.85, glowScale: scale }, tier, pal, t);
  if (pal) drawAuraFront(g, tier, fx, fy, t, pal, cls);
  if (pet) draw(g, `pet_${pet}_0`, fx - 14, fy + 1);
  return c;
}
