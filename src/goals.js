// 운동 기록(세션)·오늘 미션 시간·목표(새 방식)
// 원칙: 앱이 기록으로 확인할 수 있는 것만 보상 목표. 증명된 기록(헬스 커넥트·GPS·장소 출석)은 100%,
//       시작/끝 타이머 기록만으로 채우면 TIMER_FACTOR(20%).
// 출처 이름은 'hc'(헬스 커넥트·나중에 애플 건강), 'gps', 'place', 'timer' — iOS에서도 같은 자리에 꽂히게.
import { store, dayKey, now, grantGoalReward } from './store.js';
import { SPORTS, dailyMinFor, TIMER_FACTOR } from './data.js';
import { markBy } from './progress.js';

const S = () => store.s;
const DAY = 86400000;

// ── 세션 기록 ────────────────────────────────────────────
export function addSession({ sport, min = 0, km = 0, src, t = now() }) {
  if (!sport || !SPORTS[sport] || !(min > 0)) return;
  const s = S();
  (s.sess ||= []).push({ t, day: dayKey(t), sport, min: Math.round(min), km: Math.round((km || 0) * 100) / 100, src });
  if (s.sess.length > 600) s.sess.splice(0, s.sess.length - 600);
  if (src === 'timer') markBy(dayKey(t), sport, { min: Math.round(min) }, 'tmBy');
  store.save();
  checkGoals();
}

// 그날 종목 운동 시간: ver = 증명된 시간(장소·GPS 기록과 헬스 커넥트 중 큰 쪽, 같은 운동이 두 번 세지지 않게), tm = 타이머
export function dayMinutes(sport, day = dayKey()) {
  const d = S().days?.[day] || {};
  const ver = Math.max(d.by?.[sport]?.min || 0, d.hcBy?.[sport]?.min || 0);
  return { ver, tm: d.tmBy?.[sport]?.min || 0 };
}

// 이 종목을 증명할 수단이 있나 (안내 문구용)
export function proofOptions(sport) {
  const s = S();
  return { hc: !!s.hc?.on, place: !!(SPORTS[sport]?.place && s.sports?.[sport]?.place), gps: sport === 'run' };
}
export const hasProof = (sport) => { const p = proofOptions(sport); return p.hc || p.place || p.gps; };

// ── 오늘 미션 (헬스 외) ─────────────────────────────────
export function todayStatus(sport) {
  const target = dailyMinFor(sport);
  const { ver, tm } = dayMinutes(sport);
  const ok = ver + tm >= target;
  const factor = ver >= target ? 1 : TIMER_FACTOR;
  return { target, ver, tm, total: ver + tm, ok, factor };
}

// 시작/끝 타이머
export const sessTimer = () => S().sessTimer || null;
export function startSessTimer(sport) { S().sessTimer = { sport, start: now() }; store.save(); }
export function stopSessTimer() {
  const s = S(); const tm = s.sessTimer; if (!tm) return null;
  s.sessTimer = null;
  const min = Math.min(240, Math.round((now() - tm.start) / 60000));
  if (min >= 3) addSession({ sport: tm.sport, min, src: 'timer', t: tm.start });
  store.save();
  return { sport: tm.sport, min };
}

// ── 목표 ────────────────────────────────────────────────
// kind: lift(헬스: 운동·무게·횟수) · runDist(한 번에 km) · run5k(5km 기록 초) · swimDist(한 번에 m) · hours(이번 달 시간) · memo(나만의 목표, 보상 없음)
export const KIND_LABEL = { lift: '무게', runDist: '한 번에 달리기', runTime: '거리별 기록', run5k: '5km 기록', swimDist: '한 번에 수영', hours: '이번 달 운동 시간', memo: '나만의 목표' };
// 러닝 기록 목표 거리 (그 거리 이상 달린 기록의 페이스로 계산)
export const RUN_DISTS = [[1, '1km'], [3, '3km'], [5, '5km'], [10, '10km'], [21.0975, '하프'], [42.195, '풀코스']];
export const distName = (d) => (RUN_DISTS.find((x) => x[0] === d) || [d, `${d}km`])[1];
export function kindsFor(sport) {
  if (sport === 'gym') return ['lift', 'hours', 'memo'];
  if (sport === 'run') return ['runDist', 'runTime', 'hours', 'memo'];
  if (sport === 'swim') return ['swimDist', 'hours', 'memo'];
  return ['hours', 'memo'];
}
export const goalsOf = (sport) => (S().goalsV2 || []).filter((g) => g.sport === sport);
const monthKey = (t = now()) => dayKey(t).slice(0, 7);
export const fmtSec = (sec) => { sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return `${h ? `${h}시간 ` : ''}${m}분 ${String(s).padStart(2, '0')}초`; };

const sessOf = (sport, since = 0, verifiedOnly = true) => (S().sess || []).filter((x) => x.sport === sport && x.t >= since && (!verifiedOnly || x.src !== 'timer'));
function bestLift(ex, reps, since = 0) {
  let best = null;
  for (const e of S().workLog || []) {
    if (e.sport !== 'gym' || e.ex !== ex || e.t < since) continue;
    const w = +e.v?.w || 0, r = +e.v?.r || 0;
    if (r >= reps && (best == null || w > best)) best = w;
  }
  return best;
}
const bestTime = (dist, since = 0) => {
  const xs = sessOf('run', since).filter((x) => x.km >= dist - 0.05 && x.min > 0).map((x) => (x.min * 60 * dist) / x.km);
  return xs.length ? Math.min(...xs) : null;
};
const bestKm = (sport, since = 0) => { const xs = sessOf(sport, since).map((x) => x.km || 0); return xs.length ? Math.max(...xs) : 0; };
function monthMinutes(sport, month) {
  let ver = 0, tm = 0;
  for (const [day] of Object.entries(S().days || {})) {
    if (!day.startsWith(month)) continue;
    const m = dayMinutes(sport, day); ver += m.ver; tm += m.tm;
  }
  return { ver, tm };
}

// 진행 상황: { pct, reached, factor, curText, targetText }
export function evalGoal(g) {
  if (g.kind === 'lift') {
    const cur = bestLift(g.ex, g.r, g.setAt) ?? bestLift(g.ex, g.r) ?? 0;
    const since = bestLift(g.ex, g.r, g.setAt);
    return { pct: g.w ? Math.min(1, cur / g.w) : (since != null ? 1 : 0), reached: since != null && since >= g.w, factor: 1, curText: g.w ? `최고 ${cur}kg×${g.r}회` : `${g.r}회 이상 기록 ${since != null ? '있음' : '아직'}`, targetText: `${g.ex} ${g.w ? `${g.w}kg×` : '맨몸 '}${g.r}회` };
  }
  if (g.kind === 'runDist' || g.kind === 'swimDist') {
    const sport = g.kind === 'runDist' ? 'run' : 'swim';
    const cur = bestKm(sport, g.setAt); const tgt = g.kind === 'runDist' ? g.km : g.m / 1000;
    const fmt = (km) => (g.kind === 'runDist' ? `${Math.round(km * 10) / 10}km` : `${Math.round(km * 1000)}m`);
    return { pct: Math.min(1, cur / tgt), reached: cur >= tgt, factor: 1, curText: `목표 후 최고 ${fmt(cur)}`, targetText: `한 번에 ${fmt(tgt)}` };
  }
  if (g.kind === 'runTime' || g.kind === 'run5k') {
    const dist = g.dist || 5; const cur = bestTime(dist, g.setAt);
    return { pct: cur ? Math.min(1, g.sec / cur) : 0, reached: cur != null && cur <= g.sec, factor: 1, curText: cur ? `목표 후 최고 ${fmtSec(cur)}` : `${distName(dist)} 이상 달린 기록이 아직 없어요`, targetText: `${distName(dist)} ${fmtSec(g.sec)} 안에` };
  }
  if (g.kind === 'hours') {
    const { ver, tm } = monthMinutes(g.sport, g.month);
    const need = g.hours * 60;
    return { pct: Math.min(1, (ver + tm) / need), reached: ver + tm >= need, factor: ver >= need ? 1 : TIMER_FACTOR,
      curText: `${Math.floor((ver + tm) / 60)}시간 ${(ver + tm) % 60}분${tm ? ` (타이머 ${tm}분)` : ''}`, targetText: `${g.month.slice(5)}월 ${g.hours}시간`, expired: g.month < monthKey() };
  }
  return { pct: g.checked ? 1 : 0, reached: !!g.checked, factor: 0, curText: '', targetText: g.text };
}

export function addGoal(g) {
  const s = S();
  (s.goalsV2 ||= []).push({ id: `g${now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, setAt: now(), clearedAt: null, ...g });
  store.save();
}
export function removeGoal(id) { const s = S(); s.goalsV2 = (s.goalsV2 || []).filter((g) => g.id !== id); store.save(); }
export function claimGoal(id) {
  const g = (S().goalsV2 || []).find((x) => x.id === id); if (!g || g.clearedAt) return null;
  const ev = evalGoal(g); if (!ev.reached) return null;
  g.clearedAt = now(); store.save();
  if (g.kind === 'memo') return { memo: true };
  return grantGoalReward(`${SPORTS[g.sport].name} ${ev.targetText}`, ev.factor);
}

// 목표에 새로 도달했는지 (알림 한 번만)
let reachedCb = null;
export const onGoalReached = (fn) => { reachedCb = fn; };
export function checkGoals() {
  const s = S();
  for (const g of s.goalsV2 || []) {
    if (g.clearedAt || g.kind === 'memo' || g.notified) continue;
    if (evalGoal(g).reached) { g.notified = true; store.save(); reachedCb?.(g); }
  }
}

// ── 추천값 (최근 기록 기준) ──────────────────────────────
const inc = (w) => (w >= 20 ? 2.5 : w >= 5 ? 1 : 0.5);
export function liftCandidates(days = 30) {
  const since = now() - days * DAY; const by = {};
  for (const e of S().workLog || []) {
    if (e.sport !== 'gym' || e.t < since || e.v?.w == null) continue;
    const o = (by[e.ex] ||= { n: 0, w: -1, r: 0 }); o.n++;
    const w = +e.v.w || 0, r = +e.v.r || 0;
    if (w > o.w || (w === o.w && r > o.r)) { o.w = w; o.r = r; }
  }
  return Object.entries(by).sort((a, b) => b[1].n - a[1].n).map(([ex, o]) => (o.w > 0
    ? { kind: 'lift', sport: 'gym', ex, w: Math.round((o.w + inc(o.w)) * 10) / 10, r: o.r || 10, base: `최고 ${o.w}kg×${o.r}회` }
    : { kind: 'lift', sport: 'gym', ex, w: 0, r: (o.r || 10) + 2, base: `최고 맨몸 ${o.r}회` }));
}
export function suggest(sport) {
  const out = [];
  if (sport === 'gym') out.push(...liftCandidates().slice(0, 4));
  if (sport === 'run') {
    const km = bestKm('run'); out.push({ kind: 'runDist', sport, km: km ? Math.ceil(km * 1.1 * 2) / 2 : 3, base: km ? `최고 ${Math.round(km * 10) / 10}km` : '' });
    for (const [d] of RUN_DISTS) { const p = bestTime(d); if (p) out.push({ kind: 'runTime', sport, dist: d, sec: Math.round((p * 0.98) / 5) * 5, base: `${distName(d)} 최고 ${fmtSec(p)}` }); }
  }
  if (sport === 'swim') { const km = bestKm('swim'); out.push({ kind: 'swimDist', sport, m: km ? Math.ceil(km * 1000 * 1.1 / 50) * 50 : 500, base: km ? `최고 ${Math.round(km * 1000)}m` : '' }); }
  if (sport !== 'gym') {
    let min = 0; for (let i = 1; i <= 30; i++) { const m = dayMinutes(sport, dayKey(now() - i * DAY)); min += m.ver + m.tm; }
    const freq = S().sports?.[sport]?.freq || 2;
    const hours = Math.max(2, Math.round(min ? (min / 60) * 1.15 : (freq * 4 * dailyMinFor(sport)) / 60));
    out.push({ kind: 'hours', sport, hours, month: monthKey(), base: min ? `최근 30일 ${Math.round(min / 60)}시간` : '' });
  }
  return out;
}
// 오늘 기록 직후 물어볼지: 그 종목에 진행 중인 목표가 없고, 7일 안에 물어본 적 없을 때
export function shouldAsk(sport) {
  const s = S();
  if (goalsOf(sport).some((g) => !g.clearedAt && g.kind !== 'memo')) return false;
  const last = s.goalAsk?.[sport] || 0;
  if (now() - last < 7 * DAY) return false;
  return suggest(sport).some((x) => x.base);
}
export function markAsked(sport) { (S().goalAsk ||= {})[sport] = now(); store.save(); }
