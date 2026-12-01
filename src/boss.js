// 보스 도전: 운동 장소 위치를 계속 확인 (화면이 꺼져도 동작하도록 백그라운드 위치 사용)
import { Capacitor, registerPlugin } from '@capacitor/core';
import { store, bossUpdate, bossMove, bossProgress, now } from './store.js';
import { withinPlace, distanceM } from './geo.js';
import { BOSS, SPORTS } from './data.js';
import { notifyNow, notifyAt, cancelNotify, NOTI } from './notify.js';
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
  if (!b.doneNotified && bossProgress() >= 1) {
    b.doneNotified = true; store.save();
    notifyNow(NOTI.BOSS_END, '보스를 쓰러뜨렸어요!', `목표 ${b.goal.type === 'time' ? `${b.goal.min}분` : `${b.goal.km}km`} 달성! 앱에서 "보스 사냥 종료"를 눌러 정산하세요.`);
  }
  listener?.({ type: 'fix', r });
}

function handle(pos) {
  const b = store.s?.boss;
  if (!b) return;
  lastFix = pos;
  if (b.mode === 'move') return handleMove(pos);
  const r = withinPlace(pos, b.place);
  const res = bossUpdate(r.ok, r);
  dbg('boss', `${r.ok ? '안' : '밖'} ${r.dist}m ±${r.acc}m`);
  const sport = SPORTS[b.sport];
  if (!r.ok && res.outsideMs >= BOSS.outsideAlertSec * 1000) {
    const since = now() - (b.lastAlertAt || 0);
    if (b.alerts < 3 && (b.alerts === 0 || since >= BOSS.remindEveryMin * 60000)) {
      b.alerts += 1; b.lastAlertAt = now(); store.save();
      notifyNow(NOTI.BOSS_LEFT, '보스 사냥을 종료해야 경험치가 정산돼요!', `${b.place.name}을(를) 벗어났어요. 운동이 끝났다면 앱에서 "보스 사냥 종료"를 눌러주세요.`);
      listener?.({ type: 'left', r });
    }
  }
  listener?.({ type: 'fix', r });
}

export async function startTracking() {
  await stopTracking();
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
      backgroundTitle: '용사는 오늘도 득근 중 · 보스 사냥 중',
      backgroundMessage: b.mode === 'move' ? '달린 거리와 시간을 기록하고 있어요' : `${b.place.name}에서 운동 중인지 확인하고 있어요`,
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
  if (fakeTimer) { clearInterval(fakeTimer); fakeTimer = null; }
  if (watcherId != null) { try { await BackgroundGeolocation.removeWatcher({ id: watcherId }); } catch {} watcherId = null; }
  if (webWatch != null) { navigator.geolocation.clearWatch(webWatch); webWatch = null; }
}

export function scheduleEndNotice() {
  const b = store.s.boss;
  if (!b || b.mode === 'move') return; // 러닝은 목표 달성 순간에 알림
  // 실제 시계 기준으로 예약 (디버그 시간 이동과 무관)
  const at = Date.now() + Math.max(5000, b.startAt + b.durationMin * 60000 - now());
  notifyAt(NOTI.BOSS_END, at, '보스를 쓰러뜨릴 시간이 끝났어요!', '보스 사냥을 종료해야 경험치가 정산돼요! 앱에서 "보스 사냥 종료"를 눌러주세요.');
}
export function cancelBossNotices() { cancelNotify([NOTI.BOSS_END, NOTI.BOSS_LEFT]); }

export { distanceM };
