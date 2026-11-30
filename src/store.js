// 저장/불러오기 + 게임 규칙(경험치, 체력, 사망, 일일 초기화)
import {
  SPORTS, REWARD, GOAL_XP, GOAL_LOCK_DAYS, HP_MAX, HP_DECAY_PER_DAY,
  REVIVE_COST, REVIVE_HP, START_GOLD, xpToNext, graceDays, tierForLevel,
} from './data.js';

const KEY = 'fitquest.save.v1';
const DAY = 86400000;
const listeners = new Set();

export const store = {
  s: null,
  load() {
    try { this.s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { this.s = null; }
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

// ── 시간 (테스트용 날짜 이동 지원) ──────────────────────────────
export function now() {
  return Date.now() + ((store.s?.dev?.dayOffset || 0) * DAY);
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
    daily: { date: today, done: {} },
    lastWorkoutDay: today, lastDecayCheckDay: today,
    stats: { kills: 0, workouts: 0, attends: 0, goalsCleared: 0 },
    field: { stage: 1, kills: 0 },
    log: [],
    dev: { dayOffset: 0, fakeLocation: false, enabled: false },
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
  if (s.daily.date !== today) s.daily = { date: today, done: {} };

  const t = dayIndex(today);
  const lastW = dayIndex(s.lastWorkoutDay);
  const lastC = dayIndex(s.lastDecayCheckDay);
  const g = grace();
  let lost = 0;
  for (let d = lastC + 1; d <= t; d++) {
    if (d - lastW > g && !s.dead) {
      s.hp = Math.max(0, s.hp - HP_DECAY_PER_DAY);
      lost += HP_DECAY_PER_DAY;
      if (s.hp <= 0) { s.dead = true; break; }
    }
  }
  s.lastDecayCheckDay = today;
  if (lost > 0) {
    msgs.push(`${t - lastW}일째 운동 기록이 없어 체력이 ${lost} 줄었어요.`);
    pushLog(`운동 공백으로 체력 -${lost}`);
  }
  if (s.dead && lost > 0) {
    msgs.push('캐릭터가 쓰러졌어요… 골드로 부활시킬 수 있어요.');
    pushLog('캐릭터 사망');
  }
  store.save();
  return msgs;
}

export function daysUntilDecay() {
  const s = store.s;
  return grace() - (dayIndex(dayKey()) - dayIndex(s.lastWorkoutDay));
}

export function revive() {
  const s = store.s;
  if (!s.dead || s.gold < REVIVE_COST) return false;
  s.gold -= REVIVE_COST;
  s.dead = false;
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

// ── 필드 처치 보상 ───────────────────────────────────────────
export function onKill(isBoss) {
  const s = store.s;
  if (s.dead) return null;
  const rw = isBoss ? REWARD.bossKill : REWARD.kill;
  s.gold += rw.gold;
  s.stats.kills += 1;
  s.field.kills += 1;
  if (s.field.kills % 20 === 0) s.field.stage += 1;
  const r = addXp(rw.xp);
  // 처치는 자주 일어나므로 저장은 가볍게(묶어서) — 호출부에서 throttle
  return { ...r, gold: rw.gold };
}
