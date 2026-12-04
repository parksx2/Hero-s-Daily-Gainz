// 헬스 커넥트(안드로이드) 연동: 유산소 운동 기록과 걸음 수를 읽어 💗 하트로 바꿈
// 직접 누르는 기록과 달리 폰·워치가 잰 기록이라, 골드가 아닌 전용 화폐(하트)로 따로 보상함
import { Capacitor } from '@capacitor/core';
import { Health } from 'capacitor-health';
import { store, dayKey, pushLog } from './store.js';
import { heartsForWorkout, addHearts, markDay, markBy } from './progress.js';
import { HEART } from './data.js';
import { dbg } from './debuglog.js';
import { addSession } from './goals.js';

const PERMS = ['READ_WORKOUTS', 'READ_STEPS', 'READ_DISTANCE', 'READ_ACTIVE_CALORIES'];
// 헬스 커넥트 운동 종류 → 용사는 오늘도 득근 중 종목 (달력·주간 목표에 반영)
const TYPE_TO_SPORT = {
  RUNNING: 'run', RUNNING_TREADMILL: 'run', SWIMMING_POOL: 'swim', SWIMMING_OPEN_WATER: 'swim', TENNIS: 'tennis', BADMINTON: 'badminton',
};
const CARDIO = new Set(['RUNNING', 'RUNNING_TREADMILL', 'WALKING', 'HIKING', 'BIKING', 'BIKING_STATIONARY', 'SWIMMING_POOL', 'SWIMMING_OPEN_WATER',
  'ELLIPTICAL', 'ROWING', 'ROWING_MACHINE', 'STAIR_CLIMBING', 'STAIR_CLIMBING_MACHINE', 'TENNIS', 'BADMINTON', 'TABLE_TENNIS']);
export const TYPE_KO = {
  RUNNING: '러닝', RUNNING_TREADMILL: '러닝머신', WALKING: '걷기', HIKING: '등산', BIKING: '자전거', BIKING_STATIONARY: '실내 자전거',
  SWIMMING_POOL: '수영', SWIMMING_OPEN_WATER: '바다 수영', ELLIPTICAL: '일립티컬', ROWING: '조정', ROWING_MACHINE: '로잉머신',
  STAIR_CLIMBING: '계단', STAIR_CLIMBING_MACHINE: '천국의 계단', TENNIS: '테니스', BADMINTON: '배드민턴', TABLE_TENNIS: '탁구',
};

// 주의: Capacitor 플러그인 객체를 async 함수에서 return 하거나 await 하면
// JS가 .then()을 호출해 'HealthPlugin.then() is not implemented' 오류가 남 → 동기 함수로만 꺼냄
function plugin() {
  if (!Capacitor.isNativePlatform()) return null;
  return Health;
}
// 플러그인은 앱을 켤 때마다 isHealthAvailable()을 먼저 불러야 내부 클라이언트가 만들어짐
// (안 부르면 'lateinit property healthConnectClient has not been initialized' 오류) → 읽기 전에 항상 한 번 보장
let readyP = null;
async function ensureReady() {
  const H = plugin(); if (!H) return false;
  if (!readyP) readyP = H.isHealthAvailable().then((r) => !!r?.available).catch(() => false);
  const ok = await readyP;
  if (!ok) readyP = null; // 실패하면 다음에 다시 시도
  return ok;
}
export async function healthAvailable() {
  const H = plugin();
  if (!H) return { ok: false, why: '안드로이드 앱에서만 쓸 수 있어요' };
  try { readyP = null; const ok = await ensureReady(); return ok ? { ok: true } : { ok: false, why: '헬스 커넥트 앱이 없어요', install: true }; }
  catch (e) { return { ok: false, why: e.message }; }
}
export async function connectHealth() {
  const H = plugin();
  if (!H) return { ok: false, msg: '안드로이드 앱에서만 쓸 수 있어요' };
  const a = await healthAvailable();
  if (!a.ok) { if (a.install) { try { await H.showHealthConnectInPlayStore(); } catch {} } return { ok: false, msg: a.why }; }
  try {
    const r = await H.requestHealthPermissions({ permissions: PERMS });
    // 안드로이드는 { READ_STEPS: true, ... } 객체, iOS 문서는 [{ READ_STEPS: true }, ...] 배열이라 둘 다 처리
    const pm = r?.permissions || {};
    const vals = Array.isArray(pm) ? pm.flatMap((x) => Object.values(x)) : Object.values(pm);
    dbg('hc', `권한 결과 ${JSON.stringify(pm)}`);
    const granted = vals.some(Boolean);
    if (!granted) return { ok: false, msg: '권한을 허용하지 않았어요. 헬스 커넥트 앱에서 용사는 오늘도 득근 중 권한을 켜주세요.', settings: true };
    const s = store.s;
    s.hc.on = true;
    // 연결한 날 이전 기록은 하트로 안 바꿈 (오늘 0시부터)
    if (!s.hc.since) { const d = new Date(); d.setHours(0, 0, 0, 0); s.hc.since = d.getTime(); s.hc.lastSync = d.getTime(); }
    store.save();
    return { ok: true };
  } catch (e) { return { ok: false, msg: e.message }; }
}
export async function openHealthSettings() { const H = plugin(); try { await ensureReady(); await H?.openHealthConnectSettings(); } catch {} }
export function healthStatus() { const hc = store.s.hc || {}; return { on: !!hc.on, lastSync: hc.lastSync || 0 }; }

// 동기화: 마지막 동기화 이후 새 유산소 기록 → 하트, 걸음 수 → 하트(하루 최대치)
export async function syncHealth() {
  const s = store.s;
  if (!s?.hc?.on) return null;
  const H = plugin();
  if (!H) return null;
  if (!(await ensureReady())) return { error: '헬스 커넥트를 사용할 수 없어요' };
  const from = new Date(Math.max(s.hc.since || 0, (s.hc.lastSync || Date.now()) - 2 * 86400000)); // 늦게 올라오는 기록 대비 2일 겹쳐 읽기
  const to = new Date();
  const res = { workouts: [], hearts: 0, steps: 0 };
  try {
    const { workouts } = await H.queryWorkouts({ startDate: from.toISOString(), endDate: to.toISOString(), includeHeartRate: false, includeRoute: false, includeSteps: false });
    for (const w of workouts || []) {
      const key = w.id || `${w.startDate}|${w.workoutType}`;
      if (s.hc.seen[key] || !CARDIO.has(w.workoutType)) continue;
      if (new Date(w.startDate).getTime() < (s.hc.since || 0)) continue;
      s.hc.seen[key] = 1;
      const n = heartsForWorkout(w);
      const day = dayKey(new Date(w.startDate).getTime());
      const km = (w.distance || 0) / 1000;
      const sp = TYPE_TO_SPORT[w.workoutType];
      // 확인된 운동이라 달력·주간 목표에도 반영 (내 종목일 때)
      markDay(sp && s.sports[sp] ? sp : null, { hcMin: Math.round((w.duration || 0) / 60), hcKm: Math.round(km * 10) / 10 }, day);
      // 종목별로 따로 (러닝 거리·수영 거리·그 외 유산소 시간이 섞이지 않게)
      markBy(day, sp || 'cardio', { min: Math.round((w.duration || 0) / 60), km, n: 1 }, 'hcBy');
      if (sp) addSession({ sport: sp, min: Math.round((w.duration || 0) / 60), km, src: 'hc', t: new Date(w.startDate).getTime() }); // 미션·목표용 (증명된 기록)
      if (sp === 'run' && km) s.stats.runKm = (s.stats.runKm || 0) + km;
      if (n > 0) addHearts(n, `${TYPE_KO[w.workoutType] || '유산소'} ${Math.round((w.duration || 0) / 60)}분${km ? ` ${km.toFixed(1)}km` : ''}`);
      res.workouts.push({ type: w.workoutType, min: Math.round((w.duration || 0) / 60), km, hearts: n });
      res.hearts += n;
    }
    // 걸음 수: 하루 2000보마다 1하트 (하루 최대 5)
    // 하루 단위로 정확히 자르려면 시작을 그날 0시로 맞춰야 함 (안 그러면 0:55~다음날 0:55처럼 날짜가 섞임)
    const dayFrom = new Date(from); dayFrom.setHours(0, 0, 0, 0);
    const { aggregatedData } = await H.queryAggregated({ startDate: dayFrom.toISOString(), endDate: to.toISOString(), dataType: 'steps', bucket: 'day' });
    for (const b of aggregatedData || []) {
      const day = dayKey(new Date(b.startDate).getTime());
      if (new Date(b.endDate).getTime() <= (s.hc.since || 0)) continue;
      const earned = Math.min(HEART.stepsDailyMax, Math.floor((b.value || 0) / HEART.stepsPer));
      const prev = s.hc.stepsDay[day] || 0;
      if (earned > prev) { addHearts(earned - prev, `${day.slice(5)} 걸음 ${Math.round(b.value).toLocaleString()}보`); res.hearts += earned - prev; s.hc.stepsDay[day] = earned; }
      (s.days[day] ||= { sp: {} }).steps = Math.round(b.value || 0);
      if (day === dayKey()) res.steps = Math.round(b.value || 0);
    }
    s.hc.lastSync = to.getTime();
    store.save();
    dbg('hc', `동기화: 운동 ${res.workouts.length}개, 💗+${res.hearts}`);
    return res;
  } catch (e) {
    dbg('hc', `동기화 실패 ${e.message}`);
    pushLog(`헬스 커넥트 동기화 실패: ${e.message}`);
    return { error: e.message };
  }
}

// 진단(디버그): 최근 N일 헬스 커넥트 데이터를 하트 지급 없이 그대로 읽어서 보여줌
export async function diagnoseHealth(days = 7) {
  const H = plugin();
  if (!H) return ['안드로이드 앱에서만 쓸 수 있어요'];
  if (!(await ensureReady())) return ['헬스 커넥트를 사용할 수 없어요'];
  const out = [];
  const to = new Date(), from = new Date(Date.now() - days * 86400000);
  from.setHours(0, 0, 0, 0);
  const range = { startDate: from.toISOString(), endDate: to.toISOString() };
  try {
    const a = await H.isHealthAvailable(); out.push(`헬스 커넥트 사용 가능: ${a.available}`);
    const p = await H.checkHealthPermissions({ permissions: PERMS });
    out.push(`권한: ${JSON.stringify(p.permissions)}`);
  } catch (e) { out.push(`권한 확인 실패: ${e.message}`); }
  for (const [type, unit, fmt] of [['steps', '보', (v) => Math.round(v).toLocaleString()], ['distance', 'km', (v) => (v / 1000).toFixed(2)], ['active-calories', 'kcal', (v) => Math.round(v)]]) {
    try {
      const { aggregatedData } = await H.queryAggregated({ ...range, dataType: type, bucket: 'day' });
      const rows = (aggregatedData || []).filter((b) => b.value);
      out.push(`[${type}] ${rows.length ? rows.map((b) => `${String(b.startDate).slice(5, 10)} ${fmt(b.value)}${unit}`).join(' / ') : '데이터 없음'}`);
    } catch (e) { out.push(`[${type}] 실패: ${e.message}`); }
  }
  try {
    const { workouts } = await H.queryWorkouts({ ...range, includeHeartRate: false, includeRoute: false, includeSteps: false });
    out.push(`[운동 기록] ${workouts?.length || 0}개`);
    for (const w of (workouts || []).slice(0, 15)) {
      out.push(` · ${String(w.startDate).slice(5, 16).replace('T', ' ')} ${TYPE_KO[w.workoutType] || w.workoutType} ${Math.round((w.duration || 0) / 60)}분${w.distance ? ` ${(w.distance / 1000).toFixed(2)}km` : ''}${w.calories ? ` ${Math.round(w.calories)}kcal` : ''} ${w.sourceName || w.sourceBundleId || ''} → 💗${CARDIO.has(w.workoutType) ? heartsForWorkout(w) : 0}`);
    }
  } catch (e) { out.push(`[운동 기록] 실패: ${e.message}`); }
  return out;
}

// 러닝 보스 정산용: 보스 시간 동안 헬스 커넥트에 기록된 러닝 거리 (삼성 헬스·워치가 잰 값)
export async function hcRunBetween(startMs, endMs) {
  const H = plugin();
  if (!H || !store.s?.hc?.on) return null;
  if (!(await ensureReady())) return null;
  try {
    const { workouts } = await H.queryWorkouts({ startDate: new Date(startMs - 5 * 60000).toISOString(), endDate: new Date(endMs + 5 * 60000).toISOString(), includeHeartRate: false, includeRoute: false, includeSteps: false });
    const runs = (workouts || []).filter((w) => w.workoutType === 'RUNNING' || w.workoutType === 'RUNNING_TREADMILL');
    if (!runs.length) return { found: false, km: 0, min: 0 };
    return { found: true, km: runs.reduce((a, w) => a + (w.distance || 0), 0) / 1000, min: Math.round(runs.reduce((a, w) => a + (w.duration || 0), 0) / 60) };
  } catch (e) { dbg('hc', `러닝 확인 실패 ${e.message}`); return null; }
}

// 보스 사냥 시간 동안 워치·폰에 기록된 운동 (수영·테니스·배드민턴·러닝 등)
// 워치가 없거나 기록이 없으면 { found: false }, 헬스 커넥트를 안 쓰면 null
const SPORT_TYPES = { swim: ['SWIMMING_POOL', 'SWIMMING_OPEN_WATER'], tennis: ['TENNIS'], badminton: ['BADMINTON'], run: ['RUNNING', 'RUNNING_TREADMILL', 'HIKING', 'WALKING'], gym: ['STRENGTH_TRAINING', 'WEIGHTLIFTING', 'HIGH_INTENSITY_INTERVAL_TRAINING'] };
export async function hcSessionBetween(sport, startMs, endMs) {
  const H = plugin();
  if (!H || !store.s?.hc?.on) return null;
  if (!(await ensureReady())) return null;
  try {
    const { workouts } = await H.queryWorkouts({ startDate: new Date(startMs - 10 * 60000).toISOString(), endDate: new Date(endMs + 10 * 60000).toISOString(), includeHeartRate: false, includeRoute: false, includeSteps: false });
    const types = SPORT_TYPES[sport] || [];
    const list = (workouts || []).filter((w) => types.includes(w.workoutType));
    if (!list.length) return { found: false };
    return {
      found: true,
      type: TYPE_KO[list[0].workoutType] || list[0].workoutType,
      min: Math.round(list.reduce((a, w) => a + (w.duration || 0), 0) / 60),
      km: list.reduce((a, w) => a + (w.distance || 0), 0) / 1000,
      kcal: Math.round(list.reduce((a, w) => a + (w.calories || 0), 0)),
      source: list[0].sourceName || list[0].sourceBundleId || '',
    };
  } catch (e) { dbg('hc', `운동 확인 실패 ${e.message}`); return null; }
}
