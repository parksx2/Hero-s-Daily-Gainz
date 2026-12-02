// 보상형 광고 자리. 출시 때 AdMob 보상형 광고로 바꿀 예정
// 지금은 5초짜리 안내 화면을 보여주고 '봤다'로 처리해요
import { h, modal } from './ui.js';
export async function showRewardedAd(why = '') {
  let left = 5;
  const sec = h('b', {}, String(left));
  const body = h('div', { class: 'center' }, h('p', {}, '📺 광고 자리'), h('p', { class: 'small muted' }, `${why ? `${why} · ` : ''}출시 버전에서는 여기서 짧은 광고가 나와요.`), h('p', {}, sec, '초'));
  const p = modal({ title: '광고', body, actions: [{ label: '닫기', value: false }] });
  const timer = setInterval(() => { left--; sec.textContent = String(Math.max(0, left)); if (left <= 0) { clearInterval(timer); document.querySelector('.modal-actions button')?.click(); } }, 1000);
  const r = await p; clearInterval(timer);
  return left <= 0 || r === true;
}
