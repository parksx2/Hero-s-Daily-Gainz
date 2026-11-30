// 로컬 알림 (앱: Capacitor LocalNotifications / 브라우저: Notification API 또는 무시)
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { dbg } from './debuglog.js';

const native = () => Capacitor.isNativePlatform();
export const NOTI = { BOSS_LEFT: 101, BOSS_END: 102, REST: 103, DIET: 104, TEST: 900 };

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
  dbg('noti', `${title} / ${body}`);
  try {
    if (native()) {
      await LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { at: new Date(Date.now() + 500), allowWhileIdle: true } }] });
      return true;
    }
    if ('Notification' in window && Notification.permission === 'granted') { new Notification(title, { body }); return true; }
  } catch (e) { dbg('noti', `실패: ${e.message}`); }
  return false;
}

export async function notifyAt(id, at, title, body) {
  try {
    if (native()) await LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { at: new Date(at), allowWhileIdle: true } }] });
    dbg('noti', `예약 ${new Date(at).toLocaleTimeString()} ${title}`);
  } catch (e) { dbg('noti', `예약 실패: ${e.message}`); }
}

export async function cancelNotify(ids) {
  try { if (native()) await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) }); } catch {}
}

// 매일 같은 시각 반복 알림
export async function notifyDaily(id, hour, minute, title, body) {
  try {
    if (native()) {
      await LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => {});
      await LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { on: { hour, minute }, allowWhileIdle: true } }] });
    }
    dbg('noti', `매일 ${hour}:${String(minute).padStart(2, '0')} 알림 등록: ${title}`);
  } catch (e) { dbg('noti', `반복 알림 실패: ${e.message}`); }
}
