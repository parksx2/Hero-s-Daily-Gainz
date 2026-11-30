// 저장/불러오기 + 게임 규칙(경험치, 체력, 사망, 일일 초기화)
import {
  SPORTS, REWARD, GOAL_XP, GOAL_LOCK_DAYS, HP_MAX, HP_DECAY_PER_DAY,
  REVIVE_COST, REVIVE_HP, START_GOLD, xpToNext, graceDays, tierForLevel,
  HUNT_XP_DAILY_CAP, killXp, BOSS,
} from './data.js';

const KEY = 'fitquest.save.v1';
const DAY = 86400000;
const listeners = new Set();

export const store = {
  s: null,
  load() {
    try { this.s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { this.s = null; }
    if (this.s) migrate(this.s);
    return this.s;
  },
  save() {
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
  s.daily.sets = s.daily.sets || {};
  s.workLog = s.workLog || [];
  s.setInput = s.setInput || {};
  s.daily.huntXp = s.daily.huntXp || 0;
  s.dev = { dayOffset: 0, minOffset: 0, fakeLocation: false, ...(s.dev || {}) };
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
export function dayIndex(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}

// ── 새 캐릭터 생성 ─────────────────────────────────────────────
export function createSave({ nickname, cls, gender, sports }) {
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
    version: 1, createdAt: t, nickname, cls, gender,
    lv: 1, xp: 0, tier: 0, hp: HP_MAX, gold: START_GOLD, dead: false,
    sports: sp,
    daily: { date: today, done: {}, huntXp: 0 },
    lastWorkoutDay: today, lastDecayCheckDay: today,
    stats: { kills: 0, workouts: 0, attends: 0, goalsCleared: 0 },
    field: { stage: 1, kills: 0, map: 0, meters: 0, mapKills: 0 },
    boss: null,
    timer: { sec: 120, on: true },
    workLog: [],
    setInput: {},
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
  s.xp += n;
  let ups = 0;
  while (s.xp >= xpToNext(s.lv)) {
    s.xp -= xpToNext(s.lv);
    s.lv += 1;
    ups += 1;
  }
  return { gained: n, levelUps: ups };
}
export function canAdvance() {
  const s = store.s;
  return tierForLevel(s.lv) > s.tier;
}
export function advance() {
  const s = store.s;
  if (!canAdvance()) return false;
  s.tier += 1;
  pushLog(`전직 완료! ${s.tier}차 전직`);
  store.save();
  return true;
}

export function pushLog(text) {
  const s = store.s;
  s.log.unshift({ t: now(), text });
  s.log = s.log.slice(0, 40);
}

// ── 체력 / 사망 ─────────────────────────────────────────────
export function totalFreq() {
  return Object.values(store.s.sports).reduce((a, x) => a + (x.freq || 0), 0);
}
export function grace() { return graceDays(totalFreq()); }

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
  if (s.daily.date !== today) s.daily = { date: today, done: {}, huntXp: 0, sets: {} };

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
    } else if (d - lastW > g) {
      s.hp = Math.max(0, s.hp - HP_DECAY_PER_DAY);
      lost += HP_DECAY_PER_DAY;
      if (s.hp <= 0) { s.dead = true; s.deadDay = d; died = true; }
    }
  }
  // 레벨이 전직 기준 아래로 내려가면 전직 단계도 내려감
  if (demoted) s.tier = Math.min(s.tier, tierForLevel(s.lv));
  s.lastDecayCheckDay = today;
  if (lost > 0) {
    msgs.push(`${t - lastW}일째 운동 기록이 없어 체력이 ${lost} 줄었어요.`);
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
  return grace() - (dayIndex(dayKey()) - dayIndex(s.lastWorkoutDay));
}

export function revive() {
  const s = store.s;
  if (!s.dead || s.gold < REVIVE_COST) return false;
  s.gold -= REVIVE_COST;
  s.dead = false;
  s.deadDay = null;
  s.hp = REVIVE_HP;
  pushLog('부활!');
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
export function completeWorkout(sportId) {
  const s = store.s;
  const key = `${sportId}.workout`;
  if (isDone(key)) return null;
  s.daily.done[key] = true;
  s.gold += REWARD.workout.gold;
  healHp(REWARD.workout.hp);
  markWorkout();
  s.stats.workouts += 1;
  const r = addXp(REWARD.workout.xp);
  pushLog(`${SPORTS[sportId].name} 운동 완료 +${r.gained}XP`);
  store.save();
  return { ...r, gold: REWARD.workout.gold };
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

// ── 필드 처치 보상 (사냥 XP는 하루 한도까지만) ─────────────────
export function huntXpLeft() {
  return Math.max(0, HUNT_XP_DAILY_CAP - (store.s.daily.huntXp || 0));
}
export function onKill(elite) {
  const s = store.s;
  if (s.dead) return null;
  s.gold += REWARD.killGold * (elite ? 3 : 1);
  s.stats.kills += 1;
  s.field.kills += 1;
  const want = killXp(s.lv, elite);
  const give = Math.min(want, huntXpLeft());
  s.daily.huntXp = (s.daily.huntXp || 0) + give;
  const r = addXp(give);
  return { ...r, gold: REWARD.killGold * (elite ? 3 : 1), capped: give < want };
}

// ── 보스 도전 (운동 시간) ─────────────────────────────────────
// 위치 업데이트가 들어올 때마다 직전 상태(안/밖)로 그 사이 시간을 계산
export function bossStart(sportId, durationMin, pos) {
  const s = store.s;
  const t = now();
  s.boss = {
    sport: sportId, place: { ...s.sports[sportId].place }, durationMin,
    startAt: t, lastT: t, lastInside: true, insideMs: 0,
    outsideSince: null, alerts: 0, lastAlertAt: 0, track: [{ t, ok: true, d: pos?.dist ?? 0, acc: pos?.acc ?? 0 }],
  };
  pushLog(`${SPORTS[sportId].name} 보스 도전 시작 (${durationMin}분)`);
  store.save();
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
  const live = b.lastInside ? Math.max(0, now() - b.lastT) : 0;
  return Math.min(b.insideMs + live, b.durationMin * 60000);
}
export function bossPreview() {
  const b = store.s.boss;
  const min = Math.floor(bossCreditedMs() / 60000);
  const counted = min >= BOSS.minMinutes ? min : 0;
  const cleared = counted >= Math.ceil(b.durationMin * 0.9);
  const xp = Math.round(counted * BOSS.xpPerMin * (cleared ? 1 + BOSS.clearBonus : 1));
  return { min, counted, cleared, xp, gold: counted * BOSS.goldPerMin };
}
export function bossFinish() {
  const s = store.s;
  const b = s.boss;
  if (!b) return null;
  bossUpdate(b.lastInside); // 마지막 구간 반영
  const p = bossPreview();
  s.boss = null;
  if (p.counted > 0) {
    s.gold += p.gold;
    if (!s.dead) s.hp = Math.min(HP_MAX, s.hp + BOSS.hp);
    s.lastWorkoutDay = dayKey();
    s.daily.done[`${b.sport}.boss`] = true;
    s.stats.bossClears = (s.stats.bossClears || 0) + (p.cleared ? 1 : 0);
    s.stats.bossMinutes = (s.stats.bossMinutes || 0) + p.counted;
  }
  const r = addXp(p.xp);
  pushLog(`보스 사냥 종료: ${p.min}분 인정 +${r.gained}XP${p.cleared ? ' (보스 처치!)' : ''}`);
  store.save();
  return { ...p, ...r };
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
