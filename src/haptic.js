// 진동(손맛). 설정 > 소리 > 진동에서 끌 수 있어요
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { sound } from './audio.js';

const native = Capacitor.isNativePlatform();
let lastAt = 0;
export function vib(kind = 'light') {
  if (sound.vib === false) return;
  const now = Date.now();
  if (kind === 'light' && now - lastAt < 120) return; // 너무 잦으면 무시
  lastAt = now;
  try {
    if (!native) { navigator.vibrate?.({ light: 15, medium: 30, heavy: 50, success: [40, 60, 40, 60, 120], level: [60, 50, 60, 50, 200] }[kind] || 20); return; }
    if (kind === 'success') Haptics.notification({ type: NotificationType.Success });
    else if (kind === 'level') { Haptics.notification({ type: NotificationType.Success }); setTimeout(() => Haptics.impact({ style: ImpactStyle.Heavy }), 220); setTimeout(() => Haptics.impact({ style: ImpactStyle.Heavy }), 420); }
    else Haptics.impact({ style: kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
  } catch {}
}
// 루틴 완료: 둥-둥-두둥!
export function vibCombo() {
  if (sound.vib === false) return;
  [0, 160, 320, 520].forEach((t, i) => setTimeout(() => vib(i === 3 ? 'level' : 'heavy'), t));
}
