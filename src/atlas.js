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
  if (spread !== 1) { g.save(); g.translate(fx - 1, 0); g.scale(spread, 1); draw(g, fr[frame % fr.length], 0, fy); g.restore(); }
  else draw(g, fr[frame % fr.length], fx - 1, fy);
  if (weapon) draw(g, weapon, fx + 7, fy - 2, { rot: 0.25, anchorY: 0.85 });
  if (pal) drawAuraFront(g, tier, fx, fy, t, pal, cls);
  if (pet) draw(g, `pet_${pet}_0`, fx - 14, fy + 1);
  return c;
}
