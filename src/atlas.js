// 0x72 스프라이트 시트 로더 + 그리기 도우미
import sheetUrl from './assets/0x72/0x72_DungeonTilesetII_v1.7.png?url';
import listText from './assets/0x72/tile_list_v1.7?raw';

export const frames = {};

// 맵 테마용 색 보정 시트 (캐시)
const tinted = {};
export function tintedSheet(filter) {
  if (!filter || filter === 'none' || !sheet) return sheet;
  if (tinted[filter]) return tinted[filter];
  const c = document.createElement('canvas');
  c.width = sheet.width; c.height = sheet.height;
  const g = c.getContext('2d');
  if (!('filter' in g)) return (tinted[filter] = sheet);
  g.filter = filter;
  g.drawImage(sheet, 0, 0);
  return (tinted[filter] = c);
}
export let sheet = null;

export async function loadAtlas() {
  for (const line of listText.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p.length < 5) continue;
    let name = p[0];
    if (name === 'zombie_anim_f10') name = 'zombie_anim_f0'; // 원본 목록 오타 보정
    frames[name] = { x: +p[1], y: +p[2], w: +p[3], h: +p[4] };
  }
  sheet = await new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = sheetUrl;
  });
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
  ctx.drawImage(opt.src || sheet, f.x, f.y, f.w, f.h, -f.w * s * ax, -f.h * s * ay, f.w * s, f.h * s);
  ctx.restore();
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
  g.drawImage(sheet, f.x, f.y, f.w, f.h, 0, 0, f.w * scale, f.h * scale);
  return c;
}

// 히어로 이미지(몸 + 무기 + 오라) — 캐릭터 선택/프로필/전직 화면용
export function heroCanvas({ body, weapon, aura, scale = 3, frame = 0, spread = 1 }) {
  const W = 30, H = 36;
  const c = document.createElement('canvas');
  c.width = W * scale; c.height = H * scale;
  c.className = 'px-icon';
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.scale(scale, scale);
  if (aura) {
    g.fillStyle = aura; g.globalAlpha = 0.35;
    g.fillRect(6, 30, 18, 3); g.fillRect(8, 29, 14, 5);
    g.globalAlpha = 1;
  }
  const fr = anim(body, 'idle');
  if (spread !== 1) { g.save(); g.translate(13, 0); g.scale(spread, 1); draw(g, fr[frame % fr.length], 0, 33); g.restore(); }
  else draw(g, fr[frame % fr.length], 13, 33);
  if (weapon) draw(g, weapon, 21, 31, { rot: 0.25, anchorY: 0.85 });
  return c;
}
