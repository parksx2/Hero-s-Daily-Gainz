// 득근 챌린지: 기간(1주~3개월)과 주간 운동 횟수를 정하고, 한 주라도 못 채우면 실패
// 실패한 주가 생기면 한 번만 '광고 보고 다시 기회'로 그 주를 살릴 수 있음
import { store, dayKey, pushLog, _dayIndex } from './store.js';
import { grantGems } from './wallet.js';

export const CH_WEEKS = [1, 2, 4, 8, 12];
export const CH_TARGETS = [2, 3, 4, 5, 6, 7];
// 보상: 💎(나중에 꾸미기에 쓰는 보석) + 확정 등급 상자 + 골드. 주간 횟수가 높을수록 더 줌
export function chReward(weeks, target) {
  const base = { 1: [10, 300, [2]], 2: [25, 600, [2, 2]], 4: [60, 1200, [3]], 8: [150, 2500, [3, 3]], 12: [250, 4000, [3, 3, 3]] }[weeks] || [10, 300, [2]];
  const mul = 1 + Math.max(0, target - 3) * 0.25; // 주 4회부터 25%씩 더
  return { gems: Math.round(base[0] * mul), gold: Math.round(base[1] * mul), chests: base[2] };
}
const S = () => store.s;
const di = (k) => _dayIndex(k);
const did = (st, k) => Object.keys(st.days?.[k]?.sp || {}).length > 0;
// 시작일부터 i번째 주(7일 묶음)의 날짜 키들
function blockDays(c, i) {
  const out = []; const start = di(c.start) + i * 7;
  for (const k of Object.keys(S().days || {})) { const x = di(k); if (x >= start && x < start + 7) out.push(k); }
  return out;
}
export function blockCount(c, i) { const st = S(); return blockDays(c, i).filter((k) => did(st, k)).length; }
export function challenge() { return S().challenge || null; }
export function chStatus(c = challenge()) {
  if (!c) return null;
  const today = di(dayKey());
  const cur = Math.floor((today - di(c.start)) / 7); // 지금 몇 번째 주(0부터)
  const dayInBlock = (today - di(c.start)) % 7;
  return { cur: Math.min(cur, c.weeks - 1), dayInBlock, count: blockCount(c, Math.min(cur, c.weeks - 1)), daysLeft: c.weeks * 7 - (today - di(c.start)) };
}
export function startChallenge(weeks, target) {
  const st = S();
  st.challenge = { id: `${Date.now()}`, start: dayKey(), weeks, target, checked: 0, revived: false, saved: [], pending: null, state: 'active' };
  pushLog(`득근 챌린지 시작: ${weeks}주 · 주 ${target}회`);
  store.save();
  return st.challenge;
}
export function giveUpChallenge() { const st = S(); if (st.challenge) { archive(st.challenge, 'giveup'); st.challenge = null; store.save(); } }
function archive(c, result) {
  const st = S();
  st.chHistory = [...(st.chHistory || []), { weeks: c.weeks, target: c.target, start: c.start, end: dayKey(), result }].slice(-20);
  st.stats[`ch_${result}`] = (st.stats[`ch_${result}`] || 0) + 1;
}
// 끝난 주들을 검사. 돌려주는 값: { type: 'pending' | 'fail' | 'success' | null, week }
export function checkChallenge() {
  const st = S(); const c = st.challenge;
  if (!c || c.state !== 'active') return { type: null };
  if (c.pending != null) return { type: 'pending', week: c.pending };
  const today = di(dayKey());
  const finished = Math.min(c.weeks, Math.floor((today - di(c.start)) / 7)); // 다 지나간 주 수
  while (c.checked < finished) {
    const i = c.checked;
    const n = blockCount(c, i);
    if (n < c.target && !c.saved.includes(i)) {
      if (!c.revived) { c.pending = i; store.save(); return { type: 'pending', week: i, count: n }; }
      c.state = 'fail'; archive(c, 'fail'); store.save();
      return { type: 'fail', week: i, count: n };
    }
    c.checked++;
  }
  if (c.checked >= c.weeks) { c.state = 'success'; store.save(); return { type: 'success' }; }
  store.save();
  return { type: null };
}
// 광고 보고 그 주를 살림 (챌린지당 한 번)
export function reviveWeek() {
  const c = challenge(); if (!c || c.pending == null) return false;
  c.saved.push(c.pending); c.revived = true; c.pending = null; c.checked++;
  pushLog('득근 챌린지: 광고 보고 다시 기회!');
  store.save(); return true;
}
export function failPending() {
  const st = S(); const c = st.challenge; if (!c || c.pending == null) return;
  c.state = 'fail'; c.pending = null; archive(c, 'fail'); store.save();
}
// 성공 보상 받기 (상자는 확정 등급으로 넣어줌)
export function claimChallenge() {
  const st = S(); const c = st.challenge; if (!c || c.state !== 'success') return null;
  const r = chReward(c.weeks, c.target);
  grantGems('challenge', `${c.start}_${c.weeks}_${c.target}`, r.gems); st.gold += r.gold; // 💎는 서버 지갑으로
  st.chests ||= [];
  r.chests.forEach((t, i) => st.chests.push({ id: `${Date.now()}_${i}`, grade: 'verified', why: `${c.weeks}주 챌린지 성공`, streak: 0, at: Date.now(), fixedTier: t }));
  archive(c, 'success');
  st.challenge = null;
  pushLog(`득근 챌린지 성공! 💎${r.gems} +${r.gold}G`);
  store.save();
  return r;
}
export function clearFailed() { const st = S(); if (st.challenge?.state === 'fail') { st.challenge = null; store.save(); } }
