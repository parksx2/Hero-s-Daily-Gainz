// 로컬 알림 (앱: Capacitor LocalNotifications / 브라우저: Notification API 또는 무시)
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { dbg } from './debuglog.js';

const native = () => Capacitor.isNativePlatform();
import { sound } from './audio.js';

// 알림음 채널 (안드로이드는 채널별로 소리가 정해짐)
const CHANNELS = {
  pixel: { id: 'fq_dot', name: '용사는 오늘도 득근 중 (도트 알림음)', sound: 'dot_alert.wav', importance: 4 },
  default: { id: 'fq_default', name: '용사는 오늘도 득근 중 (기본 알림음)', importance: 4 },
  silent: { id: 'fq_silent', name: '용사는 오늘도 득근 중 (무음)', importance: 2 },
};
let channelsReady = false;
async function ensureChannels() {
  if (channelsReady || !native()) return;
  for (const c of Object.values(CHANNELS)) {
    try { await LocalNotifications.createChannel({ id: c.id, name: c.name, importance: c.importance, sound: c.sound, vibration: c.id !== 'fq_silent', visibility: 1 }); } catch (e) { dbg('noti', `채널 생성 실패 ${c.id}: ${e.message}`); }
  }
  // 예전 도트 채널 정리 (안드로이드는 채널 소리를 나중에 못 바꿔서 새 채널로 교체)
  try { await LocalNotifications.deleteChannel({ id: 'fq_pixel' }); } catch {}
  channelsReady = true;
}
const channelId = () => (CHANNELS[sound.noti] || CHANNELS.pixel).id;

// 디버그: 설정과 상관없이 특정 채널로 알림 보내서 소리 비교
export async function notifyTest(key) {
  if (!native()) return false;
  await ensureChannels();
  const c = CHANNELS[key];
  await LocalNotifications.schedule({ notifications: [{ id: 901 + Object.keys(CHANNELS).indexOf(key), title: `알림음 테스트: ${c.name}`, body: `채널 ${c.id}${c.sound ? ` · ${c.sound}` : ' · 폰 기본음'}`, channelId: c.id, schedule: { at: new Date(Date.now() + 500), allowWhileIdle: true } }] });
  try { const { channels } = await LocalNotifications.listChannels(); dbg('noti', `채널: ${channels.map((x) => `${x.id}=${x.sound || '기본'}`).join(', ')}`); } catch {}
  return true;
}

// 설정 > 알림 끄기면 앱이 보내는 폰 알림도 전부 안 보냄 (친구·레이드 푸시와 같은 스위치)
export const notiOn = () => { try { return localStorage.getItem('fq.push') !== 'off'; } catch { return true; } };
export async function cancelAllLocal() {
  if (!native()) return;
  try {
    const { notifications } = await LocalNotifications.getPending();
    if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map((n) => ({ id: n.id })) });
    await LocalNotifications.removeAllDeliveredNotifications();
  } catch (e) { dbg('noti', `알림 정리 실패: ${e.message}`); }
}
export const NOTI = { BOSS_LEFT: 101, BOSS_END: 102, REST: 103, DIET: 104, WORK_END: 105, TIMER: 106, ARRIVE: 107, AUTO_END: 108, TEST: 900 };

// ── 알림 버튼 ── (누르면 앱이 열리면서 처리)
let actionsReady = false;
const actionCbs = new Set();
export function onNotiAction(fn) { actionCbs.add(fn); }
async function ensureActions() {
  if (actionsReady || !native()) return;
  actionsReady = true;
  try {
    await LocalNotifications.registerActionTypes({ types: [
      { id: 'TIMER_WORK', actions: [{ id: 'set_done', title: '✔ 세트 완료' }] },
      { id: 'TIMER_REST', actions: [{ id: 'skip_rest', title: '⏭ 휴식 건너뛰기' }] },
      { id: 'ARRIVE', actions: [{ id: 'boss_start', title: '⚔ 보스 사냥 시작' }, { id: 'later', title: '오늘은 안 해요' }] },
    ] });
    await LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
      dbg('noti', `알림 버튼 ${a.actionId} ${JSON.stringify(a.notification?.extra || {})}`);
      actionCbs.forEach((fn) => { try { fn(a.actionId, a.notification?.extra || {}); } catch {} });
    });
  } catch (e) { dbg('noti', `버튼 등록 실패: ${e.message}`); }
}
export async function initNotiActions() { await ensureActions(); }
// 계속 떠 있는 알림 (타이머 진행 중 표시용, 소리 없음)
export async function notifyOngoing(id, title, body, actionTypeId, extra = {}) {
  if (!notiOn() && id !== NOTI.TEST) return false;
  if (!native()) return;
  try {
    await ensureChannels(); await ensureActions();
    await LocalNotifications.schedule({ notifications: [{ id, title, body, channelId: CHANNELS.silent.id, ongoing: true, autoCancel: false, actionTypeId, extra, schedule: { at: new Date(Date.now() + 300), allowWhileIdle: true } }] });
  } catch (e) { dbg('noti', `진행 알림 실패: ${e.message}`); }
}
// 버튼이 있는 일반 알림 (소리 있음)
export async function notifyAction(id, title, body, actionTypeId, extra = {}) {
  if (!notiOn() && id !== NOTI.TEST) return false;
  if (!native()) return notifyNow(id, title, body);
  try {
    await ensureChannels(); await ensureActions();
    await LocalNotifications.schedule({ notifications: [{ id, title, body, channelId: channelId(), actionTypeId, extra, schedule: { at: new Date(Date.now() + 500), allowWhileIdle: true } }] });
  } catch (e) { dbg('noti', `버튼 알림 실패: ${e.message}`); }
}

export async function ensureNotifyPermission() {
  try {
    if (native()) {
      let p = await LocalNotifications.checkPermissions();
      if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
      return p.display === 'granted';
    }
    if ('Notification' in window) {
      if (Notification.permission === 'default') await Notification.requestPermission();
      return Notification.permission === 'granted';
    }
  } catch (e) { dbg('noti', e.message); }
  return false;
}

export async function notifyNow(id, title, body) {
  if (!notiOn() && id !== NOTI.TEST) return false;
  dbg('noti', `${title} / ${body}`);
  try {
    if (native()) {
      await ensureChannels();
      await LocalNotifications.schedule({ notifications: [{ id, title, body, channelId: channelId(), schedule: { at: new Date(Date.now() + 500), allowWhileIdle: true } }] });
      return true;
    }
    if ('Notification' in window && Notification.permission === 'granted') { new Notification(title, { body }); return true; }
  } catch (e) { dbg('noti', `실패: ${e.message}`); }
  return false;
}

export async function notifyAt(id, at, title, body) {
  if (!notiOn() && id !== NOTI.TEST) return false;
  try {
    if (native()) { await ensureChannels(); await LocalNotifications.schedule({ notifications: [{ id, title, body, channelId: channelId(), schedule: { at: new Date(at), allowWhileIdle: true } }] }); }
    dbg('noti', `예약 ${new Date(at).toLocaleTimeString()} ${title}`);
  } catch (e) { dbg('noti', `예약 실패: ${e.message}`); }
}

export async function cancelNotify(ids) {
  try { if (native()) await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) }); } catch {}
}

// 매일 같은 시각 반복 알림
export async function notifyDaily(id, hour, minute, title, body) {
  if (!notiOn() && id !== NOTI.TEST) return false;
  try {
    if (native()) {
      await LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => {});
      await ensureChannels();
      await LocalNotifications.schedule({ notifications: [{ id, title, body, channelId: channelId(), schedule: { on: { hour, minute }, allowWhileIdle: true } }] });
    }
    dbg('noti', `매일 ${hour}:${String(minute).padStart(2, '0')} 알림 등록: ${title}`);
  } catch (e) { dbg('noti', `반복 알림 실패: ${e.message}`); }
}
