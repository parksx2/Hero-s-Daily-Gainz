// 푸시 알림 (FCM): 앱이 꺼져 있어도 레이드 초대·시작, 친구 요청을 받음
// 빌드할 때 GOOGLE_SERVICES_JSON Secret이 있어야 켜짐 (없으면 아무것도 안 함 — Firebase 없이 등록하면 앱이 죽을 수 있어서)
import { PushNotifications } from '@capacitor/push-notifications';
import { sb, getUser } from './cloud.js';
import { dbg } from './debuglog.js';

const native = () => !!window.Capacitor?.isNativePlatform?.();
export const pushEnabled = () => native() && import.meta.env.VITE_FCM_ENABLED === '1';
let wired = false;
let token = null;
let openCb = null;
export function onPushOpen(fn) { openCb = fn; }

// 설정의 '친구·레이드 알림' 켜기/끄기 (기본 켜짐)
export const pushPref = () => { try { return localStorage.getItem('fq.push') !== 'off'; } catch { return true; } };
export async function setPushPref(on) {
  try { localStorage.setItem('fq.push', on ? 'on' : 'off'); } catch {}
  if (on) return initPush();
  await dropPushToken();
  if (pushEnabled()) { try { await PushNotifications.unregister(); } catch {} } // 이 기기 토큰 자체를 폐기 → 서버가 보내도 안 옴
  token = null;
}
export async function initPush() {
  if (!pushEnabled() || !pushPref()) return;
  const u = await getUser().catch(() => null);
  if (!u) return;
  try {
    if (!wired) {
      wired = true;
      await PushNotifications.addListener('registration', async (t) => {
        token = t.value;
        const me = await getUser();
        if (!me) return;
        const { error } = await sb.from('push_tokens').upsert({ token: t.value, user_id: me.id, platform: 'android', updated_at: new Date().toISOString() }, { onConflict: 'token' });
        dbg('push', error ? `토큰 저장 실패 ${error.message}` : '푸시 토큰 저장');
      });
      await PushNotifications.addListener('registrationError', (e) => dbg('push', `등록 실패 ${e.error}`));
      await PushNotifications.addListener('pushNotificationActionPerformed', (a) => openCb?.(a.notification?.data || {}));
      await PushNotifications.createChannel({ id: 'fq_push', name: '친구·레이드 알림', description: '레이드 초대·시작, 친구 요청', importance: 4, visibility: 1 }).catch(() => {});
    }
    let p = await PushNotifications.checkPermissions();
    if (p.receive !== 'granted') p = await PushNotifications.requestPermissions();
    if (p.receive !== 'granted') return dbg('push', '푸시 권한 없음');
    await PushNotifications.register();
  } catch (e) { dbg('push', `초기화 실패 ${e.message}`); }
}
// 로그아웃 때 이 기기 토큰 지우기 (다른 계정 알림이 오지 않게)
export async function dropPushToken() {
  if (!token) return;
  try { await sb.from('push_tokens').delete().eq('token', token); } catch {}
}
