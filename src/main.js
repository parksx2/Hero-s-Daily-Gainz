import './fonts.css';
import './style.css';
import './debuglog.js';
import { loadAtlas } from './atlas.js';
import { store } from './store.js';
import { runOnboarding } from './onboarding.js';
import { runGame } from './game.js';
import { wireAuth, syncCloud } from './cloudui.js';
import { pushIfNeeded, push } from './cloud.js';

const app = document.getElementById('app');
try { if (localStorage.getItem('fq.theme') === 'light') document.body.classList.add('theme-light'); } catch {} // 밝은 테마 (시안)

let synced = false;
function start() {
  store.load();
  if (store.s) runGame(app, start);
  else runOnboarding(app, start);
  // 로그인돼 있으면 앱 시작 때 한 번 클라우드와 맞춤
  if (!synced) { synced = true; setTimeout(() => syncCloud({ silent: true }), 1500); }
  else if (store.s) { // 처음 시작(온보딩) 끝난 직후 백업
    const force = localStorage.getItem('hdg.forceNextPush') === '1';
    localStorage.removeItem('hdg.forceNextPush');
    (force ? push({ force: true }) : pushIfNeeded()).catch(() => {});
  }
}
wireAuth(() => window.dispatchEvent(new Event('hdg-auth')));

(async () => {
  try {
    await Promise.all([loadAtlas(), document.fonts?.load?.('15px Galmuri14').catch(() => {})]);
  } catch (e) {
    app.textContent = '리소스를 불러오지 못했어요.';
    throw e;
  }
  start();
})();
