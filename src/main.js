import './fonts.css';
import './style.css';
import './debuglog.js';
import { loadAtlas } from './atlas.js';
import { store } from './store.js';
import { runOnboarding } from './onboarding.js';
import { runGame } from './game.js';

const app = document.getElementById('app');

function start() {
  store.load();
  if (store.s) runGame(app, start);
  else runOnboarding(app, start);
}

(async () => {
  try {
    await Promise.all([loadAtlas(), document.fonts?.load?.('15px Galmuri14').catch(() => {})]);
  } catch (e) {
    app.textContent = '리소스를 불러오지 못했어요.';
    throw e;
  }
  start();
})();
