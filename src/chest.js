// 보물상자: 운동을 끝내야만 얻는 랜덤 보상 (돈으로는 못 삼)
// - 인증된 운동(헬스장 위치·GPS 러닝)일수록 좋은 상자가 잘 나옴. 타이머 운동은 기본 확률
// - 매일 연속으로 운동하면 확률이 올라감 (최대 10일)
// - 하루 최대 3개
import { store, dayKey, pushLog, _dayIndex } from './store.js';
import { SHOP, DROP_POOL, shopItem } from './data.js';
import { addHearts } from './progress.js';
import { grantGems } from './wallet.js';

export const CHEST_TIERS = [
  { id: 'wood', name: '나무 상자', color: '#a0714f', glow: '#d8b48a', filter: 'sepia(0.6) saturate(0.8) brightness(0.9)' },
  { id: 'iron', name: '강철 상자', color: '#7fa3c7', glow: '#cfe6ff', filter: 'saturate(0.2) brightness(1.25) contrast(1.1)' },
  { id: 'gold', name: '황금 상자', color: '#f7c548', glow: '#fff2a8', filter: 'sepia(1) saturate(3) brightness(1.15)' },
  { id: 'legend', name: '전설 상자', color: '#c86bff', glow: '#f3c6ff', filter: 'sepia(1) saturate(3) hue-rotate(230deg) brightness(1.15)' },
];
export const CHEST_DAILY_MAX = 3;
// 기본 확률(%) [나무, 강철, 황금, 전설]
export const CHEST_ODDS = {
  verified: [45, 33, 17, 5], // 헬스장 위치 확인 · GPS 러닝
  timer: [62, 27, 9, 2],     // 타이머로 잰 운동 (루틴 완료 · 유산소 보스)
};
export const GRADE_NAME = { verified: '인증된 운동', timer: '타이머 운동' };
const S = () => store.s;

// 연속 운동 일수 (오늘 또는 어제까지 이어진 날 수)
export function workoutStreak() {
  const days = S().days || {};
  const did = (k) => Object.keys(days[k]?.sp || {}).length > 0;
  let t = _dayIndex(dayKey());
  const set = new Set(Object.keys(days).filter(did).map((k) => _dayIndex(k)));
  if (!set.has(t)) t -= 1;
  let n = 0;
  while (set.has(t - n)) n++;
  return n;
}
export function oddsFor(grade, streak = workoutStreak()) {
  const o = [...(CHEST_ODDS[grade] || CHEST_ODDS.timer)];
  const s = Math.min(10, streak);
  const ep = s * 1, lg = s * 0.5; // 연속 1일마다 황금 +1%, 전설 +0.5%
  o[2] += ep; o[3] += lg; o[0] = Math.max(5, o[0] - ep - lg);
  const sum = o.reduce((a, b) => a + b, 0);
  return o.map((x) => Math.round((x / sum) * 1000) / 10);
}
export function chestsToday() { const st = S(); return (st.chestLog || {})[dayKey()] || 0; }

// 상자 얻기 (운동 끝날 때 호출). 오늘 한도면 null
export function grantChest(grade, why) {
  const st = S();
  st.chests ||= []; st.chestLog ||= {};
  const d = dayKey();
  if ((st.chestLog[d] || 0) >= CHEST_DAILY_MAX) return null;
  st.chestLog[d] = (st.chestLog[d] || 0) + 1;
  for (const k of Object.keys(st.chestLog)) if (_dayIndex(k) < _dayIndex(d) - 14) delete st.chestLog[k];
  const c = { id: `${Date.now()}`, grade, why, streak: workoutStreak(), at: Date.now() };
  st.chests.push(c);
  store.save();
  return c;
}

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
function unownedItems(filter) {
  const st = S();
  const atk = { warrior: 'melee', rogue: 'melee', archer: 'arrow', mage: 'magic' }[st.cls];
  const left = SHOP.filter((x) => x.kind !== 'potion' && !x.raid && !st.inv.owned.includes(x.id) && filter(x));
  const fit = left.filter((x) => x.kind !== 'weapon' || !x.for || x.for === atk);
  return fit.length ? fit : left;
}
// 상자 열기: 등급을 굴리고 보상을 바로 지급
export function openChest(chestId) {
  const st = S();
  const i = (st.chests || []).findIndex((c) => c.id === chestId);
  if (i < 0) return null;
  const c = st.chests.splice(i, 1)[0];
  const odds = oddsFor(c.grade, c.streak);
  let r = Math.random() * 100, tier = 0;
  for (let k = 0; k < odds.length; k++) { if (r < odds[k]) { tier = k; break; } r -= odds[k]; tier = k; }
  if (c.fixedTier != null) tier = c.fixedTier; // 챌린지 보상 상자는 등급 확정
  const out = { tier, gold: 0, hearts: 0, gems: 0, potions: [], item: null };
  const potion = (id) => { st.inv.potions[id] = (st.inv.potions[id] || 0) + 1; out.potions.push(shopItem(id)); };
  if (tier === 0) { out.gold = rnd(20, 45); if (Math.random() < 0.3) potion('potion_s'); }
  if (tier === 1) {
    out.gold = rnd(60, 110); potion('potion_s');
    if (Math.random() < 0.25) { const p = unownedItems((x) => (x.price || 0) <= 400 && x.price); if (p.length) out.item = pickOne(p); }
  }
  if (tier === 2) {
    out.gold = rnd(150, 260); out.hearts = 1; potion('potion_l');
    if (Math.random() < 0.7) { const p = unownedItems((x) => (x.price || 0) <= 1000 && x.price); if (p.length) out.item = pickOne(p); }
  }
  if (tier === 3) {
    out.gold = rnd(400, 700); out.hearts = 3; potion('potion_l');
    // 전설: 상점에서 못 사는 한정 아이템 우선
    let p = unownedItems((x) => DROP_POOL.includes(x.id));
    if (!p.length) p = unownedItems((x) => (x.price || 0) >= 900);
    if (p.length) out.item = pickOne(p); else out.gold += 800;
  }
  if (tier === 2) out.gems = 2;
  if (tier === 3) out.gems = 8;
  st.gold += out.gold; if (out.gems) grantGems('chest', c.id, out.gems); // 💎는 서버 지갑으로
  if (out.item) { st.inv.owned.push(out.item.id); st.stats.drops = (st.stats.drops || 0) + 1; }
  if (out.hearts) addHearts(out.hearts, `${CHEST_TIERS[tier].name}`);
  st.stats.chests = (st.stats.chests || 0) + 1;
  st.stats[`chest_${CHEST_TIERS[tier].id}`] = (st.stats[`chest_${CHEST_TIERS[tier].id}`] || 0) + 1;
  pushLog(`${CHEST_TIERS[tier].name} 열기: +${out.gold}G${out.item ? ` · ${out.item.name}` : ''}`);
  store.save();
  return out;
}
