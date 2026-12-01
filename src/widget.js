// 홈 화면 위젯으로 값 넘기기 (안드로이드 전용, 웹에선 아무것도 안 함)
import { registerPlugin } from '@capacitor/core';

const HomeWidget = registerPlugin('HomeWidget');
const native = () => !!window.Capacitor?.isNativePlatform?.();
let timer = null;
let lastData = '';
let lastImgKey = '';

// build(): 위젯 값 객체, img(): 캐릭터 그림 canvas, imgKey: 그림이 바뀌었는지 판단용 문자열
export function syncWidget(build, img, imgKey, delay = 1500) {
  if (!native()) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      const data = JSON.stringify(build());
      const needImg = imgKey !== lastImgKey;
      if (data === lastData && !needImg) return;
      const arg = { data };
      if (needImg) { const c = img(); if (c) arg.img = c.toDataURL('image/png'); }
      await HomeWidget.update(arg);
      lastData = data; lastImgKey = imgKey;
    } catch { /* 위젯이 없거나 실패해도 게임엔 영향 없음 */ }
  }, delay);
}
