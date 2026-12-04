import { grantGems } from './wallet.js';
// 저장/불러오기 + 게임 규칙(경험치, 체력, 사망, 일일 초기화)
import {
  SPORTS, REWARD, GOAL_XP, GOAL_LOCK_DAYS, HP_MAX, HP_DECAY_PER_DAY,
  REVIVE_COST, REVIVE_HP, START_GOLD, xpToNext, graceDays, tierForLevel, jobCost,
  bindCustomEx, HUNT_MISSION, BOSS, bossGold, bodyEval, DIET, SHOP_UNLOCK, bossFor, MAX_LV, rebirthGold, rebirthGems, shopItem, CLASSES,
} from './data.js';

export const SAVE_KEY = 'fitquest.save.v1';
bindCustomEx(() => store.s?.customEx || {});
const KEY = SAVE_KEY;
const DAY = 86400000;
const listeners = new Set();

export const store = {
  s: null,
  load() {
    try { this.s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { this.s = null; }
    if (this.s) migrate(this.s);
    return this.s;
  },
  frozen: false, // 클라우드 기록으로 바꾸는 중엔 저장 금지 (다시 시작 직전 덮어쓰기 방지)
  save() {
    if (this.frozen) return;
    try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* 저장 실패 무시 */ }
    listeners.forEach((fn) => fn(this.s));
  },
  reset() {
    try { localStorage.removeItem(KEY); } catch {}
    this.s = null;
  },
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

// 이전 버전 저장 데이터 보정
function migrate(s) {
  s.field = { stage: 1, kills: 0, map: 0, meters: 0, mapKills: 0, ...(s.field || {}) };
  if (s.boss === undefined) s.boss = null;
  s.timer = { sec: 120, on: true, ...(s.timer || {}) };
  s.current = s.current || null;
  s.customEx = s.customEx || {};
  // 예전 직접 추가 운동(종목 이름 키) → '종목@기타'
  for (const k of Object.keys(s.customEx)) if (!k.includes('@')) { const to = `${k}@기타`; s.customEx[to] = [...new Set([...(s.customEx[to] || []), ...s.customEx[k]])]; delete s.customEx[k]; }
  s.daily.sets = s.daily.sets || {};
  s.workLog = s.workLog || [];
  s.body = s.body || null;
  s.bodyLog = s.bodyLog || [];
  s.bodyGoals = s.bodyGoals || {};
  s.diet = s.diet || { on: false, meals: { b: '', l: '', d: '' }, log: {}, until: null };
  s.diet.log = s.diet.log || {};
  s.setInput = s.setInput || {};
  s.routines = s.routines || {};   // 헬스 부위별 마지막 루틴 { 가슴: [{ name, w, r, s, sets }] }
  s.daily.huntKills = s.daily.huntKills || 0;
  s.dev = { dayOffset: 0, minOffset: 0, fakeLocation: false, ...(s.dev || {}) };
  s.inv = { owned: [], potions: {}, ...(s.inv || {}) };
  s.inv.equip = { weapon: null, aura: null, trail: null, pet: null, ...(s.inv.equip || {}) };
  s.rebirths = s.rebirths || 0;
  if (s.lv > MAX_LV) { s.lv = MAX_LV; s.xp = 0; }
  if (s.dev.fakeLocation === true) s.dev.fakeLocation = 'inside';
  // 종목에 새 측정 항목이 생겼거나 빠진 경우 보정
  for (const [id, sp] of Object.entries(s.sports || {})) {
    if (!SPORTS[id]) { delete s.sports[id]; continue; }
    sp.metrics = sp.metrics || {};
    for (const m of SPORTS[id].metrics) {
      if (!sp.metrics[m.id]) sp.metrics[m.id] = { cur: m.def, goal: m.def + m.step * 4, goalSetAt: Date.now(), clearedAt: null };
    }
  }
}

// ── 시간 (테스트용 날짜 이동 지원) ──────────────────────────────
export function now() {
  return Date.now() + ((store.s?.dev?.dayOffset || 0) * DAY) + ((store.s?.dev?.minOffset || 0) * 60000);
}
export function dayKey(ts = now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function keyOf(idx) {
  const d = new Date(idx * DAY);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
export function dayIndex(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}

// ── 새 캐릭터 생성 ─────────────────────────────────────────────
export function createSave({ nickname, cls, gender, sports, body, bodyGoals, diet, restDays = [] }) {
  const today = dayKey(Date.now());
  const t = Date.now();
  const sp = {};
  for (const [id, cfg] of Object.entries(sports)) {
    const metrics = {};
    for (const [mid, m] of Object.entries(cfg.metrics)) {
      metrics[mid] = { cur: m.cur, goal: m.goal, goalSetAt: t, clearedAt: null };
    }
    sp[id] = { freq: cfg.freq, metrics, place: cfg.place || null };
  }
  store.s = {
    version: 1, createdAt: t, nickname, cls, gender, restDays: [...restDays],
    lv: 1, xp: 0, tier: 0, hp: HP_MAX, gold: START_GOLD, dead: false,
    sports: sp,
    daily: { date: today, done: {}, huntKills: 0 },
    lastWorkoutDay: today, lastDecayCheckDay: today,
    stats: { kills: 0, workouts: 0, attends: 0, goalsCleared: 0 },
    field: { stage: 1, kills: 0, map: 0, meters: 0, mapKills: 0 },
    boss: null,
    timer: { sec: 120, on: true },
    workLog: [],
    setInput: {},
    body: body || null,
    bodyLog: body ? [{ t, day: today, ...body }] : [],
    bodyGoals: bodyGoals || {},
    diet: diet || { on: false, meals: { b: '', l: '', d: '' }, log: {}, until: null },
    log: [],
    dev: { dayOffset: 0, minOffset: 0, fakeLocation: false },
  };
  store.save();
}

// ── 경험치 / 레벨 ─────────────────────────────────────────────
// 반환: { gained, levelUps, canAdvance }
export function addXp(n) {
  const s = store.s;
  if (s.dead || n <= 0) return { gained: 0, levelUps: 0 };
  if (s.lv >= MAX_LV) { s.xp = 0; return { gained: 0, levelUps: 0, maxed: true }; }
  s.xp += n;
  let ups = 0;
  while (s.lv < MAX_LV && s.xp >= xpToNext(s.lv)) {
    s.xp -= xpToNext(s.lv);
    s.lv += 1;
    ups += 1;
  }
  if (s.lv >= MAX_LV) s.xp = 0;
  return { gained: n, levelUps: ups };
}
export function canAdvance() {
  const s = store.s;
  return tierForLevel(s.lv) > s.tier;
}
export function advanceCost() { const s = store.s; return jobCost(s.cls, s.tier + 1); }
// gemsPaid: 💎는 서버에서 먼저 빠진 상태 (wallet.spendGems)
export function advance({ gemsPaid = false } = {}) {
  const s = store.s;
  if (!canAdvance()) return false;
  const c = jobCost(s.cls, s.tier + 1);
  if (c && ((s.gold || 0) < c.gold || (s.hearts || 0) < c.hearts || (!gemsPaid && (s.gems || 0) < c.gems))) return false;
  if (c) { s.gold -= c.gold; s.hearts -= c.hearts; if (!gemsPaid) s.gems = (s.gems || 0) - c.gems; }
  s.tier += 1;
  pushLog(`전직 완료! ${s.tier}차 전직`);
  store.save();
  return true;
}

// 숨은 업적 플래그 (progress.js 와 같은 자리)
function flagAch(k) { const s = store.s; s.ach ||= { got: {}, flags: {} }; s.ach.flags ||= {}; if (!s.ach.flags[k]) s.ach.flags[k] = dayKey(); }
const bump = (k, n = 1) => { const s = store.s; s.stats[k] = (s.stats[k] || 0) + n; return s.stats[k]; };

export function pushLog(text) {
  const s = store.s;
  s.log.unshift({ t: now(), text });
  s.log = s.log.slice(0, 40);
}

// ── 체력 / 사망 ─────────────────────────────────────────────
export function totalFreq() {
  return Object.values(store.s.sports).reduce((a, x) => a + (x.freq || 0), 0);
}
// 가장 자주 하는 종목의 주간 횟수 (여러 종목은 같은 날 해도 되니까, 운동하는 날은 최소 이만큼만 있으면 됨)
export function maxFreq() { return Math.max(0, ...Object.values(store.s.sports).map((x) => x.freq || 0)); }
// 휴식일: 아무 운동도 안 하는 요일(0=일~6=토). 종목별 '주 N회'는 요일이 정해져 있지 않아서 휴식일과 안 꼬임
// 최대 (7 - 가장 많은 종목의 주간 횟수)일, 최대 6일
export function maxRestDays() { return Math.max(0, Math.min(6, 7 - maxFreq())); }
export function restDays() { return (store.s.restDays || []).slice(0, maxRestDays()); }
export function isRestDay(idx) { return restDays().includes(new Date(idx * DAY).getUTCDay()); }
// 유예일은 '휴식일을 뺀 날' 기준. 휴식일 없으면 예전과 같음 (7일 / 주간 횟수 + 1)
export function grace() {
  const work = 7 - restDays().length;
  const f = Math.max(1, Math.min(work, maxFreq())); // 여러 종목은 같은 날 해도 되니 '가장 자주 하는 종목' 기준
  return Math.ceil(work / f) + 1;
}
// last 다음 날부터 d까지, 휴식일을 뺀 날 수
export function workGap(last, d) { let n = 0; for (let i = last + 1; i <= d; i++) if (!isRestDay(i)) n++; return n; }

function healHp(n) {
  const s = store.s;
  if (s.dead) return;
  s.hp = Math.min(HP_MAX, s.hp + n);
}

// 앱을 열 때/주기적으로 호출: 날짜 변경 처리 + 운동 공백에 따른 체력 감소
// 반환: 알림 메시지 배열
export function dailyTick() {
  const s = store.s;
  const msgs = [];
  const today = dayKey();
  if (s.daily.date !== today) s.daily = { date: today, done: {}, huntKills: 0, sets: {} };

  const t = dayIndex(today);
  const lastW = dayIndex(s.lastWorkoutDay);
  const lastC = dayIndex(s.lastDecayCheckDay);
  const g = grace();
  let lost = 0, died = false, demoted = 0;
  const lvBefore = s.lv, tierBefore = s.tier;
  for (let d = lastC + 1; d <= t; d++) {
    if (s.dead) {
      // 쓰러진 채로 하루가 지날 때마다 레벨 -1 (유예 없음)
      if (s.deadDay == null || d > s.deadDay) {
        if (s.lv > 1) { s.lv -= 1; demoted += 1; }
        s.xp = 0;
      }
    } else if (!isRestDay(d) && workGap(lastW, d) > g) {
      s.hp = Math.max(0, s.hp - HP_DECAY_PER_DAY);
      lost += HP_DECAY_PER_DAY;
      if (s.hp <= 0) { s.dead = true; s.deadDay = d; died = true; }
    }
  }
  // 식단: 답하지 않고 지나간 날은 '못 지킴'으로 처리
  if (s.diet?.on) {
    for (let d = lastC; d < t; d++) {
      const k = keyOf(d);
      if (!s.diet.log[k] && (!s.diet.until || k <= s.diet.until) && k >= dayKey(s.diet.since || s.createdAt)) {
        s.diet.log[k] = 'missed';
        msgs.push(`${k.slice(5).replace('-', '/')} 식단 검사를 안 받아서 '못 지킴'으로 처리됐어요.`);
      }
    }
  }
  // 레벨이 전직 기준 아래로 내려가면 전직 단계도 내려감
  if (demoted) { s.tier = Math.min(s.tier, tierForLevel(s.lv)); flagAch('fallen'); }
  s.lastDecayCheckDay = today;
  if (lost > 0) {
    msgs.push(`${t - lastW}일째 운동 기록이 없어 체력이 ${lost} 줄었어요.${restDays().length ? ' (휴식일은 빼고 셌어요)' : ''}`);
    pushLog(`운동 공백으로 체력 -${lost}`);
  }
  if (died) {
    msgs.push('캐릭터가 쓰러졌어요… 골드로 부활시키지 않으면 하루마다 레벨이 1씩 떨어져요!');
    pushLog('캐릭터 사망');
  }
  if (demoted) {
    msgs.push(`쓰러진 채로 ${demoted}일이 지나 레벨이 떨어졌어요. (Lv.${lvBefore} → Lv.${s.lv})`);
    pushLog(`레벨 강등 Lv.${lvBefore} → Lv.${s.lv}`);
    if (s.tier < tierBefore) {
      msgs.push('전직 기준 레벨 아래로 내려가 전직 단계도 내려갔어요. 다시 레벨을 올리면 전직할 수 있어요.');
      pushLog('전직 단계 하락');
    }
  }
  store.save();
  return msgs;
}

export function deadDays() { // 쓰러진 뒤 다음 강등까지 안내용
  const s = store.s;
  return s.dead && s.deadDay != null ? dayIndex(dayKey()) - s.deadDay : 0;
}
export { dayIndex as _dayIndex };

export function daysUntilDecay() {
  const s = store.s;
  return grace() - workGap(dayIndex(s.lastWorkoutDay), dayIndex(dayKey()));
}

export function revive(byAd = false) { // byAd: 골드가 모자랄 때 광고 보고 부활
  const s = store.s;
  if (!s.dead || (!byAd && s.gold < REVIVE_COST)) return false;
  if (!byAd) s.gold -= REVIVE_COST;
  s.dead = false;
  s.deadDay = null;
  s.hp = REVIVE_HP;
  if (bump('revives') >= 5) flagAch('phoenix');
  pushLog(byAd ? '부활! (광고)' : '부활!');
  store.save();
  return true;
}

// ── 미션 ────────────────────────────────────────────────────
export function isDone(key) { return !!store.s.daily.done[key]; }

function markWorkout() {
  const s = store.s;
  s.lastWorkoutDay = dayKey();
}

// 출석 (GPS 확인 후 호출)
export function completeAttend(sportId) {
  const s = store.s;
  const key = `${sportId}.attend`;
  if (isDone(key)) return null;
  s.daily.done[key] = true;
  s.gold += REWARD.attend.gold;
  healHp(REWARD.attend.hp);
  markWorkout();
  s.stats.attends += 1;
  const r = addXp(REWARD.attend.xp);
  pushLog(`${SPORTS[sportId].name} 출석 +${r.gained}XP`);
  store.save();
  return { ...r, gold: REWARD.attend.gold };
}

// 평소 운동량 수행 (양심 버튼)
// factor: 증명된 기록이면 1, 타이머 기록만이면 0.2 (TIMER_FACTOR)
export function completeWorkout(sportId, factor = 1) {
  const s = store.s;
  const key = `${sportId}.workout`;
  if (isDone(key)) return null;
  s.daily.done[key] = true;
  const gold = Math.round(REWARD.workout.gold * factor);
  s.gold += gold;
  healHp(Math.round(REWARD.workout.hp * factor));
  markWorkout();
  s.stats.workouts += 1;
  const r = addXp(Math.round(REWARD.workout.xp * factor));
  pushLog(`${SPORTS[sportId].name} 운동 완료 +${r.gained}XP${factor < 1 ? ` (타이머 ${Math.round(factor * 100)}%)` : ''}`);
  store.save();
  return { ...r, gold };
}
// 새 목표(goals.js) 달성 보상
export function grantGoalReward(label, factor = 1) {
  const s = store.s;
  const gold = Math.round(REWARD.goalGold * factor);
  s.gold += gold;
  healHp(Math.round(REWARD.goalHp * factor));
  markWorkout();
  s.stats.goalsCleared += 1;
  const r = addXp(Math.round(GOAL_XP * factor));
  pushLog(`목표 달성! ${label} +${r.gained}XP${factor < 1 ? ` (타이머 ${Math.round(factor * 100)}%)` : ''}`);
  store.save();
  return { ...r, gold };
}

// ── 목표 ────────────────────────────────────────────────────
export function goalLockLeftMs(m) {
  return Math.max(0, m.goalSetAt + GOAL_LOCK_DAYS * DAY - now());
}
export function goalLocked(m) { return goalLockLeftMs(m) > 0; }

export function clearGoal(sportId, metricId) {
  const s = store.s;
  const m = s.sports[sportId].metrics[metricId];
  if (goalLocked(m) || m.clearedAt) return null;
  m.clearedAt = now();
  m.cur = m.goal;
  s.gold += REWARD.goalGold;
  healHp(REWARD.goalHp);
  markWorkout();
  s.stats.goalsCleared += 1;
  const r = addXp(GOAL_XP);
  const meta = SPORTS[sportId].metrics.find((x) => x.id === metricId);
  pushLog(`목표 달성! ${meta.name} ${m.goal}${meta.unit} +${r.gained}XP`);
  store.save();
  return { ...r, gold: REWARD.goalGold };
}

// 새 목표 설정 (달성 후 또는 잠금이 풀린 뒤에만)
export function setNewGoal(sportId, metricId, goal) {
  const m = store.s.sports[sportId].metrics[metricId];
  if (goalLocked(m) && !m.clearedAt) return false;
  m.goal = goal;
  m.goalSetAt = now();
  m.clearedAt = null;
  store.save();
  return true;
}

// ── 필드 처치 보상: 골드만. 경험치는 사냥 임무(하루 N마리) 보상으로 ─────────
export const huntKills = () => store.s.daily.huntKills || 0;
export const huntReady = () => huntKills() >= HUNT_MISSION.kills && !isDone('hunt');
export function claimHunt() {
  const s = store.s;
  if (s.dead || !huntReady()) return null;
  s.daily.done.hunt = true;
  const r = addXp(HUNT_MISSION.xp);
  pushLog(`사냥 임무 완료 +${r.gained}XP`);
  store.save();
  return r;
}
export function onKill(elite) {
  const s = store.s;
  if (s.dead) return null;
  const gold = elite ? REWARD.eliteGold : (Math.random() < REWARD.mobGoldChance ? 1 : 0);
  s.gold += gold;
  s.stats.kills += 1;
  s.field.kills += 1;
  const before = s.daily.huntKills || 0;
  s.daily.huntKills = before + 1;
  return { gained: 0, levelUps: 0, gold, huntDone: before + 1 === HUNT_MISSION.kills && !isDone('hunt') };
}

// ── 보스 도전 (운동 시간) ─────────────────────────────────────
// 위치 업데이트가 들어올 때마다 직전 상태(안/밖)로 그 사이 시간을 계산
export function bossStart(sportId, durationMin, pos) {
  const s = store.s;
  const t = now();
  s.boss = {
    sport: sportId, place: { ...s.sports[sportId].place }, durationMin, bossId: bossFor(sportId, { type: 'time', min: durationMin }).id,
    startAt: t, lastT: t, lastInside: true, insideMs: 0,
    outsideSince: null, alerts: 0, lastAlertAt: 0, track: [{ t, ok: true, d: pos?.dist ?? 0, acc: pos?.acc ?? 0 }],
  };
  pushLog(`${SPORTS[sportId].name} 보스 도전 시작 (${durationMin}분)`);
  store.save();
}
// 러닝 등 이동형 보스: goal = { type: 'time', min } | { type: 'dist', km }
export function bossStartMove(sportId, goal) {
  const s = store.s;
  const t = now();
  s.boss = {
    sport: sportId, mode: 'move', goal, place: null, bossId: bossFor(sportId, goal).id,
    durationMin: goal.type === 'time' ? goal.min : 0,
    startAt: t, lastT: t, lastInside: true, insideMs: 0, distM: 0, lastPos: null, lastMoveAt: t, doneNotified: false,
    outsideSince: null, alerts: 0, lastAlertAt: 0, track: [],
  };
  pushLog(`${SPORTS[sportId].name} 보스 도전 시작 (${goal.type === 'time' ? `${goal.min}분` : `${goal.km}km`})`);
  store.save();
}
// 위치가 들어올 때마다: 거리 누적 + 움직인 시간 인정 (오래 멈추면 그 시간은 제외)
export function bossMove(pos) {
  const b = store.s.boss;
  if (!b || b.mode !== 'move') return null;
  const t = now();
  const dt = Math.max(0, t - b.lastT);
  // 거리: 마지막으로 '인정한 지점(기준점)'에서 GPS 오차보다 멀어졌을 때만 그만큼 더함.
  // (예전엔 매 위치마다 기준점을 옮겨서, 5m씩 들어오는 위치가 전부 '흔들림'으로 버려져 0km였음)
  let seg = 0, kmh = 0, moving = false;
  const good = pos.acc <= BOSS.maxAccM;
  if (!b.lastPos) { if (good) { b.lastPos = { lat: pos.lat, lng: pos.lng }; b.lastPosT = t; } }
  else if (good) {
    const d = haversine(b.lastPos, pos);
    const since = Math.max(1, t - (b.lastPosT || b.lastT));
    kmh = (d / 1000) / (since / 3600000);
    const jitter = Math.max(10, Math.min(25, pos.acc)); // 오차 범위 (10~25m)
    if (kmh > BOSS.maxKmh) { b.lastPos = { lat: pos.lat, lng: pos.lng }; b.lastPosT = t; } // 차량 등: 거리 없이 기준점만 옮김
    else if (d >= jitter) {
      seg = d; b.lastPos = { lat: pos.lat, lng: pos.lng }; b.lastPosT = t;
      moving = kmh >= BOSS.stopKmh;
    }
  }
  if (moving) b.lastMoveAt = t;
  // 마지막으로 움직인 뒤 일정 시간까지는 쉬는 시간도 인정
  const credit = t - b.lastMoveAt <= BOSS.pauseGraceSec * 1000 ? dt : Math.max(0, dt - (t - b.lastMoveAt - BOSS.pauseGraceSec * 1000));
  b.insideMs += Math.min(credit, dt);
  b.distM += seg;
  b.lastInside = t - b.lastMoveAt <= BOSS.pauseGraceSec * 1000;
  b.lastT = t;
  b.track.unshift({ t, ok: moving, d: Math.round(seg), acc: Math.round(pos.acc), kmh: Math.round(kmh * 10) / 10 });
  b.track = b.track.slice(0, 30);
  if (b.goal.type === 'time') b.insideMs = Math.min(b.insideMs, b.goal.min * 60000);
  store.save();
  return { moving, seg, kmh };
}
function haversine(a, b) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
// 보스 진행도 0~1 (보스 HP가 이만큼 깎임)
export function bossProgress() {
  const b = store.s.boss;
  if (!b) return 0;
  if (b.mode === 'move' && b.goal.type === 'dist') return Math.min(1, b.distM / (b.goal.km * 1000));
  const total = (b.mode === 'move' ? b.goal.min : b.durationMin) * 60000;
  return Math.min(1, bossCreditedMs() / total);
}

// 반환: { inside, justLeft, outsideMs }
export function bossUpdate(inside, info = {}) {
  const b = store.s.boss;
  if (!b) return null;
  const t = now();
  const dt = Math.max(0, t - b.lastT);
  if (b.lastInside) b.insideMs += dt;
  const justLeft = b.lastInside && !inside;
  if (!inside && !b.outsideSince) b.outsideSince = t;
  if (inside) { b.outsideSince = null; b.alerts = 0; }
  b.lastInside = inside; b.lastT = t;
  b.track.unshift({ t, ok: inside, d: info.dist, acc: info.acc });
  b.track = b.track.slice(0, 30);
  b.insideMs = Math.min(b.insideMs, b.durationMin * 60000);
  store.save();
  return { inside, justLeft, outsideMs: b.outsideSince ? t - b.outsideSince : 0 };
}
// 화면 표시용 (아직 확정 안 된 현재 구간 포함)
export function bossCreditedMs() {
  const b = store.s.boss;
  if (!b) return 0;
  if (b.mode === 'move') {
    // 마지막 위치 이후 시간도 (최근에 움직였다면) 화면에 바로 반영
    const t = now();
    const live = t - b.lastMoveAt <= BOSS.pauseGraceSec * 1000 ? Math.max(0, t - b.lastT) : 0;
    const ms = b.insideMs + live;
    return b.goal.type === 'time' ? Math.min(ms, b.goal.min * 60000) : ms;
  }
  const live = b.lastInside ? Math.max(0, now() - b.lastT) : 0;
  return Math.min(b.insideMs + live, b.durationMin * 60000);
}
export function bossPreview() {
  const b = store.s.boss;
  const min = Math.floor(bossCreditedMs() / 60000);
  const counted = min >= BOSS.minMinutes ? min : 0;
  const cleared = b.mode === 'move' ? counted > 0 && bossProgress() >= 0.9 : counted >= Math.ceil(b.durationMin * 0.9);
  const xp = Math.round(counted * BOSS.xpPerMin * (cleared ? 1 + BOSS.clearBonus : 1));
  return { min, counted, cleared, xp, gold: bossGold(counted), km: b.mode === 'move' ? Math.round(b.distM / 100) / 10 : null };
}
export function bossFinish() {
  const s = store.s;
  const b = s.boss;
  if (!b) return null;
  if (b.mode !== 'move') bossUpdate(b.lastInside); // 마지막 구간 반영
  else { b.insideMs = bossCreditedMs(); b.lastT = now(); }
  const p = bossPreview();
  s.boss = null;
  if (p.counted > 0) {
    s.gold += p.gold;
    if (!s.dead) s.hp = Math.min(HP_MAX, s.hp + BOSS.hp);
    s.lastWorkoutDay = dayKey();
    s.daily.done[b.doneKey || `${b.sport}.boss`] = true;
    s.stats.bossClears = (s.stats.bossClears || 0) + (p.cleared ? 1 : 0);
    s.stats.bossMinutes = (s.stats.bossMinutes || 0) + p.counted;
  }
  const r = addXp(p.xp);
  pushLog(`보스 사냥 종료: ${p.min}분 인정${p.km != null ? ` · ${p.km}km` : ''} +${r.gained}XP${p.cleared ? ' (보스 처치!)' : ''}`);
  store.save();
  return { ...p, ...r };
}
// 헬스 유산소 보스: 위치 없이 시간만 잼 (러닝 보스와 같은 시간 기준, 거리는 안 셈)
export function bossStartCardio(ex, min) {
  const s = store.s;
  const t = now();
  s.boss = {
    sport: 'gym', mode: 'cardio', ex, doneKey: 'gym.cardio', place: null, durationMin: min,
    bossId: bossFor('run', { type: 'time', min }).id,
    startAt: t, lastT: t, lastInside: true, insideMs: 0, outsideSince: null, alerts: 0, lastAlertAt: 0, track: [],
  };
  pushLog(`헬스 유산소 보스 도전 시작 (${ex} ${min}분)`);
  store.save();
}
export function bossCancel() { store.s.boss = null; store.save(); }

// ── 운동 기록 (세트 단위) ────────────────────────────────────
export const exKey = (sport, ex) => `${sport}:${ex}`;
export function logSet(sport, ex, values) {
  const s = store.s;
  const t = now();
  const e = { t, day: dayKey(t), sport, ex, v: { ...values } };
  s.workLog.unshift(e);
  if (s.workLog.length > 3000) s.workLog.length = 3000;
  s.setInput[exKey(sport, ex)] = { ...values };
  store.save();
  return e;
}
export function deleteSet(t) {
  const s = store.s;
  s.workLog = s.workLog.filter((e) => e.t !== t);
  store.save();
}
export function setsToday(sport, ex) {
  const d = dayKey();
  return store.s.workLog.filter((e) => e.day === d && e.sport === sport && e.ex === ex);
}
// 오늘을 제외한 가장 최근 날의 기록 (불러오기용)
export function lastSession(sport, ex) {
  const d = dayKey();
  const prev = store.s.workLog.find((e) => e.sport === sport && e.ex === ex && e.day !== d);
  if (!prev) return null;
  const sets = store.s.workLog.filter((e) => e.sport === sport && e.ex === ex && e.day === prev.day).reverse();
  return { day: prev.day, sets };
}

// ── 몸 / 식단 / 상태이상 ─────────────────────────────────────
export function logBody(vals) {
  const s = store.s;
  s.body = { ...(s.body || {}), ...vals };
  if (vals.fatKg != null && vals.fatPct == null) delete s.body.fatPct;
  if (vals.fatPct != null && vals.fatKg == null) delete s.body.fatKg;
  s.bodyLog.unshift({ t: now(), day: dayKey(), ...vals });
  pushLog(`몸 기록: ${vals.weight}kg`);
  store.save();
}
export function currentBodyValue(kind) {
  const b = store.s.body; const e = bodyEval(b);
  if (!b) return null;
  if (kind === 'weight') return b.weight;
  if (kind === 'muscle') return b.muscle ?? null;
  if (kind === 'fat') return b.fatKg != null && store.s.bodyGoals.fat?.unit === 'kg' ? b.fatKg : e?.fatPct;
  return null;
}
export function bodyGoalReached(kind) {
  const g = store.s.bodyGoals[kind]; const cur = currentBodyValue(kind);
  if (!g || cur == null) return false;
  return g.dir === 'up' ? cur >= g.target : cur <= g.target;
}
export function setBodyGoal(kind, target, dueDay, unit) {
  const s = store.s;
  const cur = currentBodyValue(kind);
  s.bodyGoals[kind] = { target, unit, dir: cur != null && target > cur ? 'up' : 'down', goalSetAt: now(), dueDay, clearedAt: null, start: cur };
  if (kind === 'weight' && s.diet?.on) s.diet.until = dueDay;
  store.save();
}
export function clearBodyGoal(kind) {
  const s = store.s; const g = s.bodyGoals[kind];
  if (!g || g.clearedAt || goalLocked(g)) return null;
  g.clearedAt = now();
  s.gold += REWARD.goalGold;
  s.stats.goalsCleared += 1;
  const r = addXp(GOAL_XP);
  pushLog(`몸 목표 달성! ${kind === 'weight' ? '체중' : kind === 'muscle' ? '골격근량' : '체지방'} ${g.target} +${r.gained}XP`);
  store.save();
  return { ...r, gold: REWARD.goalGold };
}
export function dietToday() { return store.s.diet?.log?.[dayKey()] || null; }
export function dietActive() {
  const d = store.s.diet;
  return !!(d?.on && (!d.until || dayKey() <= d.until));
}
export function answerDiet(kept) {
  const s = store.s;
  if (dietToday()) return null;
  s.diet.log[dayKey()] = kept ? 'kept' : 'missed';
  let r = { gained: 0, levelUps: 0 };
  if (kept) { s.gold += DIET.gold; r = addXp(DIET.xp); pushLog(`식단 지킴 +${r.gained}XP`); }
  else pushLog('식단 못 지킴 → 비만 상태');
  store.save();
  return r;
}
// 상태이상 목록
export function statuses() {
  const s = store.s;
  const reasons = [];
  const e = bodyEval(s.body);
  if (e?.obese) reasons.push(e.basis === '체지방률' ? `체지방률 ${e.fatPct}% (비만 기준 ${s.body.sex === 'f' ? 30 : 25}% 이상)` : `BMI ${e.bmi} (${e.bmiClass}, 25 이상 비만)`);
  if (s.diet?.on) {
    const today = dietToday();
    const yIdx = dayIndex(dayKey()) - 1; const y = s.diet.log[keyOf(yIdx)];
    if (today === 'missed') reasons.push('오늘 식단을 못 지켰어요');
    else if (!today && y === 'missed') reasons.push('어제 식단을 못 지켰어요 (오늘 지키면 풀려요)');
  }
  for (const [k, g] of Object.entries(s.bodyGoals || {})) {
    if (g && !g.clearedAt && g.dueDay && dayKey() > g.dueDay) reasons.push(`목표일(${g.dueDay.slice(5).replace('-', '/')})까지 ${k === 'weight' ? '목표 체중' : k === 'muscle' ? '목표 골격근량' : '목표 체지방'} 미달성`);
  }
  return reasons.length ? [{ id: 'obese', name: '비만', reasons }] : [];
}
export function isObese() { return statuses().some((x) => x.id === 'obese'); }

// ── 환생 ────────────────────────────────────────────────────
export function canRebirth() { const s = store.s; return s.lv >= MAX_LV && s.tier >= 3 && !s.dead; }
export function rebirth(cls) {
  const s = store.s;
  if (!canRebirth() || !CLASSES[cls]) return null;
  const gold = rebirthGold(s.rebirths);
  const gems = rebirthGems(s.rebirths);
  const from = CLASSES[s.cls].titles[3];
  s.rebirths += 1;
  s.gold += gold; grantGems('rebirth', `rb${s.rebirths}`, gems); // 💎는 서버 지갑으로
  s.cls = cls; s.lv = 1; s.xp = 0; s.tier = 0; s.hp = HP_MAX;
  pushLog(`${from} → 환생 ${s.rebirths}회차 ${CLASSES[cls].name} (+${gold}G · 💎${gems})`);
  store.save();
  return { gold, gems, n: s.rebirths };
}

// ── 상점 · 인벤토리 ──────────────────────────────────────────
export const owns = (id) => store.s.inv.owned.includes(id);
export function buyItem(id, opt = {}) {
  const s = store.s; const it = shopItem(id);
  if (!it) return { ok: false, msg: '없는 물건이에요' };
  if (it.kind !== 'potion' && owns(id)) return { ok: false, msg: '이미 가지고 있어요' };
  if (it.drop) return { ok: false, msg: '보스 상자에서만 나와요' };
  const lock = SHOP_UNLOCK[id];
  if (lock && s.lv < lock && !s.rebirths) return { ok: false, msg: `Lv.${lock}에 열려요` };
  if (it.gems) {
    if (!opt.gemsPaid) { // 💎는 서버에서 먼저 빠져야 함 (game.js에서 spendGems 후 gemsPaid로 다시 부름)
      if ((s.gems || 0) < it.gems) return { ok: false, msg: `💎가 ${it.gems - (s.gems || 0)}개 부족해요 (챌린지 성공·상자로 모아요)` };
      s.gems -= it.gems;
    }
  } else if (it.hearts) {
    if ((s.hearts || 0) < it.hearts) return { ok: false, msg: `💗가 ${it.hearts - (s.hearts || 0)}개 부족해요 (헬스 커넥트 유산소로 모아요)` };
    s.hearts -= it.hearts;
  } else {
    if (s.gold < it.price) return { ok: false, msg: `골드가 ${it.price - s.gold}G 부족해요` };
    s.gold -= it.price;
  }
  bump('bought');
  if (it.kind === 'potion') s.inv.potions[id] = (s.inv.potions[id] || 0) + 1;
  else { s.inv.owned.push(id); s.inv.equip[it.kind] = id; }
  pushLog(`상점: ${it.name} 구매 (-${it.gems ? `💎${it.gems}` : it.hearts ? `💗${it.hearts}` : `${it.price}G`})`);
  store.save();
  return { ok: true, it };
}
export function equipItem(kind, id) {
  const s = store.s;
  if (id && !owns(id)) return false;
  s.inv.equip[kind] = id || null;
  store.save();
  return true;
}
export function usePotion(id) {
  const s = store.s; const it = shopItem(id);
  if (!it || !(s.inv.potions[id] > 0)) return { ok: false, msg: '물약이 없어요' };
  if (s.dead) return { ok: false, msg: '쓰러진 상태에선 물약을 못 써요. 먼저 부활하세요' };
  if (s.hp >= HP_MAX) return { ok: false, msg: '체력이 이미 가득해요' };
  s.inv.potions[id] -= 1;
  if (bump('potions') >= 10) flagAch('potion10');
  const before = s.hp; s.hp = Math.min(HP_MAX, s.hp + it.hp);
  pushLog(`${it.name} 사용 (체력 ${before}→${s.hp})`);
  store.save();
  return { ok: true, healed: s.hp - before };
}
// 지금 보여줄 꾸미기 (직업에 안 맞는 무기 외형은 기본 무기로)
export function cosmetics() {
  const s = store.s; const e = s.inv.equip; const cls = CLASSES[s.cls];
  const w = e.weapon && shopItem(e.weapon);
  return {
    weapon: w && w.for === cls.attack ? w.weapon : cls.weapons[s.tier],
    aura: e.aura ? shopItem(e.aura)?.aura : null,
    trail: e.trail ? shopItem(e.trail)?.trail : null,
    pet: e.pet ? shopItem(e.pet) : null,
  };
}
