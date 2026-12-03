// 보스 도전: 운동 장소 위치를 계속 확인 (화면이 꺼져도 동작하도록 백그라운드 위치 사용)
import { Capacitor, registerPlugin } from '@capacitor/core';
import { store, bossUpdate, bossMove, bossProgress, now, dayKey } from './store.js';
import { withinPlace, distanceM } from './geo.js';
import { BOSS, SPORTS } from './data.js';
import { notifyNow, notifyAt, cancelNotify, notifyAction, NOTI } from './notify.js';
import { dbg } from './debuglog.js';

const BackgroundGeolocation = registerPlugin('BackgroundGeolocation');
const native = () => Capacitor.isNativePlatform();

let watcherId = null;
let webWatch = null;
let fakeTimer = null;
let listener = null;
export let lastFix = null;

export function onBossEvent(fn) { listener = fn; }

function handleMove(pos) {
  const b = store.s.boss;
  const r = bossMove(pos);
  dbg('boss', `이동 ${r.seg.toFixed(0)}m ${r.kmh.toFixed(1)}km/h ±${Math.round(pos.acc)}m · 누적 ${(b.distM / 1000).toFixed(2)}km`);
  listener?.({ type: 'fix', r });
  autoCheck();
}

function handle(pos) {
  const b = store.s?.boss;
  if (!b) return;
  lastFix = pos;
  if (b.mode === 'move') return handleMove(pos);
  const r = withinPlace(pos, b.place);
  const res = bossUpdate(r.ok, r);
  dbg('boss', `${r.ok ? '안' : '밖'} ${r.dist}m ±${r.acc}m`);
  if (!r.ok && res.outsideMs >= BOSS.outsideAlertSec * 1000 && !b.leftNotified) {
    b.leftNotified = true; store.save();
    notifyNow(NOTI.BOSS_LEFT, '장소를 벗어났어요', `${BOSS.autoLeaveMin}분 안에 돌아오지 않으면 자동으로 정산해요.`);
    listener?.({ type: 'left', r });
  }
  if (r.ok) b.leftNotified = false;
  autoCheck();
  listener?.({ type: 'fix', r });
}

// ── 자동 정산 ──
// 장소: 5분 넘게 벗어나 있거나 시간이 다 되면 / 러닝: 목표(시간·거리)를 채우거나 10분 넘게 안 움직이면 / 헬스 유산소: 시간이 다 되면
export function autoCheck() {
  const b = store.s?.boss;
  if (!b || b.autoEnding) return;
  const t = now();
  let reason = null;
  if (b.mode === 'move') {
    if (bossProgress() >= 1) reason = 'goal';
    else if (t - b.startAt > 5 * 60000 && t - (b.lastMoveAt || b.startAt) > BOSS.autoIdleMin * 60000) reason = 'idle';
  } else if (b.mode === 'cardio') { if (bossProgress() >= 1) reason = 'time'; }
  else if (b.outsideSince && t - b.outsideSince >= BOSS.autoLeaveMin * 60000) reason = 'left';
  else if (bossProgress() >= 1) reason = 'time';
  if (!reason) return;
  b.autoEnding = true; store.save();
  dbg('boss', `자동 정산: ${reason}`);
  listener?.({ type: 'autoend', reason });
}
let autoTimer = null;
function startAutoTimer() { if (!autoTimer) autoTimer = setInterval(autoCheck, 30000); }
function stopAutoTimer() { if (autoTimer) { clearInterval(autoTimer); autoTimer = null; } }

export async function startTracking() {
  await stopTracking();
  await stopArrivalWatch();
  startAutoTimer();
  const b = store.s?.boss;
  if (!b || b.mode === 'cardio') return; // 헬스 유산소는 위치를 안 씀 (시간만)
  const fake = store.s.dev.fakeLocation;
  if (fake && b.mode === 'move') {
    // 가짜 러닝: '장소 안' = 시속 10km로 달림, '장소 밖' = 멈춤
    let lat = 37.5, lng = 127.0;
    const tick = () => {
      if (store.s.dev.fakeLocation === 'inside') lat += 0.00025; // 약 28m / 10초
      handle({ lat, lng, acc: 6 });
    };
    tick();
    fakeTimer = setInterval(tick, 10000);
    dbg('boss', '가짜 러닝으로 추적 시작');
    return;
  }
  if (fake) {
    const tick = () => {
      const p = store.s.boss?.place; if (!p) return;
      const out = store.s.dev.fakeLocation === 'outside';
      handle({ lat: p.lat + (out ? 0.0025 : 0.0001), lng: p.lng, acc: 8 });
    };
    tick();
    fakeTimer = setInterval(tick, 10000);
    dbg('boss', '가짜 위치로 추적 시작');
    return;
  }
  if (native()) {
    watcherId = await BackgroundGeolocation.addWatcher({
      // 이 알림은 안드로이드 위치 추적용 고정 알림이라 내용을 갱신할 수 없음 → 짧게 (메시지가 비면 백그라운드 추적이 꺼져서 한 줄은 필요)
      backgroundTitle: '용사는 오늘도 득근 중',
      backgroundMessage: '⚔ 보스 사냥 중',
      requestPermissions: true, stale: false, distanceFilter: b.mode === 'move' ? 5 : 0,
    }, (loc, err) => {
      if (err) { dbg('boss', `위치 오류 ${err.code || err.message}`); if (err.code === 'NOT_AUTHORIZED') listener?.({ type: 'noperm' }); return; }
      if (loc) handle({ lat: loc.latitude, lng: loc.longitude, acc: loc.accuracy ?? 30 });
    });
    dbg('boss', '백그라운드 위치 추적 시작');
  } else if (navigator.geolocation) {
    webWatch = navigator.geolocation.watchPosition((p) => handle({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      (e) => dbg('boss', `위치 오류 ${e.message}`), { enableHighAccuracy: true, maximumAge: 10000 });
    dbg('boss', '브라우저 위치 추적 시작 (화면이 켜져 있을 때만)');
  }
}

export async function stopTracking() {
  stopAutoTimer();
  if (fakeTimer) { clearInterval(fakeTimer); fakeTimer = null; }
  if (watcherId != null) { try { await BackgroundGeolocation.removeWatcher({ id: watcherId }); } catch {} watcherId = null; }
  if (webWatch != null) { navigator.geolocation.clearWatch(webWatch); webWatch = null; }
}

export function scheduleEndNotice() {
  const b = store.s.boss;
  if (!b || b.mode === 'move') return; // 러닝은 목표 달성 순간에 알림
  // 실제 시계 기준으로 예약 (디버그 시간 이동과 무관)
  const at = Date.now() + Math.max(5000, b.startAt + b.durationMin * 60000 - now());
  notifyAt(NOTI.BOSS_END, at, '보스를 쓰러뜨릴 시간이 끝났어요!', '자동으로 정산할게요. 앱을 열면 결과와 오늘 한 운동을 남길 수 있어요.');
}
export function cancelBossNotices() { cancelNotify([NOTI.BOSS_END, NOTI.BOSS_LEFT]); }

export { distanceM };

// ── 운동 장소 도착 감지 ── (보스 사냥 중이 아닐 때만)
// 등록한 장소 근처에 오면 "보스 사냥 시작할까요?" 알림. 하루에 종목당 한 번만
let arriveId = null;
let arriveCb = null;
export function onArrive(fn) { arriveCb = fn; }
// 밖 → 안으로 들어올 때마다 알림 (같은 종목은 30분에 한 번, '오늘은 안 해요'를 누른 날·이미 보스를 잡은 날은 안 함)
function arrivalFix(pos) {
  const s = store.s;
  if (!s || s.boss || s.autoArrive === false) return;
  const day = dayKey(); const t = Date.now();
  s.arriveState ||= {};
  for (const [id, sp] of Object.entries(s.sports)) {
    if (!sp.place) continue;
    const r = withinPlace(pos, sp.place);
    const st = (s.arriveState[id] ||= { inside: false, at: 0 });
    const entered = r.ok && !st.inside;
    st.inside = r.ok;
    if (!entered) continue;
    if (s.daily?.done?.[`${id}.boss`] || st.skipDay === day || t - (st.at || 0) < 30 * 60000) continue;
    st.at = t; store.save();
    dbg('arrive', `${sp.place.name} 도착 (${r.dist}m)`);
    notifyAction(NOTI.ARRIVE, `${({ gym: '🏋', swim: '🏊', tennis: '🎾', badminton: '🏸' })[id] || '⚔'} ${sp.place.name} 도착!`, `${SPORTS[id].name} 보스 사냥을 시작할까요? 끝나고 장소를 떠나면 알아서 정산해요.`, 'ARRIVE', { sport: id });
    arriveCb?.(id);
    break;
  }
  store.save();
}
// 장소를 새로 등록하거나 바꾸면 그 종목은 '밖'으로 돌려서 들어오면 다시 알림
export function resetArrival(id) { const s = store.s; if (s?.arriveState) delete s.arriveState[id]; }
export function skipArrivalToday(id) { const s = store.s; (s.arriveState ||= {})[id] ||= { inside: true, at: 0 }; s.arriveState[id].skipDay = dayKey(); store.save(); }
let arriveFake = null;
export async function startArrivalWatch() {
  const s = store.s;
  if (!s || s.boss || s.autoArrive === false || arriveId != null) return;
  if (!Object.values(s.sports).some((sp) => sp.place)) return;
  // 디버그 가짜 위치: '장소 안/밖'에 맞춰 첫 번째 장소 기준으로 흉내
  if (s.dev?.fakeLocation) {
    if (arriveFake) return;
    arriveFake = setInterval(() => {
      const p = Object.values(store.s.sports).find((x) => x.place)?.place; if (!p || store.s.boss) return;
      const out = store.s.dev.fakeLocation !== 'inside';
      arrivalFix({ lat: p.lat + (out ? 0.0025 : 0.0001), lng: p.lng, acc: 8 });
    }, 5000);
    dbg('arrive', '가짜 위치로 도착 감지');
    return;
  }
  if (!native()) return;
  try {
    arriveId = await BackgroundGeolocation.addWatcher({
      backgroundTitle: '용사는 오늘도 득근 중',
      backgroundMessage: '운동 장소에 도착하면 보스 사냥을 알려드려요',
      requestPermissions: false, stale: false, distanceFilter: 60,
    }, (loc, err) => { if (!err && loc) arrivalFix({ lat: loc.latitude, lng: loc.longitude, acc: loc.accuracy ?? 50 }); });
    dbg('arrive', '도착 감지 시작');
  } catch (e) { dbg('arrive', `도착 감지 실패 ${e.message}`); arriveId = null; }
}
export async function stopArrivalWatch() {
  if (arriveFake) { clearInterval(arriveFake); arriveFake = null; }
  if (arriveId != null) { try { await BackgroundGeolocation.removeWatcher({ id: arriveId }); } catch {} arriveId = null; dbg('arrive', '도착 감지 멈춤'); }
}
// 앱을 켤 때 한 번 위치 확인용 (화면이 켜져 있을 때)
export function checkArrivalAt(pos) { arrivalFix(pos); }
