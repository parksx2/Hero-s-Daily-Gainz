// 진행 기록: 운동한 날 달력 / 주간 연속 기록·보호막 / 개인 최고 기록 / 도감 / 보스 상자 / 업적
// 게임 화면(game.js)이 각 행동 뒤에 여기 함수를 불러서 기록하고, 새로 생긴 이벤트를 받아 연출함
import { store, dayKey, now, pushLog, _dayIndex, exKey } from './store.js';
import {
  SPORTS, STREAK, streakGold, PR, BOSS_FIRST_GOLD, BOSS_DROP_CHANCE, DROP_POOL, shopItem, fieldsFor, HEART,
} from './data.js';
import { ACH } from './achievements.js';

const S = () => store.s;
// 주간 연속·주간 목표·주간 리포트·개근상은 월요일 시작 주 (달력 화면만 일요일 시작)
export const weekOf = (k) => Math.floor((_dayIndex(k) + 3) / 7);
export function weekDays(wk) { // 그 주 월~일 날짜 키
  const out = [];
  for (let i = 0; i < 7; i++) { const d = new Date((wk * 7 - 3 + i) * 86400000); out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`); }
  return out;
}

// ── 저장 데이터 준비 (예전 기록으로 달력·최고 기록 채우기) ──
export function initProgress() {
  const s = S();
  s.stats = { kills: 0, workouts: 0, attends: 0, goalsCleared: 0, ...(s.stats || {}) };
  s.ach = { got: {}, flags: {}, title: null, seen: 0, ...(s.ach || {}) };
  s.dex = { mobs: {}, bosses: {}, ...(s.dex || {}) };
  s.hearts = s.hearts || 0;
  s.hc = { on: false, lastSync: 0, seen: {}, stepsDay: {}, ...(s.hc || {}) };
  s.mapVisits = s.mapVisits || {};
  if (!s.days) {
    s.days = {}; s.bests = {}; s.exDays = {};
    const seenDay = new Set();
    for (const e of [...(s.workLog || [])].reverse()) {
      const d = (s.days[e.day] ||= { sp: {} });
      d.sp[e.sport] = 1; d.sets = (d.sets || 0) + 1;
      const k = exKey(e.sport, e.ex);
      if (!seenDay.has(`${k}|${e.day}`)) { seenDay.add(`${k}|${e.day}`); s.exDays[k] = (s.exDays[k] || 0) + 1; }
      const sc = setScore(e.sport, e.ex, e.v);
      if (sc > (s.bests[k] || 0)) s.bests[k] = sc;
      s.stats.sets = (s.stats.sets || 0) + 1;
      s.stats.volume = (s.stats.volume || 0) + (e.v.w || 0) * (e.v.r || 0);
      if (e.sport === 'run' && e.v.d) s.stats.runKm = (s.stats.runKm || 0) + e.v.d;
      if (e.sport === 'swim' && e.v.d) s.stats.swimM = (s.stats.swimM || 0) + e.v.d;
    }
    if (s.lastWorkoutDay && s.lastWorkoutDay !== dayKey(s.createdAt || now())) (s.days[s.lastWorkoutDay] ||= { sp: {} });
  }
  if (!s.streak) { const wk = weekOf(dayKey()); s.streak = { weeks: 0, best: 0, shields: 0, rewardedWeek: -1, evalWeek: wk - 1 }; }
}

// ── 운동한 날 기록 ──
export function markDay(sport, add = {}, day = dayKey()) {
  const s = S();
  const d = (s.days[day] ||= { sp: {} });
  if (sport) d.sp[sport] = 1;
  for (const [k, v] of Object.entries(add)) d[k] = (d[k] || 0) + v;
  return checkWeek();
}

// 종목별 하루 기록 (주간 리포트 종목 카드용). key: 종목 id 또는 'cardio'(헬스 유산소·실내 자전거 등)
export function markBy(day, key, add = {}, field = 'by') {
  const d = (S().days[day] ||= { sp: {} });
  const o = ((d[field] ||= {})[key] ||= {});
  for (const [k, v] of Object.entries(add)) if (v) o[k] = Math.round(((o[k] || 0) + v) * 100) / 100;
}

// ── 주간 연속 기록 ──
export function weekProgress(wk = weekOf(dayKey())) {
  const s = S();
  const ds = weekDays(wk);
  // 입문 주간: 캐릭터를 만든 주는 무슨 요일에 시작했든 '아무 운동이나 1번'이면 달성
  if (s.createdAt && wk === weekOf(dayKey(s.createdAt))) {
    const done = ds.filter((k) => Object.keys(s.days[k]?.sp || {}).length).length;
    return { wk, days: ds, intro: true, list: [{ id: 'any', name: '아무 운동', need: 1, done }], complete: done >= 1 };
  }
  // 주 중간에 추가한 종목은 그 주 목표에서 빼고 다음 주부터 셈
  const list = Object.entries(s.sports).filter(([, x]) => x.freq > 0 && !(x.sinceWeek >= wk)).map(([id, x]) => ({
    id, name: SPORTS[id].name, need: x.freq, done: ds.filter((k) => s.days[k]?.sp?.[id]).length,
  }));
  return { wk, days: ds, list, complete: list.length > 0 && list.every((x) => x.done >= x.need) };
}
// 이번 주 목표를 다 채웠는지 확인 → 보상
function checkWeek() {
  const s = S(); const st = s.streak;
  const p = weekProgress();
  if (!p.complete || st.rewardedWeek === p.wk) return null;
  st.weeks += 1; st.best = Math.max(st.best, st.weeks); st.rewardedWeek = p.wk;
  const gold = streakGold(st.weeks);
  s.gold += gold;
  let shield = false;
  if (st.weeks % STREAK.shieldEvery === 0 && st.shields < STREAK.maxShields) { st.shields += 1; shield = true; }
  pushLog(`${p.intro ? '입문 주간' : '주간 목표'} 달성! ${st.weeks}주 연속 +${gold}G${shield ? ' · 보호막 +1' : ''}`);
  let chest = null;
  if (p.intro) { // 입문 주간 보너스: 강철 상자 확정 (하루 상자 한도와 별개)
    chest = { id: `${Date.now()}i`, grade: 'verified', why: '입문 주간 달성', streak: 0, at: Date.now(), fixedTier: 1 };
    (s.chests ||= []).push(chest);
  }
  if (p.days.every((k) => Object.keys(s.days[k]?.sp || {}).length) ) setFlag('weekall');
  return { type: 'week', gold, weeks: st.weeks, shield, intro: !!p.intro, chest };
}
// 지난 주들 정산 (날짜가 바뀔 때). 못 채운 주는 보호막이 막아주거나 연속 기록이 끊김
export function evalWeeks() {
  const s = S(); const st = s.streak; const out = [];
  const cur = weekOf(dayKey());
  for (let w = st.evalWeek + 1; w < cur; w++) {
    // 개근상은 주가 끝난 뒤에도 확인
    if (weekDays(w).every((k) => Object.keys(s.days[k]?.sp || {}).length)) setFlag('weekall');
    if (st.rewardedWeek === w || st.weeks === 0) continue;
    if (st.shields > 0) { st.shields -= 1; out.push({ type: 'shield', weeks: st.weeks }); pushLog(`보호막이 지난주 실패를 막았어요 (연속 ${st.weeks}주 유지)`); }
    else { out.push({ type: 'break', weeks: st.weeks }); pushLog(`주간 연속 기록이 끊겼어요 (${st.weeks}주)`); st.weeks = 0; }
  }
  st.evalWeek = cur - 1;
  return out;
}

// ── 세트 기록 → 최고 기록 · 통계 · 숨은 업적 ──
// 점수: 무게+횟수 운동은 추정 1RM(무게×(1+횟수/30)), 나머지는 첫 칸 값(거리·횟수·시간)
export function setScore(sport, ex, v) {
  if (v.w != null && v.r != null) return v.w > 0 ? v.w * (1 + v.r / 30) : v.r;
  const f = fieldsFor(sport, ex)[0];
  return Number(v[f.k] ?? Object.values(v)[0] ?? 0) || 0;
}
export function onSetLogged(e, info = {}) {
  const s = S(); const events = [];
  const k = exKey(e.sport, e.ex);
  // 최고 기록 (처음 해보는 운동은 기록만)
  const sc = setScore(e.sport, e.ex, e.v);
  const prev = s.bests[k];
  if (prev != null && sc > prev + 1e-9) {
    s.stats.prs = (s.stats.prs || 0) + 1;
    const today = s.days[e.day] ||= { sp: {} };
    today.pr = (today.pr || 0) + 1;
    const paid = (today.prPaid || 0) < PR.dailyCap;
    if (paid) { s.gold += PR.gold; today.prPaid = (today.prPaid || 0) + 1; }
    if (today.pr >= 3) setFlag('pr3');
    pushLog(`최고 기록 경신! ${e.ex} ${Math.round(prev * 10) / 10} → ${Math.round(sc * 10) / 10}${paid ? ` +${PR.gold}G` : ''}`);
    events.push({ type: 'pr', ex: e.ex, from: prev, to: sc, gold: paid ? PR.gold : 0 });
  }
  if (prev == null || sc > prev) s.bests[k] = sc;
  // 통계
  s.stats.sets = (s.stats.sets || 0) + 1;
  const vol = (e.v.w || 0) * (e.v.r || 0);
  s.stats.volume = (s.stats.volume || 0) + vol;
  const km = e.sport === 'run' ? Number(e.v.d) || 0 : 0;
  if (km) s.stats.runKm = (s.stats.runKm || 0) + km;
  if (e.sport === 'swim' && e.v.d) s.stats.swimM = (s.stats.swimM || 0) + Number(e.v.d);
  if (!s.workLog.some((x) => x !== e && x.day === e.day && x.sport === e.sport && x.ex === e.ex)) s.exDays[k] = (s.exDays[k] || 0) + 1;
  const w = markDay(e.sport, { sets: 1, vol, km }, e.day);
  if (w) events.push(w);
  // 숨은 업적
  const d = new Date(e.t), h = d.getHours();
  if (h >= 4 && h < 6) setFlag('dawn');
  if (h < 3) setFlag('owl');
  if (d.getDay() === 5 && h >= 21) setFlag('friday');
  if (d.getMonth() === 11 && d.getDate() === 25) setFlag('xmas');
  if (d.getMonth() === 0 && d.getDate() === 1) setFlag('newyear');
  const todayAll = s.workLog.filter((x) => x.day === e.day);
  if (todayAll.length >= 50) setFlag('setmachine');
  if (todayAll.filter((x) => x.sport === e.sport && x.ex === e.ex).length >= 20) setFlag('onefocus');
  if ((s.days[e.day].km || 0) >= 42) setFlag('fullmarathon');
  if (info.workSec != null && info.workSec >= 3 && info.workSec <= 5) setFlag('lightning');
  return events;
}
// 휴식을 다 안 채우고 다음 세트를 시작한 횟수 (휴식 1분 이상일 때만)
export function onNextSetStart({ restSec, skippedEarly }) {
  const s = S();
  if (restSec >= 60 && skippedEarly) { s.ach.impatient = (s.ach.impatient || 0) + 1; if (s.ach.impatient >= 3) setFlag('impatient'); }
  else s.ach.impatient = 0;
}

// ── 사냥 · 도감 ──
export function onMobKill(name, elite) {
  const s = S();
  if (name) s.dex.mobs[name] = (s.dex.mobs[name] || 0) + 1;
  if (elite) s.stats.eliteKills = (s.stats.eliteKills || 0) + 1;
}
// 보스 처치: 첫 처치면 골드 + 상자 확정, 아니면 확률로 상자
export function onBossCleared(bossId, p, extra = {}) {
  const s = S(); const out = { first: false, drop: null, gold: 0 };
  const rec = s.dex.bosses[bossId];
  if (!rec) { s.dex.bosses[bossId] = { kills: 1, first: dayKey() }; out.first = true; out.gold = BOSS_FIRST_GOLD; s.gold += BOSS_FIRST_GOLD; }
  else rec.kills += 1;
  if (out.first || Math.random() < BOSS_DROP_CHANCE) {
    // 지금 직업이 못 드는 무기는 뒤로 (다른 게 남아 있으면 그것부터)
    const atk = { warrior: 'melee', rogue: 'melee', archer: 'arrow', mage: 'magic' }[s.cls];
    const left = DROP_POOL.filter((id) => !s.inv.owned.includes(id));
    const fit = left.filter((id) => { const it = shopItem(id); return it.kind !== 'weapon' || it.for === atk; });
    const pool = fit.length ? fit : left;
    if (pool.length) {
      const id = pool[Math.floor(Math.random() * pool.length)];
      s.inv.owned.push(id); out.drop = shopItem(id);
      s.stats.drops = (s.stats.drops || 0) + 1;
      pushLog(`보스 상자에서 '${out.drop.name}' 획득!`);
    } else { s.gold += 50; out.gold += 50; }
  }
  // 숨은 업적
  if (s.inv.equip.weapon === 'w_na_rod') setFlag('fisher');
  if (extra.run && s.inv.equip.trail === 'trail_rainbow') setFlag('rainbowrun');
  const t = _dayIndex(dayKey());
  s.ach.bossDays = [...new Set([...(s.ach.bossDays || []), t])].filter((x) => x > t - 10);
  if ([0, 1, 2, 3, 4, 5, 6].every((i) => s.ach.bossDays.includes(t - i))) setFlag('bossweek');
  store.save();
  return out;
}

// ── 그 밖의 숨은 업적 트리거 ──
let shopClicks = [];
export function onShopClick() {
  const t = Date.now();
  shopClicks = shopClicks.filter((x) => t - x < 10000); shopClicks.push(t);
  if (shopClicks.length >= 10) setFlag('shopaholic');
}
let volClicks = [];
// 볼륨 버튼: 10초 안에 10번 바꾸기 / 배경음·효과음 둘 다 최대
export function onVolumeChange(sound, maxV) {
  const t = Date.now();
  volClicks = volClicks.filter((x) => t - x < 10000); volClicks.push(t);
  if (volClicks.length >= 10) setFlag('fickle');
  if (sound.bgm && sound.sfx && sound.bgmVol >= maxV && sound.sfxVol >= maxV) setFlag('volmax');
}
export function onSpend(gold) {
  const s = S(); const d = (s.days[dayKey()] ||= { sp: {} });
  d.spent = (d.spent || 0) + gold;
  if (d.spent >= 1000) setFlag('spender');
}
export function onMapEnter(name) {
  const s = S(); s.mapVisits[name] = (s.mapVisits[name] || 0) + 1;
  if (name === '공허의 회랑' && s.mapVisits[name] >= 10) setFlag('voidwalker');
}
export function setFlag(k) { const s = S(); if (!s.ach.flags[k]) s.ach.flags[k] = dayKey(); }

// ── 헬스 커넥트 유산소 → 하트 ──
export function heartsForWorkout(w) {
  const min = (w.duration || 0) / 60, km = (w.distance || 0) / 1000;
  return Math.min(HEART.perWorkoutMax, Math.floor(min / 10) * HEART.perTenMin + Math.floor(km) * HEART.perKm);
}
export function addHearts(n, why) {
  const s = S(); if (n <= 0) return;
  s.hearts += n; s.stats.heartsEarned = (s.stats.heartsEarned || 0) + n;
  pushLog(`💗 +${n} (${why})`);
}

// ── 업적 검사: 새로 달성한 것만 돌려줌 ──
export function checkAchievements() {
  const s = S(); const got = [];
  s.stats.maxGold = Math.max(s.stats.maxGold || 0, s.gold);
  if (s.gold >= 1000 && !(s.stats.bought > 0)) setFlag('miser');
  for (const a of ACH) {
    if (s.ach.got[a.id]) continue;
    let v = 0; try { v = a.fn(s); } catch { v = 0; }
    if (v >= a.goal) { s.ach.got[a.id] = dayKey(); s.gold += a.gold; got.push(a); pushLog(`업적 달성: ${a.name}${a.gold ? ` +${a.gold}G` : ''}`); }
  }
  if (got.length) store.save();
  return got;
}
export function achValue(a) { try { return a.fn(S()); } catch { return 0; } }

// ── 경기 기록 (테니스·배드민턴) ──
// 점수 문자열 "21-18 15-21 21-19" → [[21,18],[15,21],[21,19]] (앞이 내 점수)
export function parseScore(str) {
  return String(str || '').split(/[\s,/]+/).map((x) => x.split(/[-:]/).map(Number)).filter((p) => p.length === 2 && p.every((n) => Number.isFinite(n)));
}
export function recordMatches(sport, day, list) {
  const s = store.s;
  s.matches ||= [];
  s.stats.curWinStreak ||= 0;
  for (const m of list) {
    const e = { t: now(), day, sport, win: !!m.win, score: m.score || '', kind: m.kind || '' };
    s.matches.unshift(e);
    s.stats.matches = (s.stats.matches || 0) + 1;
    if (e.win) {
      s.stats.wins = (s.stats.wins || 0) + 1;
      s.stats.curWinStreak += 1;
      s.stats.bestWinStreak = Math.max(s.stats.bestWinStreak || 0, s.stats.curWinStreak);
    } else { s.stats.losses = (s.stats.losses || 0) + 1; s.stats.curWinStreak = 0; }
    const sets = parseScore(e.score);
    if (e.win && sets.length >= 2 && sets[0][0] < sets[0][1]) setFlag('comeback');
    if (sets.some(([a, b]) => (Math.min(a, b) >= 20 && Math.abs(a - b) === 2) || (Math.max(a, b) === 7 && Math.min(a, b) === 6) || (a >= 29 && b >= 29))) setFlag('deuce');
  }
  if (s.matches.length > 2000) s.matches.length = 2000;
  // 그날 경기 전체로 '무패의 날' / '승리 없는 날'
  const today = s.matches.filter((m) => m.day === day);
  s.stats.matchDays ||= {};
  if (today.length >= 3 && today.every((m) => m.win) && !s.stats.matchDays[day]) { s.stats.matchDays[day] = 'flawless'; s.stats.flawlessDays = (s.stats.flawlessDays || 0) + 1; }
  if (today.length >= 3 && today.every((m) => !m.win)) setFlag('winless');
  store.save();
}
