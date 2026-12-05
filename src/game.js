// 메인 화면: 필드 + HUD + 보스 도전 + 하단 메뉴(미션/목표/캐릭터/설정)
import { h, clear, modal, toast, honorConfirm, stepper, fmtDays, busy } from './ui.js';
import { icon, heroCanvas, anim, draw, sportIcon } from './atlas.js';
import { AURA_PALETTES, AURA_THEME, auraPalette, drawAuraBack, drawAuraFront, drawParticle, makeTrail, auraParticles } from './aura.js';
const AURA_DESC = {
  warrior: ['', '발밑에 마법진이 생기고 불씨가 튀어 올라요.', '몸 뒤로 투기의 불꽃이 타올라요.', '빛기둥과 광륜, 주위를 도는 불덩이가 생겼어요.'],
  archer: ['', '발밑에 마법진이 생기고 나뭇잎이 바람에 날려요.', '몸을 감는 바람 고리가 생겼어요.', '빛기둥과 광륜, 주위를 도는 깃털이 생겼어요.'],
  mage: ['', '발밑에 룬 마법진이 돌고 빛가루가 반짝여요.', '주위를 도는 마력 구슬이 생겼어요.', '빛기둥과 광륜, 떠다니는 룬 문자가 생겼어요.'],
  rogue: ['', '발밑에서 그림자 연기가 피어올라요.', '그림자 촉수가 꿈틀거려요.', '검붉은 기둥과 어둠 속 붉은 눈, 도는 단검이 생겼어요.'],
};
import { createField } from './field.js';
import {
  SPORTS, CLASSES, TIER_AURA, JOB_LEVELS, EXERCISES, fieldsFor, fmtSet, BODY, DIET, bodyEval, REWARD, GOAL_XP, GOAL_LOCK_DAYS, BOSS, MAPS,
  REVIVE_COST, HP_MAX, HP_DECAY_PER_DAY, HUNT_MISSION, ATTEND_RADIUS_M, GPS_TOLERANCE_M,
  xpToNext, tierForLevel, bandForLevel, MAP_CHANGE_METERS, MAP_CHANGE_KILLS,
  MAX_LV, rebirthGold, rebirthGems, raidById, SHOP, SHOP_TABS, shopItem, bossGold,
} from './data.js';
import {
  store, dailyTick, completeAttend, completeWorkout, clearGoal, setNewGoal, goalLocked,
  goalLockLeftMs, revive, advance, advanceCost, addXp, canAdvance, isDone, onKill, daysUntilDecay, grace, restDays, maxRestDays, maxFreq, isRestDay, totalFreq,
  dayKey, now, pushLog, huntKills, huntReady, claimHunt, _dayIndex, keyOf, logSet, deleteSet, setsToday, lastSession, exKey,
  canRebirth, rebirth, buyItem, equipItem, usePotion, cosmetics, owns,
  statuses, isObese, answerDiet, dietToday, dietActive, logBody, setBodyGoal, clearBodyGoal, bodyGoalReached, currentBodyValue, bossStart, bossStartMove, bossStartCardio, bossProgress, bossFinish, bossCancel, bossCreditedMs, bossPreview,
} from './store.js';
import { getPosition, withinPlace, locationPermission, distanceM } from './geo.js';
import { pickPlace } from './placePicker.js';
import { roundTo } from './onboarding.js';
import { startTracking, stopTracking, scheduleEndNotice, cancelBossNotices, onBossEvent, lastFix, autoCheck, startArrivalWatch, stopArrivalWatch, onArrive, checkArrivalAt, resetArrival, skipArrivalToday } from './boss.js';
import { ensureNotifyPermission, notifyNow, notifyAt, cancelNotify, notifyDaily, notifyTest, NOTI, onNotiAction, notifyOngoing, initNotiActions, cancelAllLocal } from './notify.js';
import { bodyInfoForm, bodyGoalForm, dietForm } from './bodyui.js';
import { getKeys, setKeys } from './config.js';
import { dbg, getLogs, clearLogs } from './debuglog.js';
import { syncWidget } from './widget.js';
import { createRaidUI } from './raidui.js';
import { initPush, onPushOpen, pushPref, setPushPref } from './push.js';
import { getUser, userLabel, signOut, push, pushIfNeeded, lastSyncAt, fetchRemote, deleteAccount } from './cloud.js';
import { chooseLogin, askConflict } from './cloudui.js';
import { sfx, playBgm, sound, saveSound, VOLS, previewDotAlert } from './audio.js';
import { vib, vibCombo } from './haptic.js';
import { quip } from './quips.js';
import { trainingCanvas } from './preview.js';
import { CH_WEEKS, CH_TARGETS, chReward, challenge, chStatus, startChallenge, giveUpChallenge, checkChallenge, reviveWeek, failPending, claimChallenge, clearFailed, blockCount } from './challenge.js';
import { showRewardedAd } from './ads.js';
import { chestFx } from './chestfx.js';
import { CHEST_TIERS, CHEST_DAILY_MAX, GRADE_NAME, oddsFor, grantChest, openChest, chestsToday, workoutStreak } from './chest.js';
import {
  initProgress, markDay, markBy, weekProgress, evalWeeks, weekOf, weekDays, onSetLogged, onNextSetStart, onMobKill, onBossCleared,
  onShopClick, onVolumeChange, onSpend, addHearts, recordMatches, parseScore, onMapEnter, setFlag, checkAchievements, achValue, setScore,
} from './progress.js';
import { ACH, ACH_CATS, achById, TOTAL_EX } from './achievements.js';
import { dailyMinFor, TIMER_FACTOR } from './data.js';
import { GYM_PARTS, GYM_PART_LIST, gymPartOf, isCardioEx, exGroups, allExOf, groupOf, groupList, addCustomEx, isCustomEx, removeCustomEx, HEART, MATCH_SPORTS, RAIDS, raidItemFor } from './data.js';
import { BOSS_DEX, bossInfo, bossFor, bossTierFor, BOSS_TIER_NAMES, MOB_NAMES, STREAK, streakGold, SHOP_UNLOCK, PR, BOSS_FIRST_GOLD } from './data.js';
import { healthAvailable, connectHealth, syncHealth, healthStatus, openHealthSettings, diagnoseHealth, hcRunBetween, hcSessionBetween } from './health.js';
import { spendGems, refreshGems, onGemsChange, flushGems, changeNickname } from './wallet.js';
import { nickError, cleanNick, NICK_MIN, NICK_MAX, NICK_CHANGE_GEMS } from './nickname.js';
import { RUN_DISTS, distName } from './goals.js';
import { addSession, todayStatus, proofOptions, hasProof, sessTimer, startSessTimer, stopSessTimer, kindsFor, KIND_LABEL, goalsOf, evalGoal, addGoal, removeGoal, claimGoal, onGoalReached, checkGoals, suggest, liftCandidates, shouldAsk, markAsked, fmtSec } from './goals.js';
// 디버그 탭(치트 버튼 포함)은 테스트 빌드에서만. 출시 빌드는 VITE_DEBUG_TOOLS 없이 → 안 보임
const DEBUG_TOOLS = import.meta.env.VITE_DEBUG_TOOLS === '1' || import.meta.env.DEV;


// ── 상점 미리보기: 움직이는 작은 캔버스 ─────────────────────
const live = new Set();
let liveRaf = 0;
function liveLoop(ts) {
  for (const L of live) {
    if (!L.c.isConnected) { if (L.seen) live.delete(L); continue; }
    L.seen = true;
    const dt = Math.min(0.05, (ts - (L.last || ts)) / 1000); L.last = ts; L.t += dt;
    L.g.setTransform(L.scale, 0, 0, L.scale, 0, 0);
    L.g.clearRect(0, 0, L.w, L.h);
    L.fn(L.g, L.t, dt);
  }
  liveRaf = live.size ? requestAnimationFrame(liveLoop) : 0;
}
function liveCanvas(w, h, scale, fn) {
  const c = document.createElement('canvas');
  c.width = w * scale; c.height = h * scale; c.className = 'px-icon';
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  live.add({ c, g, w, h, scale, fn, t: 0, last: 0, seen: false });
  if (!liveRaf) liveRaf = requestAnimationFrame(liveLoop);
  return c;
}
// 달리는 캐릭터 + 발자국 효과
function trailPreview(kind, body) {
  const parts = [];
  return liveCanvas(48, 34, 2, (g, t, dt) => {
    g.fillStyle = '#2a1d24'; g.fillRect(0, 28, 48, 6);
    g.fillStyle = '#3a2a33'; for (let x = -((t * 30) % 8); x < 48; x += 8) g.fillRect(Math.round(x), 30, 4, 1);
    const hx = 30, hy = 29;
    parts.push(...makeTrail(kind, hx - 4, hy - 1, t, 1));
    for (const p of parts) { p.life -= dt; p.x += (p.vx - 30) * dt; p.y += p.vy * dt; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0 || parts[i].x < -4) parts.splice(i, 1);
    for (const p of parts) { g.globalAlpha = Math.max(0, Math.min(1, p.life * 3)); drawParticle(g, p); }
    g.globalAlpha = 1;
    const fr = anim(body, 'run');
    draw(g, fr[Math.floor(t * 10) % fr.length], hx, hy);
  });
}
// 오라 미리보기 (직업 모양 + 고른 색)
function auraPreview(tier, auraKey, cls, body, weapon) {
  const parts = [];
  return liveCanvas(44, 50, 1.5, (g, t, dt) => {
    const x = 22, y = 45;
    const pal = auraPalette(tier, auraKey, cls);
    drawAuraBack(g, tier, x, y, t, pal, cls);
    parts.push(...auraParticles(tier, x, y, pal, cls));
    for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    for (const p of parts) { g.globalAlpha = Math.max(0, Math.min(1, p.life * 3)); drawParticle(g, p); }
    g.globalAlpha = 1;
    const fr = anim(body, 'idle');
    draw(g, fr[Math.floor(t * 6) % fr.length], x - 1, y);
    if (weapon) draw(g, weapon, x + 7, y - 2, { rot: 0.25, anchorY: 0.85 });
    drawAuraFront(g, tier, x, y, t, pal, cls);
  });
}

// 십자 화살표(이동) 도트 아이콘
function moveIcon() {
  const P = ['.....#.....', '....###....', '...#####...', '.....#.....', '..#..#..#..', '.##########', '..#..#..#..', '.....#.....', '...#####...', '....###....', '.....#.....'];
  const c = document.createElement('canvas'); c.width = 11; c.height = 11; c.className = 'px-icon move-ic';
  const g = c.getContext('2d'); g.fillStyle = '#f7c548';
  P.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') g.fillRect(x, y, 1, 1); }));
  return c;
}

const BOSS_NAMES = { big_zombie: '거대 좀비', ogre: '오우거', big_demon: '대악마' };
// 보스 그림 이름/크기: Ninja Adventure 보스는 원래 크게 그려져 있어서 1배, 0x72 큰 몬스터는 2배
const bossSprite = (id) => { const b = bossInfo(id); return b && b.src === 'na' ? { name: `nb_${id}`, scale: 1 } : { name: id || 'big_demon', scale: 2 }; };
function bossFace(id, scale = 1) {
  const b = bossInfo(id);
  if (b?.src === 'na') return icon(`nbface_${id}`, scale);
  return icon(anim(id, 'idle')[0], scale);
}
const BOSS_DROP_CHANCE_TXT = 0.25;
// 달력 점 색 (종목별)
const SPORT_COLOR = { gym: '#ff7a4a', run: '#6abe30', swim: '#4dc3ff', tennis: '#ffe14d', badminton: '#ff7ad1' };
const mmss = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

const dowCls = (w) => (w === 0 ? 'sun' : w === 6 ? 'sat' : ''); // 요일 글씨색: 일요일 빨강 · 토요일 파랑
export function runGame(root, onReset) {
  const s = () => store.s;
  clear(root);
  initProgress();

  // 디버그: 가짜 위치 (장소 안/밖)
  let fakePlace = null;
  window.__fqFakePos = () => {
    const mode = s()?.dev?.fakeLocation;
    if (!mode || !fakePlace) return null;
    return { lat: fakePlace.lat + (mode === 'outside' ? 0.0025 : 0.0001), lng: fakePlace.lng, acc: 8 };
  };

  const canvas = h('canvas', { class: 'field' });
  const hud = h('div', { class: 'hud' });
  const topRight = h('div', { class: 'hud-right' });
  const center = h('div', { class: 'center-msg' });
  const bossPanel = h('div', { class: 'boss-panel hidden' });
  const bossBtn = h('button', { class: 'boss-btn btn', onclick: () => openBossDialog() }, icon('skull', 2), h('span', {}, '보스 도전'));
  // 운동/휴식 타이머 블록: 이 블록을 탭할 때만 세트가 시작·완료됨
  const workRow = h('div', { class: 'tm-row work' });
  const restRow = h('div', { class: 'tm-row rest' });
  const tmHint = h('div', { class: 'tm-hint' });
  const tmCtrl = h('div', { class: 'tm-ctrl' });
  const timerEl = h('div', { class: 'rest-timer tm-block' },
    h('div', { class: 'tm-top' }, h('button', { class: 'ex-move', title: '끌어서 옮기기 (두 번 누르면 원래 자리)' }, moveIcon()), h('span', { class: 'tm-title' })),
    workRow, restRow, tmHint);
  const exLabel = h('span', { class: 'ex-name' });
  const exSets = h('span', { class: 'ex-sets' });
  const setRow = h('div', { class: 'set-row' });
  const exBox = h('div', { class: 'ex-box' },
    h('div', { class: 'ex-top' },
      h('button', { class: 'ex-pick', onclick: () => openExercisePicker() }, exLabel, h('span', { class: 'ex-arrow' }, '▼')),
      h('button', { class: 'ex-hist', onclick: () => openLastRecord() }, '📜')),
    setRow, exSets);
  let setRowKey = '';
  const timerBtn = h('button', { class: 'timer-btn btn', onclick: () => openTimerDialog() }, icon('flask_big_blue', 2), h('span', {}, '타이머 설정'));
  const sheet = h('div', { class: 'sheet px-box hidden' });
  const nav = h('nav', { class: 'bottom-nav' });
  const restWrap = h('div', { class: 'rest-wrap' }, timerEl, tmCtrl);
  // 프로필 아래: 보스 패널 → 쓰러짐 안내 → 지금 하는 운동 (겹치지 않게 위에서부터 쌓음)
  const raidSlot = h('div', {});
  const underHud = h('div', { class: 'under-hud' }, bossPanel, raidSlot, center, exBox);
  const gameEl = h('div', { class: 'game' }, canvas, hud, topRight, underHud, restWrap, bossBtn, timerBtn, sheet, nav);
  root.append(gameEl);
  // ── 태블릿·큰 화면: 게임을 세로 화면 비율의 가운데 기둥으로 + 글자·버튼을 화면에 맞게 키움 ──
  // (폰은 그대로. 폰 가로 회전은 매니페스트에서 세로 고정)
  const fitScreen = () => {
    const w = window.innerWidth, h = Math.max(window.innerHeight, 1);
    const wide = w >= 600;
    const colW = wide ? Math.min(w, Math.max(400, Math.round(h * 0.62))) : w;
    const z = wide ? Math.max(1, Math.min(1.7, colW / 420)) : 1;
    document.body.classList.toggle('wide', wide && colW < w);
    document.documentElement.style.setProperty('--colw', `${colW}px`);
    document.documentElement.style.setProperty('--uiz', String(Math.round(z * 100) / 100));
  };
  fitScreen();
  let fitW = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth !== fitW) { fitW = window.innerWidth; fitScreen(); } }); // 키보드(높이만 바뀜)엔 반응 안 함
  // 프로필(전직·환생·상태 표시)이나 오른쪽 칸이 길어지면 그 아래부터 쌓이게 위치를 맞춤
  const placeUnderHud = () => {
    const bottom = Math.max(hud.offsetTop + hud.offsetHeight, topRight.offsetTop + topRight.offsetHeight);
    if (bottom > 0) underHud.style.top = `${bottom + 6}px`;
  };
  try { new ResizeObserver(placeUnderHud).observe(hud); new ResizeObserver(placeUnderHud).observe(topRight); } catch {}
  requestAnimationFrame(placeUnderHud);

  // ── 운동 선택 + 타이머 묶음을 ✥ 손잡이로 끌어서 옮기기 (위치 기억) ──
  const POS_KEY = 'fitquest.restPos';
  let restPos = { x: 0, y: 0 };
  try { restPos = { x: 0, y: 0, ...JSON.parse(localStorage.getItem(POS_KEY) || '{}') }; } catch {}
  function applyRestPos() {
    // 화면 밖으로 나가지 않게 제한
    const zr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uiz')) || 1; // 큰 화면 UI 배율
    const gr0 = gameEl.getBoundingClientRect(); const gr = { width: gr0.width / zr, height: gr0.height / zr };
    const base = restWrap.offsetTop; // transform 전 위치
    const hgt = restWrap.offsetHeight || 120;
    const maxX = Math.max(0, gr.width / 2 - 60);
    restPos.x = Math.max(-maxX, Math.min(maxX, restPos.x));
    if (gr.height) restPos.y = Math.max(-base + 70, Math.min(gr.height - base - hgt - 60, restPos.y));
    restWrap.style.transform = `translate(${Math.round(restPos.x)}px, ${Math.round(restPos.y)}px)`;
  }
  const moveHandle = timerEl.querySelector('.ex-move');
  let drag = null, lastTap = 0;
  moveHandle.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); moveHandle.dataset.dragged = '';
    const nowT = Date.now();
    if (nowT - lastTap < 350) { restPos = { x: 0, y: 0 }; applyRestPos(); localStorage.setItem(POS_KEY, JSON.stringify(restPos)); toast('원래 자리로 돌려놨어요'); lastTap = 0; return; }
    lastTap = nowT;
    drag = { sx: e.clientX, sy: e.clientY, ox: restPos.x, oy: restPos.y };
    moveHandle.setPointerCapture(e.pointerId);
    restWrap.classList.add('dragging');
  });
  moveHandle.addEventListener('pointermove', (e) => {
    if (!drag) return;
    restPos.x = drag.ox + (e.clientX - drag.sx); restPos.y = drag.oy + (e.clientY - drag.sy);
    if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4) moveHandle.dataset.dragged = '1';
    applyRestPos();
  });
  const endDrag = () => { if (!drag) return; drag = null; restWrap.classList.remove('dragging'); try { localStorage.setItem(POS_KEY, JSON.stringify(restPos)); } catch {} };
  moveHandle.addEventListener('pointerup', endDrag);
  moveHandle.addEventListener('pointercancel', endDrag);
  moveHandle.addEventListener('click', (e) => e.stopPropagation());
  requestAnimationFrame(applyRestPos);
  window.addEventListener('resize', applyRestPos);

  let obeseCache = false;
  // ── 필드 ────────────────────────────────────────────
  let dirty = false;
  let cosCache = cosmetics();
  const field = createField(canvas, {
    getState: () => {
      const st = s();
      const b = st.boss;
      return {
        lv: st.lv, cls: st.cls, gender: st.gender, tier: st.tier, dead: st.dead,
        map: st.field.map, meters: st.field.meters, mapKills: st.field.mapKills, obese: obeseCache, cos: cosCache,
        bossMode: (st.raid && !st.raid.finished && st.raid.status === 'in')
          ? { name: `nb_${(raidById(st.raid.boss) || RAIDS[0]).boss}`, scale: (raidById(st.raid.boss) || RAIDS[0]).scale || 0.8, raid: true, done: false }
          : b ? { ...bossSprite(b.bossId || bandForLevel(st.lv).boss), done: bossProgress() >= 1 } : null,
      };
    },
    onKill: (elite, name) => {
      const r = onKill(elite);
      onMobKill(name, elite);
      if (r) { s().field.mapKills += 1; dirty = true; afterXp(r); }
      return r;
    },
    onMove: (m) => { s().field.meters += m; dirty = true; },
    // 맵 순서: 한 바퀴(9개)를 다 돌 때까지 같은 맵이 다시 나오지 않게 섞어서 뽑음
    nextMap: (cur) => {
      const f = s().field;
      f.bag = (f.bag || []).filter((i) => i !== cur && i < MAPS.length);
      if (!f.bag.length) {
        f.bag = MAPS.map((_, i) => i).filter((i) => i !== cur);
        for (let i = f.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [f.bag[i], f.bag[j]] = [f.bag[j], f.bag[i]]; }
      }
      dirty = true;
      return f.bag.shift();
    },
    onMapChange: (idx) => {
      const f = s().field; f.map = idx; if (f.bag) f.bag = f.bag.filter((i) => i !== idx); f.meters = 0; f.mapKills = 0; f.stage += 1;
      pushLog(`${MAPS[idx].name}(으)로 이동`); dirty = true;
      onMapEnter(MAPS[idx].name);
      playBgm(s().boss ? 'boss' : MAPS[idx].bgm);
      setTimeout(() => checkBrightness(), 50);
    },
    bottomInset: () => nav.getBoundingClientRect().height || 70,
    sfx: (n) => sfx(n),
  });
  const saveTimer = setInterval(() => { if (dirty) { dirty = false; store.save(); } }, 3000);

  // ── HUD ─────────────────────────────────────────────
  const portrait = h('div', { class: 'portrait px-box' });
  const nameEl = h('div', { class: 'hud-name' });
  const hpFill = h('i'); const hpText = h('span');
  const xpFill = h('i'); const xpText = h('span');
  const advChip = h('button', { class: 'adv-chip hidden', onclick: () => openTab('char') }, '★ 전직 가능!');
  const statusBox = h('div', { class: 'status-box' });
  hud.append(portrait, h('div', { class: 'hud-info' }, nameEl,
    h('div', { class: 'bar hp' }, hpFill, hpText), h('div', { class: 'bar xp' }, xpFill, xpText), h('div', { class: 'status-row' }, statusBox, advChip)));
  let statusKey = '';
  function paintStatus() {
    const list = statuses();
    const key = JSON.stringify(list);
    if (key === statusKey) return;
    statusKey = key;
    clear(statusBox);
    for (const st of list) statusBox.append(h('button', { class: 'status-chip', onclick: () => modal({
      title: `상태이상: ${st.name}`,
      body: h('div', {}, st.reasons.map((r) => h('p', {}, '· ', r)),
        h('p', { class: 'small muted' }, '캐릭터가 옆으로 퍼져 보여요. 몸 기록을 갱신하거나 식단을 지키고 목표를 이루면 풀려요.'),
        h('p', { class: 'small muted' }, '※ BMI·체지방률 기준은 참고용이며 의학적 진단이 아니에요.')),
    }) }, `☠ ${st.name}`));
  }
  const goldEl = h('span');
  const heartEl = h('span');
  const stageEl = h('span');
  const gemEl = h('span');
  // 큰 숫자는 '1.2만'처럼 줄여서 (상단 칸이 넘치지 않게)
  const shortNum = (n) => (n >= 100000000 ? `${Math.floor(n / 10000000) / 10}억` : n >= 10000 ? `${Math.floor(n / 1000) / 10}만` : String(n));
  topRight.append(h('div', { class: 'pill px-box gold-pill wallet', onclick: () => { onShopClick(); openTab('shop'); } }, h('span', { class: 'w-cur' }, icon('coin_anim_f0', 2), goldEl), h('span', { class: 'w-cur' }, h('i', {}, '💗'), heartEl), h('span', { class: 'w-cur' }, h('i', {}, '💎'), gemEl)), h('div', { class: 'pill px-box small hud-sub hud-map' }, h('span', { class: 'hb-ico' }, '📍'), stageEl));

  let lastPortraitKey = '';
  // 홈 화면 위젯 값 (안드로이드). 오늘/이번 주 표시는 위젯 쪽에서 현재 날짜로 다시 계산해요
  function pushWidget(lookKey, delay) {
    syncWidget(() => {
      const st = s();
      const t = _dayIndex(dayKey());
      const done = [];
      for (let i = 0; i < 14; i++) { const k = keyOf(t - i); if (Object.keys(st.days?.[k]?.sp || {}).length) done.push(k); }
      const p = weekProgress();
      return {
        nick: st.nickname, lv: st.lv, reb: st.rebirths || 0, title: CLASSES[st.cls].titles[st.tier],
        hp: st.hp, hpMax: HP_MAX, xp: st.xp, xpNext: st.lv >= MAX_LV ? 0 : xpToNext(st.lv), gold: st.gold, dead: !!st.dead,
        streak: st.streak?.weeks || 0, shields: st.streak?.shields || 0,
        weekMon: p.days[0], weekDone: p.list.reduce((a, x) => a + Math.min(x.done, x.need), 0), weekNeed: p.list.reduce((a, x) => a + x.need, 0),
        done, rest: restDays(), last: st.lastWorkoutDay, grace: grace(),
      };
    }, () => {
      const st = s();
      const c = heroCanvas({ body: `${CLASSES[st.cls].body}_${st.gender}`, weapon: cosCache.weapon, tier: st.tier, auraKey: cosCache.aura, cls: st.cls, wscale: cosCache.wscale, pet: cosCache.pet?.pet, scale: 6, spread: obeseCache ? BODY.spread : 1 });
      // 투명 여백을 잘라내서 위젯 칸을 캐릭터가 꽉 채우게
      const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return c;
      const o = document.createElement('canvas'); o.width = x1 - x0 + 13; o.height = y1 - y0 + 13;
      o.getContext('2d').drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 6, 6, x1 - x0 + 1, y1 - y0 + 1);
      return o;
    }, lookKey, delay);
  }
  // 화면 값 쓰기: 값이 그대로면 DOM을 건드리지 않음 (0.3초마다 돌아도 다시 그리기·레이아웃 계산이 안 생기게)
  const setText = (el, v) => { const x = String(v); if (el._t !== x) { el._t = x; el.textContent = x; } };
  const setW = (el, w) => { if (el._w !== w) { el._w = w; el.style.width = w; } };
  let lastDeadKey = '';
  let lastWidgetKey = '';
  const widgetKeyOf = (st, look) => `${look}|${st.lv}|${st.xp}|${st.hp}|${st.gold}|${st.lastWorkoutDay}|${st.streak?.weeks}|${(st.workLog || []).length}|${dayKey()}`;
  function updateHud() {
    const st = s();
    const cls = CLASSES[st.cls];
    setText(gemEl, shortNum(st.gems || 0));
    const ob = isObese();
    obeseCache = ob;
    cosCache = cosmetics();
    const key = `${st.cls}${st.gender}${st.tier}${st.dead}${ob}${JSON.stringify(st.inv.equip)}`;
    paintStatus();
    if (key !== lastPortraitKey) {
      lastPortraitKey = key;
      clear(portrait).append(heroCanvas({ body: `${cls.body}_${st.gender}`, weapon: cosCache.weapon, tier: st.tier, auraKey: cosCache.aura, cls: st.cls, wscale: cosCache.wscale, pet: cosCache.pet?.pet, scale: 2, spread: ob ? BODY.spread : 1 }));
      portrait.classList.toggle('dead', st.dead);
    }
    if (widgetKeyOf(st, key) !== lastWidgetKey) { lastWidgetKey = widgetKeyOf(st, key); pushWidget(key); } // 위젯은 보이는 값이 바뀔 때만
    const ttl = st.ach?.title ? achById(st.ach.title)?.title : null;
    setText(nameEl, `Lv.${st.lv} ${st.rebirths ? `★${st.rebirths} ` : ''}${ttl ? `「${ttl}」` : ''}${st.nickname} · ${cls.titles[st.tier]}`);
    setW(hpFill, `${(st.hp / HP_MAX) * 100}%`);
    setText(hpText, `HP ${st.hp}/${HP_MAX}`);
    const need = xpToNext(st.lv);
    setW(xpFill, st.lv >= MAX_LV ? '100%' : `${(st.xp / need) * 100}%`);
    setText(xpText, st.lv >= MAX_LV ? (canRebirth() ? 'EXP MAX · 환생 가능!' : 'EXP MAX') : `EXP ${st.xp}/${need}`);
    setText(goldEl, shortNum(st.gold));
    setText(heartEl, shortNum(st.hearts || 0));
    setText(stageEl, st.boss ? '보스 사냥 중' : `${MAPS[st.field.map % MAPS.length].name} ${Math.floor(st.field.meters)}m`);
    advChip.classList.toggle('hidden', !canAdvance() && !canRebirth());
    setText(advChip, canAdvance() ? '★ 전직 가능!' : '★ 환생 가능!');
    bossBtn.classList.toggle('hidden', !!st.boss);
    updateBossPanel();

    const deadKey = `${st.dead && !st.boss}|${st.gold >= REVIVE_COST}`;
    if (deadKey === lastDeadKey) return; // 쓰러짐 안내는 상태가 바뀔 때만 다시 그림
    lastDeadKey = deadKey;
    clear(center);
    if (st.dead && !st.boss) {
      center.append(h('div', { class: 'dead-box px-box' },
        h('b', { class: 'red' }, '캐릭터가 쓰러졌어요…'),
        h('p', { class: 'small' }, '쓰러진 동안엔 경험치를 얻을 수 없고, 부활하지 않으면 하루가 지날 때마다 레벨이 1씩 떨어져요!'),
        h('button', { class: `btn ${st.gold >= REVIVE_COST ? 'primary' : ''}`, disabled: st.gold < REVIVE_COST, onclick: doRevive }, '부활 ', icon('coin_anim_f0', 2), ` ${REVIVE_COST}`),
        st.gold < REVIVE_COST && h('button', { class: 'btn primary', onclick: adRevive }, '📺 광고 보고 부활'),
        st.gold < REVIVE_COST && h('p', { class: 'small muted' }, '골드가 부족해도 짧은 광고를 보면 바로 일어날 수 있어요.'),
      ));
    }
  }
  const hudTimer = setInterval(updateHud, 300);

  let adBusy = false;
  async function adRevive() {
    if (adBusy || !s().dead) return; adBusy = true;
    try {
      if (!(await showRewardedAd('부활'))) return toast('광고를 끝까지 보면 부활할 수 있어요');
      if (revive(true)) { toast('부활했어요! 다시 모험을 떠나요.', 'good'); heroSay('comeback'); updateHud(); refreshTab(); }
    } finally { adBusy = false; }
  }
  function doRevive() {
    if (s().gold < REVIVE_COST) return adRevive();
    if (revive()) { toast('부활했어요! 다시 모험을 떠나요.', 'good'); updateHud(); refreshTab(); }
  }

  let advNotified = s().tier;
  function afterXp(r) {
    if (r?.levelUps) {
      toast(`레벨 업! Lv.${s().lv}`); sfx('levelup'); vib('level'); setTimeout(() => heroSay('levelup'), 900);
      if (canAdvance() && advNotified < tierForLevel(s().lv)) {
        advNotified = tierForLevel(s().lv);
        setTimeout(() => modal({
          title: '★ 전직 가능!',
          body: h('p', {}, `Lv.${JOB_LEVELS[s().tier + 1]} 달성! `, h('b', { class: 'gold' }, CLASSES[s().cls].titles[s().tier + 1]), '(으)로 전직할 수 있어요.'),
          actions: [{ label: '나중에', value: false }, { label: '전직하러 가기', value: true, kind: 'primary' }],
        }).then((v) => v && openTab('char')), 300);
      }
    }
  }

  // ── 운동/휴식 타이머 ─────────────────────────────────
  // 타이머 블록을 탭할 때만 동작 (필드 아무 데나 눌러서 세트가 잘못 세지던 문제 방지)
  //  대기 → [탭] 운동(세트) 시작 → [탭] 세트 완료 = 기록 + 휴식 시작 → 휴식 끝
  //   · 세트 시간을 정해둔 운동(예: 테니스 30분): 시간이 다 되면 자동으로 세트 완료 → 휴식. 휴식 끝나면 '탭해서 다음 세트'
  //   · 세트 시간이 없는 운동(예: 벤치프레스): 휴식이 끝나면 다음 세트 운동 시간이 자동으로 흐름 → 끝나면 탭 한 번
  const ws = () => (s().ws ||= { phase: 'idle', workStart: 0, workEnd: 0, restEnd: 0, doneAt: 0 });
  const restSec = () => s().timer?.sec ?? 120;
  const setMin = () => { const c = s().current; return c ? (s().setTime?.[exKey(c.sport, c.name)] || 0) : 0; };
  timerEl.addEventListener('click', async (e) => {
    if (e.target.closest('.ex-move')) return;
    const w = ws();
    // 운동을 안 고른 채로는 시작하지 않음 (기록이 안 남아서) → 먼저 고르게 하고, 고르면 바로 시작
    if (!s().current && (w.phase === 'idle' || w.phase === 'ready')) {
      toast('먼저 지금 하는 운동을 골라주세요');
      await openExercisePicker();
      if (s().current) startWork();
      return;
    }
    if (w.phase === 'idle' || w.phase === 'ready') return startWork();
    if (w.phase === 'rest') return toast('휴식 중이에요 · 아래 "휴식 건너뛰기"로 바로 다음 세트를 시작할 수 있어요');
    if (w.phase === 'work') {
      const el = Date.now() - w.workStart;
      if (el < 3000) return toast('방금 시작했어요 · 세트가 끝나면 다시 탭하세요');
      if (w.workEnd) {
        const ok = await modal({ title: '세트를 지금 끝낼까요?', body: h('p', {}, `정해둔 ${setMin()}분 중 `, h('b', {}, fmtRest(Math.round(el / 1000))), ' 했어요. 지금까지 한 만큼 기록하고 휴식을 시작해요.'), actions: [{ label: '계속하기', value: false }, { label: '세트 완료', value: true, kind: 'primary' }] });
        if (!ok) return;
      }
      completeSet(Date.now());
    }
  });
  function startWork(at = Date.now()) {
    const w = ws();
    if (w.phase === 'rest' || w.phase === 'ready') { onNextSetStart({ restSec: restSec(), skippedEarly: !!w.skipped }); }
    w.skipped = false;
    const m = setMin();
    w.phase = 'work'; w.workStart = at; w.workEnd = m ? at + m * 60000 : 0; w.restEnd = 0; w.doneAt = 0;
    cancelNotify([NOTI.REST]);
    if (document.hidden) scheduleTimerNotices();
    store.save(); updateRest();
  }
  function completeSet(at) {
    const w = ws();
    const cur = s().current;
    if (cur) {
      const v = curValues();
      // 시간을 재는 운동은 실제로 한 시간으로 기록 (분/초 칸)
      const secs = Math.max(1, Math.round((at - w.workStart) / 1000));
      for (const f of fieldsFor(cur.sport, cur.name)) { if (f.k === 'm') v.m = Math.max(1, Math.round(secs / 60)); if (f.k === 's') v.s = secs; }
      const e = logSet(cur.sport, cur.name, v);
      handleEvents(onSetLogged(e, { workSec: secs }));
      checkGoals();
      field.strike?.('세트 완료!'); // 운동 한 세트 = 용사의 강타
      heroSay('set');
      // 루틴 진행: 정한 세트를 다 하면 휴식 뒤 다음 운동으로 (마지막 운동이면 루틴 끝)
      const ri = routineItem();
      if (ri) {
        const r = s().routine; r.done += 1;
        const items = routineItems();
        if (r.done >= ri.sets) {
          if (r.idx + 1 < items.length) { w.advance = true; toast(`${cur.name} ${ri.sets}세트 완료! 휴식 뒤 → ${items[r.idx + 1].name}`, 'good'); }
          else {
            toast(`🎉 ${r.part} 루틴 완료! 수고했어요`, 'good'); sfx('levelup');
            field.celebrate?.(`${r.part} 루틴 완료!`, 1);
            vibCombo(); heroSay('routine');
            { const c = grantChest('timer', `${r.part} 루틴 완료`); if (c) setTimeout(async () => { await chestGot(c); maybeAskGoals('gym'); }, 1800); else setTimeout(() => maybeAskGoals('gym'), 1300); }
            s().routine = null; store.save();
            w.phase = 'idle'; w.workEnd = 0; w.restEnd = 0; w.doneAt = 0; w.advance = false;
            cancelNotify([NOTI.REST, NOTI.WORK_END]); updateRest();
            return;
          }
        } else {
          if (ri.per) { s().setInput[exKey(cur.sport, cur.name)] = setValsFor(ri, r.done); setRowKey = ''; } // 다음 세트 무게로 바꿔둠
          toast(`${cur.name} ${fmtSet(e.sport, e.ex, e.v)} · ${r.done}/${ri.sets}세트${ri.per ? ` → 다음 ${fmtSet(e.sport, e.ex, setValsFor(ri, r.done))}` : ''}`, 'good');
        }
      } else toast(`${cur.name} ${fmtSet(e.sport, e.ex, e.v)} 기록 · ${setsToday(cur.sport, cur.name).length}세트`, 'good');
      store.save();
    }
    w.phase = 'rest'; w.restEnd = at + restSec() * 1000; w.workEnd = 0;
    cancelNotify([NOTI.WORK_END]);
    if (document.hidden) scheduleTimerNotices();
    store.save(); updateRest();
  }
  function stopSession() {
    const w = ws();
    w.phase = 'idle'; w.workEnd = 0; w.restEnd = 0; w.doneAt = 0; w.advance = false;
    cancelNotify([NOTI.REST, NOTI.WORK_END]);
    store.save(); updateRest();
  }
  function skipRest() { const w = ws(); if (w.phase !== 'rest') return; w.skipped = true; w.restEnd = Date.now(); updateRest(); }
  function stopRest() { stopSession(); }
  function fmtRest(sec) { return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }
  let ctrlKey = '';
  function updateRest() {
    const on = s().timer?.on ?? true;
    const cardioBoss = s().boss?.mode === 'cardio'; // 헬스 유산소는 보스 칸이 시간을 잼
    restWrap.classList.toggle('hidden', !on || tab !== 'field' || cardioBoss);
    exBox.classList.toggle('hidden', tab !== 'field');
    const cur = s().current;
    exLabel.textContent = cur ? `${SPORTS[cur.sport]?.name || ''} · ${cur.name}` : '지금 하는 운동 선택';
    exBox.classList.toggle('empty', !cur);
    const n = cur ? setsToday(cur.sport, cur.name).length : 0;
    const ri = routineItem();
    if (ri) {
      const r = s().routine; const items = routineItems();
      const wsn = ws();
      exSets.textContent = wsn.advance ? `${r.part} ${r.idx + 1}/${items.length} · 다음 → ${items[r.idx + 1]?.name}` : `${r.part} 루틴 ${r.idx + 1}/${items.length} · ${Math.min(r.done + 1, ri.sets)}/${ri.sets}세트`;
    } else exSets.textContent = cur ? `오늘 ${n}세트` : '';
    paintSetRow();
    checkBrightness();
    if (!on) return;
    const w = ws(), nowT = Date.now();
    // 시간이 다 된 단계 넘기기 (앱이 꺼져 있던 동안 포함)
    if (w.phase === 'work' && w.workEnd && nowT >= w.workEnd) { if (nowT - w.workEnd < 5000) beep(); completeSet(w.workEnd); return; }
    if (w.phase === 'rest' && nowT >= w.restEnd) {
      if (nowT - w.restEnd < 5000) { beep(); vib('medium'); heroSay('rest'); } // 앱을 다시 열었을 때 한참 지난 건 조용히 넘김
      if (w.advance) { w.advance = false; advanceRoutine(); }
      // 휴식이 끝난 지 10분이 넘었으면(앱을 오래 내려둔 경우) 세트를 자동으로 시작하지 않고 멈춤
      if (nowT - w.restEnd > 10 * 60000) { w.phase = 'idle'; w.workEnd = 0; w.restEnd = 0; w.doneAt = 0; store.save(); toast('휴식이 끝난 지 오래돼서 타이머를 멈췄어요'); return; }
      // 기본: 휴식이 끝나면 다음 세트 시간이 바로 흐름. 설정에서 '0초에서 대기'를 켜면 탭할 때까지 기다림
      if (s().timer?.waitAtZero) { w.phase = 'ready'; w.doneAt = nowT; store.save(); }
      else startWork(w.restEnd);
      return;
    }
    const m = setMin();
    const workSec = w.phase === 'work' ? Math.floor((nowT - w.workStart) / 1000) : 0;
    const workTxt = m ? fmtRest(w.phase === 'work' ? Math.max(0, Math.ceil((w.workEnd - nowT) / 1000)) : m * 60) : fmtRest(workSec);
    const restLeft = w.phase === 'rest' ? Math.max(0, Math.ceil((w.restEnd - nowT) / 1000)) : restSec();
    if (w.phase === 'rest' && restLeft <= 5 && restLeft > 0 && restLeft !== w.lastTick) { w.lastTick = restLeft; sfx('tick'); }
    if (w.phase === 'work' && m && w.workEnd - nowT <= 5000 && w.workEnd > nowT) { const l = Math.ceil((w.workEnd - nowT) / 1000); if (l !== w.lastTick) { w.lastTick = l; sfx('tick'); } }
    workRow.textContent = `운동 ${workTxt}`;
    restRow.textContent = `휴식 ${fmtRest(restLeft)}`;
    workRow.classList.toggle('active', w.phase === 'work');
    restRow.classList.toggle('active', w.phase === 'rest');
    restRow.classList.toggle('warn', w.phase === 'rest' && restLeft <= 10);
    timerEl.querySelector('.tm-title').textContent = m ? `세트 ${m}분 · 휴식 ${fmtRest(restSec())}` : `휴식 ${fmtRest(restSec())}`;
    timerEl.classList.toggle('running', w.phase === 'work' || w.phase === 'rest');
    const ready = w.phase === 'ready' || (w.doneAt && nowT - w.doneAt < 4000);
    tmHint.textContent = w.phase === 'idle' ? '여기를 탭 → 세트 시작'
      : w.phase === 'ready' ? '휴식 끝! 탭 → 다음 세트 시작'
      : w.phase === 'work' ? (m ? '시간이 다 되면 자동 기록 · 탭하면 일찍 끝내기' : '세트가 끝나면 여기를 탭')
      : '휴식 중… 끝나면 알려줘요';
    timerEl.classList.toggle('ready', !!ready);
    const key = `${w.phase}|${s().routine ? `${s().routine.part}${s().routine.idx}` : ''}`;
    if (key !== ctrlKey) {
      ctrlKey = key; clear(tmCtrl);
      if (w.phase === 'rest') tmCtrl.append(h('button', { class: 'btn sm', onclick: skipRest }, '휴식 건너뛰기'));
      if (routineItem() && routineItems().length > s().routine.idx + 1) tmCtrl.append(h('button', { class: 'btn sm', onclick: () => { const ww = ws(); ww.advance = false; advanceRoutine(); store.save(); } }, '다음 운동 ▶'));
      if (w.phase !== 'idle') tmCtrl.append(h('button', { class: 'btn sm', onclick: async () => { const ok = await modal({ title: '운동 타이머를 멈출까요?', body: '이미 기록한 세트는 그대로 남아요.', actions: [{ label: '취소', value: false }, { label: '멈추기', value: true, kind: 'danger' }] }); if (ok) stopSession(); } }, '■ 그만'));
    }
  }
  // 타이머 끝 소리: 앱을 보고 있을 땐 앱이 직접 울리고, 화면을 끄거나 나가 있을 때만 시스템 알림을 예약
  //  (전에는 둘 다 울려서, 알림음 설정과 상관없이 앱의 삐삐빅이 같이 들렸음)
  function beep() {
    try { navigator.vibrate?.([300, 120, 300, 120, 500]); } catch {}
    if (sound.noti === 'pixel') previewDotAlert();
    else if (sound.noti === 'default') notifyNow(NOTI.REST, '⏱ 타이머 끝!', '다음 단계로 넘어가요');
  }
  // 앱을 내렸을 때 잠금화면에 떠 있는 타이머 알림 + 버튼 ([세트 완료] / [휴식 건너뛰기])
  function timerOngoing() {
    const w = ws(); const cur = s().current;
    if (!cur || (w.phase !== 'work' && w.phase !== 'rest')) return cancelNotify([NOTI.TIMER]);
    const ri = routineItem(); const r = s().routine;
    const prog = ri ? ` · ${Math.min(r.done + 1, ri.sets)}/${ri.sets}세트` : ` · 오늘 ${setsToday(cur.sport, cur.name).length}세트`;
    const hm = (ms) => new Date(ms).toTimeString().slice(0, 5);
    if (w.phase === 'work') notifyOngoing(NOTI.TIMER, `💪 ${cur.name}${prog}`, `${hm(w.workStart)}부터 세트 진행 중 · 끝나면 [세트 완료]`, 'TIMER_WORK');
    else notifyOngoing(NOTI.TIMER, `😮‍💨 휴식 중 · ${hm(w.restEnd)}에 끝나요`, `다음: ${ri && w.advance ? routineItems()[r.idx + 1]?.name : cur.name}${prog}`, 'TIMER_REST');
  }
  function scheduleTimerNotices() {
    const w = ws(); const nowT = Date.now();
    cancelNotify([NOTI.REST, NOTI.WORK_END]);
    if (w.phase === 'work' && w.workEnd > nowT) {
      notifyAt(NOTI.WORK_END, w.workEnd, '세트 시간 끝!', `${setMin()}분 세트를 마쳤어요. 앱을 열면 기록되고 ${fmtRest(restSec())} 휴식이 시작돼요.`);
      notifyAt(NOTI.REST, w.workEnd + restSec() * 1000, '휴식 끝! 다음 세트 시작', `${fmtRest(restSec())} 휴식이 끝났어요. 💪`);
    }
    if (w.phase === 'rest' && w.restEnd > nowT) notifyAt(NOTI.REST, w.restEnd, '휴식 끝! 다음 세트 시작', `${fmtRest(restSec())} 휴식이 끝났어요. 💪`);
  }

  // 배경 밝기에 맞춰 글자색 (맵 테마 정보 사용 — 캔버스 픽셀을 읽으면 느려져서 쓰지 않음)
  function checkBrightness() { timerEl.classList.toggle('on-light', field.isLight()); }
  const restTimer = setInterval(updateRest, 200);
  const brightTimer = setInterval(checkBrightness, 2000);
  setTimeout(() => checkBrightness(), 0);

  // ── 헬스 루틴 ──  s().routines[부위] = [{ name, v: {w, r}, sets }], s().routine = { part, idx, done }
  const routineItems = () => { const r = s().routine; return r ? (s().routines[r.part] || []) : []; };
  const setValsFor = (it, idx) => ({ ...(it.per?.[idx] || it.per?.[it.per.length - 1] || it.v) }); // 세트별 값이 있으면 그 세트 값
  function routineItem() {
    const r = s().routine; const cur = s().current;
    if (!r || !cur) return null;
    const it = routineItems()[r.idx];
    return it && cur.sport === 'gym' && cur.name === it.name ? it : null;
  }
  function advanceRoutine() {
    const r = s().routine; if (!r) return;
    const items = routineItems();
    if (r.idx + 1 >= items.length) return;
    r.idx += 1; r.done = 0;
    const it = items[r.idx];
    s().current = { sport: 'gym', name: it.name };
    s().setInput[exKey('gym', it.name)] = setValsFor(it, 0);
    setRowKey = '';
    toast(`다음 운동: ${it.name} ${fmtSet('gym', it.name, setValsFor(it, 0))} · ${it.sets}세트`, 'good');
    store.save();
  }

  // 현재 운동의 입력값 (없으면 지난 기록 → 기본값)
  function curValues() {
    const cur = s().current;
    if (!cur) return {};
    const key = exKey(cur.sport, cur.name);
    const saved = s().setInput[key];
    const fs = fieldsFor(cur.sport, cur.name);
    if (saved && fs.every((f) => saved[f.k] != null)) return Object.fromEntries(fs.map((f) => [f.k, saved[f.k]])); // 예전 단위로 저장된 값은 무시
    const last = lastSession(cur.sport, cur.name);
    const v = {};
    for (const f of fs) v[f.k] = last ? last.sets[last.sets.length - 1].v[f.k] ?? f.def : f.def;
    return v;
  }
  function paintSetRow() {
    const cur = s().current;
    const key = cur ? `${exKey(cur.sport, cur.name)}|${JSON.stringify(curValues())}|${s().boss?.mode || ""}` : '';
    if (key === setRowKey) return;
    setRowKey = key;
    clear(setRow);
    if (!cur) return;
    const vals = curValues();
    for (const f of fieldsFor(cur.sport, cur.name)) {
      if (f.k === 'm' && isCardioEx(cur.sport, cur.name)) { setRow.append(h('div', { class: 'mini-step px-box timed' }, h('span', { class: 'u' }, s().boss?.mode === 'cardio' ? '⏱ 유산소 시간은 위 보스 칸에서 재요' : '💗 운동 고르기 → 유산소에서 시간을 정하면 보스와 싸워요'))); continue; }
      if (f.k === 'm' || f.k === 's') { setRow.append(h('div', { class: 'mini-step px-box timed' }, h('span', { class: 'u' }, `⏱ ${f.unit === '초' ? '버틴 시간' : '운동 시간'}은 아래 타이머로 자동 기록`))); continue; }
      const set = (nv) => {
        vals[f.k] = Math.max(0, Math.round(nv * 100) / 100);
        s().setInput[exKey(cur.sport, cur.name)] = { ...vals };
        const ri = routineItem(); if (ri) { if (ri.per) ri.per[Math.min(s().routine.done, ri.per.length - 1)] = { ...vals }; else ri.v = { ...vals }; } // 루틴 값도 같이 (다음에 불러올 때 이 값)
        store.save();
        setRowKey = ''; paintSetRow();
      };
      setRow.append(h('div', { class: 'mini-step px-box' },
        h('button', { onclick: () => set(vals[f.k] - f.step) }, '−'),
        h('input', { type: 'number', inputmode: 'decimal', value: vals[f.k], onchange: (e) => { const n = parseFloat(e.target.value); if (!isNaN(n)) set(n); } }),
        h('span', { class: 'u' }, f.unit),
        h('button', { onclick: () => set(vals[f.k] + f.step) }, '+')));
    }
  }
  // 📜 기록 보기: 지금 운동의 최고·지난번 + 오늘 한 운동 전부를 종목·운동별로 (기록 탭처럼)
  function groupedSets(list) {
    const m = new Map(); // 처음 한 순서대로
    for (const e of [...list].sort((a, b) => a.t - b.t)) { const k = exKey(e.sport, e.ex); if (!m.has(k)) m.set(k, []); m.get(k).push(e); }
    return [...m.values()].map((sets) => h('div', { class: 'grp' },
      h('b', { class: 'small' }, `${SPORTS[sets[0].sport]?.name || ''} · ${sets[0].ex}`, h('span', { class: 'muted' }, ` ${sets.length}세트`)),
      h('div', { class: 'set-chips' }, sets.map((e, i) => h('span', { class: 'set-chip' }, `${i + 1}. ${fmtSet(e.sport, e.ex, e.v)}`)))));
  }
  async function openLastRecord() {
    const cur = s().current;
    const log = s().workLog;
    const today = dayKey();
    const todayAll = log.filter((e) => e.day === today);
    const sport = cur?.sport || todayAll[0]?.sport;
    const prevDay = sport ? log.find((e) => e.sport === sport && e.day < today)?.day : null; // 그 종목을 한 지난 날
    const prevAll = prevDay ? log.filter((e) => e.day === prevDay && e.sport === sport) : [];
    const last = cur ? lastSession(cur.sport, cur.name) : null;
    const all = cur ? log.filter((e) => e.sport === cur.sport && e.ex === cur.name) : [];
    const f0 = cur ? fieldsFor(cur.sport, cur.name)[0] : null;
    const best = all.reduce((b, e) => (!b || (e.v[f0.k] || 0) > (b.v[f0.k] || 0) ? e : b), null);
    const v = await modal({
      title: cur ? `📜 ${cur.name} 기록` : '📜 오늘 기록', wide: true,
      body: h('div', { class: 'rec-modal' },
        cur && h('p', { class: 'small muted' }, `${cur.name}: 총 ${new Set(all.map((e) => e.day)).size}일 · ${all.length}세트`),
        best && h('p', {}, '최고 기록: ', h('b', { class: 'gold' }, fmtSet(best.sport, best.ex, best.v)), h('span', { class: 'muted small' }, ` (${best.day.slice(5).replace('-', '/')})`)),
        h('label', {}, `오늘 한 운동 (${todayAll.filter((e) => !e.v?.tag).length}세트)`),
        todayAll.length ? groupedSets(todayAll) : h('p', { class: 'small muted' }, '아직 없어요.'),
        h('label', {}, prevDay ? `지난 ${SPORTS[sport]?.name || ''} (${prevDay.slice(5).replace('-', '/')})` : '지난번'),
        prevAll.length ? groupedSets(prevAll) : h('p', { class: 'small muted' }, '이전 기록이 없어요.'),
      ),
      actions: [
        { label: '닫기', value: false },
        ...(last ? [{ label: `${cur.name} 지난번 값 불러오기`, value: 'last', kind: 'primary' }] : []),
      ],
    });
    if (v === 'last' && last) {
      s().setInput[exKey(cur.sport, cur.name)] = { ...last.sets[last.sets.length - 1].v };
      store.save(); setRowKey = ''; paintSetRow();
      toast(`불러옴: ${fmtSet(cur.sport, cur.name, last.sets[last.sets.length - 1].v)}`);
    }
  }

  // ── 지금 하는 운동 고르기 ──
  //  헬스: 부위(가슴·등·어깨·하체·팔·복근·유산소) → 운동을 눌러 루틴에 담고 무게·횟수·세트 지정 → '루틴 시작'
  //        유산소는 운동 + 시간 → 유산소 보스 (시간만 잼, 처치하면 💗)
  //  다른 종목: 운동 하나 고르기 (예전과 같음)
  // opt.sport: 미션에서 열 때 그 종목 탭으로 (예: 헬스 미션 → 헬스, 지금 운동이 러닝이어도)
  async function openExercisePicker(opt = {}) {
    const st = s();
    const ids = Object.keys(st.sports);
    let chosen = st.current ? { ...st.current } : null;
    let sport = opt.sport && ids.includes(opt.sport) ? opt.sport : chosen?.sport && ids.includes(chosen.sport) ? chosen.sport : (ids.includes('gym') ? 'gym' : ids[0]);
    let part = (opt.sport === 'gym' && st.ui?.gymPart) || st.routine?.part || (chosen?.sport === 'gym' ? gymPartOf(chosen.name) : null) || st.ui?.gymPart || '가슴';
    const drafts = {}; // 부위별로 고치는 중인 루틴 (저장된 루틴 복사본)
    const draft = (p) => (drafts[p] ||= (st.routines[p] || []).map((x) => ({ ...x, v: { ...x.v }, per: x.per ? x.per.map((y) => ({ ...y })) : null })));
    let cardio = isCardioEx('gym', chosen?.name) ? chosen.name : null;
    let cardioMin = 30;
    let focusIdx = -1; // 다시 그린 뒤 루틴 칸에서 이 운동이 보이게 스크롤
    let openIdx = -1; // 루틴에서 펼쳐서 고치는 중인 운동 (나머지는 한 줄 요약)
    const cats = (sp) => Object.entries(exGroups(sp)).filter(([g, l]) => l.length || g === '기타').map(([g]) => g);
    let cat = chosen?.sport === sport && sport !== 'gym' ? groupOf(sport, chosen.name) : null; // 헬스 말고 다른 종목의 분류 탭
    st.routinePresets ||= {};
    const body = h('div', { class: 'ex-picker' });
    const top = h('div', { class: 'ex-head' }), list = h('div', { class: 'ex-scroll' });
    let scrollKey = '';
    const exOf = (p) => exGroups('gym')[p] || [];
    const defV = (name) => {
      const saved = st.setInput[exKey('gym', name)]; const fs = fieldsFor('gym', name);
      const last = lastSession('gym', name);
      return Object.fromEntries(fs.filter((f) => f.k !== 'm').map((f) => [f.k, saved?.[f.k] ?? last?.sets[last.sets.length - 1].v[f.k] ?? f.def]));
    };
    const fmtV = (it) => {
      const fs = fieldsFor('gym', it.name).filter((f) => f.k !== 'm');
      const one = (v) => fs.map((f) => `${v[f.k] ?? f.def}${f.unit}`).join('×');
      if (it.per) { // 세트별: 무게 범위로 짧게 (40~60kg×3세트)
        const ws = it.per.map((v) => v.w ?? 0); const lo = Math.min(...ws), hi = Math.max(...ws);
        return `${lo === hi ? lo : `${lo}~${hi}`}kg×${it.per.length}세트`;
      }
      return `${one(it.v)}×${it.sets}세트`;
    };
    // ── 손잡이(≡)를 잡고 끌어서 순서 바꾸기. 루틴 칸 위/아래 끝으로 가면 자동 스크롤 ──
    function startDrag(e, from) {
      e.preventDefault(); e.stopPropagation();
      const box = e.currentTarget.closest('.routine'); if (!box) return;
      const rows = [...box.children]; const row = rows[from];
      const grip = e.currentTarget; try { grip.setPointerCapture(e.pointerId); } catch {}
      const mark = h('div', { class: 'r-drop' }); box.append(mark);
      const startY = e.clientY, startScroll = box.scrollTop;
      // 끌기 시작할 때의 스크롤 한계·이동 범위를 고정 (끄는 줄이 칸을 늘려서 끝없이 스크롤되던 문제 방지)
      const maxScroll = Math.max(0, box.scrollHeight - box.clientHeight);
      const minDy = -row.offsetTop, maxDy = box.scrollHeight - row.offsetTop - row.offsetHeight;
      let y = e.clientY, to = from, raf = 0;
      row.classList.add('dragging'); vib('light');
      const place = () => {
        const dy = Math.max(minDy, Math.min(maxDy, y - startY + box.scrollTop - startScroll));
        row.style.transform = `translateY(${dy}px)`;
        const others = rows.filter((r) => r !== row);
        to = others.filter((r) => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 < y; }).length;
        const ref = others[to] || null;
        const br = box.getBoundingClientRect();
        const lineY = ref ? ref.getBoundingClientRect().top : others[others.length - 1].getBoundingClientRect().bottom;
        mark.style.top = `${lineY - br.top + box.scrollTop - 2}px`;
      };
      const tick = () => { // 끝에 닿아 있으면 계속 스크롤
        if (maxScroll > 0) { // 스크롤할 게 있을 때만, 칸 끝 가까이(또는 바깥)에 손가락이 있을 때
          const br = box.getBoundingClientRect(); const edge = Math.min(28, br.height / 5);
          const d = y < br.top + edge ? -Math.min(8, Math.ceil((br.top + edge - y) / 4)) : y > br.bottom - edge ? Math.min(8, Math.ceil((y - (br.bottom - edge)) / 4)) : 0;
          const next = Math.max(0, Math.min(maxScroll, box.scrollTop + d));
          if (next !== box.scrollTop) { box.scrollTop = next; place(); }
        }
        raf = requestAnimationFrame(tick);
      };
      const move = (ev) => { y = ev.clientY; place(); };
      const end = () => {
        cancelAnimationFrame(raf);
        grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
        const items = draft(part);
        if (to !== from) {
          const openObj = openIdx >= 0 ? items[openIdx] : null;
          items.splice(to, 0, items.splice(from, 1)[0]);
          openIdx = openObj ? items.indexOf(openObj) : -1;
          vib('medium');
        }
        focusIdx = to; paint();
      };
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
      place(); raf = requestAnimationFrame(tick);
    }
    function routineEditor() {
      const items = draft(part);
      if (!items.length) return h('p', { class: 'small muted r-empty' }, '아래에서 운동을 누르면 순서대로 담겨요. 저장해둔 루틴은 오른쪽 위 「불러오기」로.');
      return h('div', { class: 'routine' }, items.map((it, i) => {
        const open = openIdx === i;
        const fs = fieldsFor('gym', it.name).filter((f) => f.k !== 'm');
        const num = (val, step, unit, on) => h('span', { class: 'r-num' },
          h('button', { onclick: () => { on(Math.max(0, Math.round((val - step) * 100) / 100)); paint(); } }, '−'),
          h('b', {}, `${val}${unit}`),
          h('button', { onclick: () => { on(Math.round((val + step) * 100) / 100); paint(); } }, '+'));
        const resize = () => { if (it.per) { while (it.per.length < it.sets) it.per.push({ ...(it.per[it.per.length - 1] || it.v) }); it.per.length = it.sets; } };
        const line = h('div', { class: 'r-line', onclick: () => { openIdx = open ? -1 : i; focusIdx = i; paint(); } },
          items.length > 1 && h('span', { class: 'r-grip', title: '끌어서 순서 바꾸기', onpointerdown: (e) => startDrag(e, i), onclick: (e) => e.stopPropagation() }, '≡'),
          h('b', { class: 'r-name' }, `${i + 1}. ${it.name}`),
          !open && h('span', { class: 'r-sum' }, fmtV(it)),
          h('span', { class: 'r-ops' },
            h('button', { class: open ? 'on' : '', onclick: (e) => { e.stopPropagation(); openIdx = open ? -1 : i; focusIdx = i; paint(); } }, open ? '접기' : '✎'),
            h('button', { onclick: (e) => { e.stopPropagation(); items.splice(i, 1); if (openIdx >= items.length) openIdx = -1; paint(); } }, '✕')));
        if (!open) return h('div', { class: 'r-item compact' }, line);
        return h('div', { class: 'r-item open px-box' }, line,
          h('div', { class: 'r-ops r-ops2' },
            fs.some((f) => f.k === 'w') && h('button', { class: it.per ? 'on' : '', onclick: () => { it.per = it.per ? null : Array.from({ length: it.sets }, () => ({ ...it.v })); paint(); } }, it.per ? '세트별 ✓' : '세트별 무게'),
            ),
          it.per
            // 세트마다 무게·횟수를 다르게 (예: 40kg×12 → 50kg×10 → 60kg×8)
            ? h('div', {}, h('div', { class: 'r-vals' }, num(it.sets, 1, '세트', (v) => { it.sets = Math.max(1, Math.min(10, v)); resize(); })),
              ...it.per.map((pv, si) => h('div', { class: 'r-vals r-set' }, h('span', { class: 'small muted' }, `${si + 1}세트`),
                ...fs.map((f) => num(pv[f.k] ?? f.def, f.step, f.unit, (v) => { pv[f.k] = v; })))))
            : h('div', { class: 'r-vals' },
              ...fs.map((f) => num(it.v[f.k] ?? f.def, f.step, f.unit, (v) => { it.v[f.k] = v; })),
              num(it.sets, 1, '세트', (v) => { it.sets = Math.max(1, v); })));
      }));
    }
    // ── 저장해둔 루틴 (부위별 여러 개: 가슴 A, 가슴 B …) ──
    const copyItems = (items) => items.map((x) => ({ ...x, v: { ...x.v }, per: x.per ? x.per.map((y) => ({ ...y })) : null }));
    async function savePreset() {
      const items = draft(part);
      if (!items.length) return toast('담긴 운동이 없어요');
      const list = (st.routinePresets[part] ||= []);
      const input = h('input', { class: 'input', maxlength: 12, value: `${part} ${String.fromCharCode(65 + Math.min(list.length, 25))}`, placeholder: '루틴 이름' });
      const ok = await modal({ title: '루틴 저장', body: h('div', {}, h('p', { class: 'small muted' }, `${items.map((x) => x.name).join(', ')}`), input),
        actions: [{ label: '취소', value: false }, { label: '저장', value: true, kind: 'primary' }] });
      const name = input.value.trim();
      if (!ok || !name) return;
      const same = list.findIndex((x) => x.name === name);
      const rec = { name, items: copyItems(items) };
      if (same >= 0) list[same] = rec; else list.push(rec);
      store.save(); toast(same >= 0 ? `「${name}」 덮어썼어요` : `「${name}」 저장했어요`, 'good');
    }
    async function loadPreset() {
      const list = (st.routinePresets[part] ||= []);
      if (!list.length) return toast(`저장된 ${part} 루틴이 없어요. 운동을 담고 「저장」을 눌러보세요`);
      const box = h('div', { class: 'preset-list' });
      let close;
      const paintL = () => { clear(box); if (!list.length) box.append(h('p', { class: 'small muted' }, '저장된 루틴이 없어요'));
        list.forEach((pr, i) => box.append(h('div', { class: 'preset px-box', onclick: () => { drafts[part] = copyItems(pr.items); openIdx = -1; paint(); toast(`「${pr.name}」 불러왔어요`); close?.(); } },
          h('div', {}, h('b', {}, pr.name), h('div', { class: 'small muted' }, pr.items.map((x) => x.name).join(' · '))),
          h('button', { class: 'btn sm', onclick: (e) => { e.stopPropagation(); list.splice(i, 1); store.save(); paintL(); } }, '삭제')))); };
      paintL();
      modal({ title: `${part} 루틴 불러오기`, body: box, actions: [{ label: '닫기', value: false }] });
      close = () => box.closest('.modal-wrap')?.querySelector('.modal-actions .btn')?.click(); // '닫기'를 눌러 정상 종료
    }
    function paint() {
      // 위(종목·부위 탭)는 고정, 아래 목록만 스크롤. 같은 탭에서 다시 그릴 땐 스크롤 위치 유지
      const key = `${sport}|${part}`; const same = key === scrollKey; scrollKey = key;
      const keep = same ? [...body.querySelectorAll('.ex-chipbox, .routine')].map((el) => el.scrollTop) : [];
      clear(top); clear(list); clear(body); body.append(top, list);
      paintInner();
      body.querySelectorAll('.ex-chipbox, .routine').forEach((el, i) => { el.scrollTop = keep[i] || 0; });
      if (focusIdx >= 0) {
        const r = body.querySelector('.routine'), it = r?.children[focusIdx];
        if (r && it) { const top = it.getBoundingClientRect().top - r.getBoundingClientRect().top + r.scrollTop, bot = top + it.offsetHeight; if (bot > r.scrollTop + r.clientHeight) r.scrollTop = bot - r.clientHeight; else if (top < r.scrollTop) r.scrollTop = top; }
        focusIdx = -1;
      }
    }
    function paintInner() {
      // 모든 종목 같은 구조: [종목 탭] → [분류 탭] → 목록 칸
      if (ids.length > 1) top.append(h('div', { class: 'sport-tabs' }, ids.map((id) => h('button', { class: sport === id ? 'on' : '', onclick: () => { sport = id; openIdx = -1; paint(); } }, SPORTS[id].name))));
      if (sport !== 'gym') {
        const cs = cats(sport);
        if (!cs.includes(cat)) cat = chosen?.sport === sport ? groupOf(sport, chosen.name) : cs[0];
        top.append(h('div', { class: 'chips part-tabs' }, cs.map((g) => h('button', { class: `chip ${cat === g ? 'on' : ''}`, onclick: () => { cat = g; paint(); } }, g))));
        list.append(
          h('label', {}, `${cat} (하나 골라주세요)`),
          exHint(sport),
          h('div', { class: 'ex-chipbox' }, h('div', { class: 'chips' }, (exGroups(sport)[cat] || []).map((name) => {
            const n = setsToday(sport, name).length;
            return exChip(sport, name, { on: chosen?.sport === sport && chosen?.name === name, badge: n ? ` (${n})` : '', onPick: () => { chosen = { sport, name }; paint(); }, onRemoved: (nm) => { if (chosen?.name === nm) chosen = null; paint(); } });
          }))),
          customAdder(sport, { group: cat, fixedGroup: true, onAdded: (v) => { chosen = { sport, name: v }; paint(); } }));
        return;
      }
      // 헬스: 부위 탭
      top.append(h('div', { class: 'chips part-tabs' }, GYM_PART_LIST.map((p) => h('button', { class: `chip ${part === p ? 'on' : ''}`, onclick: () => { part = p; openIdx = -1; st.ui ||= {}; st.ui.gymPart = p; paint(); } }, p, draft(p).length && p !== '유산소' ? ` (${draft(p).length})` : ''))));
      const adder = () => customAdder('gym', { group: part, fixedGroup: true, onAdded: (v) => { if (part === '유산소') cardio = v; else { draft(part).push({ name: v, v: defV(v), sets: 3 }); focusIdx = draft(part).length - 1; } paint(); } });
      if (part === '유산소') {
        list.append(
          h('p', { class: 'small muted' }, '유산소를 고르면 유산소 보스와 싸워요. 위치 대신 시간만 재고, 시간을 다 채워 보스를 잡으면 💗를 받아요.'),
          exHint('gym'),
          h('div', { class: 'ex-chipbox' }, h('div', { class: 'chips' }, exOf(part).map((name) => exChip('gym', name, { on: cardio === name, onPick: () => { cardio = name; paint(); }, onRemoved: (n) => { if (cardio === n) cardio = null; paint(); } })))),
          adder(),
          !!cardio && h('div', {},
            h('label', {}, `${cardio} 시간 = 보스를 잡을 시간`),
            h('div', { class: 'chips' }, [10, 15, 20, 30, 45, 60].map((m) => h('button', { class: `chip ${cardioMin === m ? 'on' : ''}`, onclick: () => { cardioMin = m; paint(); } }, `${m}분`))),
            h('p', { class: 'small gold' }, `끝까지 하면 💗+${cardioHearts(cardioMin)} · +${Math.round(cardioMin * BOSS.xpPerMin * (1 + BOSS.clearBonus))}XP · +${bossGold(cardioMin)}G`),
            isDone('gym.cardio') && h('p', { class: 'small red' }, '오늘은 이미 유산소 보스를 잡았어요. (기록만 남기려면 기록 탭에서 추가하세요)')),
        );
        return;
      }
      const inRoutine = new Set(draft(part).map((x) => x.name));
      list.append(
        h('div', { class: 'r-head' }, h('label', {}, `${part} 루틴`),
          h('span', { class: 'r-head-ops' },
            h('button', { class: 'btn sm', onclick: () => loadPreset() }, `📂 불러오기${(st.routinePresets[part] || []).length ? ` (${st.routinePresets[part].length})` : ''}`),
            h('button', { class: 'btn sm', onclick: () => savePreset() }, '💾 저장'))),
        routineEditor(),
        h('label', {}, `${part} 운동 (누르면 루틴에 추가/빼기)`),
        exHint('gym'),
        h('div', { class: 'ex-chipbox' }, h('div', { class: 'chips' }, exOf(part).map((name) => {
          const n = setsToday('gym', name).length;
          return exChip('gym', name, { on: inRoutine.has(name), badge: n ? ` (${n})` : '', onPick: () => {
            const items = draft(part); const i = items.findIndex((x) => x.name === name);
            if (i >= 0) items.splice(i, 1); else { items.push({ name, v: defV(name), sets: 3 }); focusIdx = items.length - 1; }
            paint();
          }, onRemoved: (nm) => { const items = draft(part); const i = items.findIndex((x) => x.name === nm); if (i >= 0) items.splice(i, 1); paint(); } });
        }))),
        adder(),
      );
    }
    // 창 높이를 연 순간의 화면 기준으로 고정 (키보드가 올라와 화면이 줄어도 안 찌그러지게)
    body.style.height = `${Math.min(540, Math.round(window.innerHeight * 0.88 - 110))}px`;
    paint();
    const isGym = () => sport === 'gym';
    const ok = await modal({ title: '지금 하는 운동', body, wide: true, cls: 'ex-modal', actions: [
      { label: '해제', value: 'clear' }, { label: '취소', value: false }, { label: '시작', value: true, kind: 'primary' }] });
    if (ok === 'clear') { st.current = null; st.routine = null; store.save(); updateRest(); return; }
    if (!ok) return;
    // 헬스 유산소 → 유산소 보스
    if (isGym() && part === '유산소') {
      if (!cardio) return toast('유산소 운동을 골라주세요');
      if (st.boss) return toast('이미 보스 사냥 중이에요. 먼저 정산해 주세요');
      if (raidUI.inRaid()) return toast('레이드 중에는 보스 사냥을 할 수 없어요', 'bad');
      if (isDone('gym.cardio')) return toast('오늘은 이미 유산소 보스를 잡았어요');
      stopTimerFor(cardio);
      st.current = { sport: 'gym', name: cardio }; st.routine = null;
      await ensureNotifyPermission();
      bossStartCardio(cardio, cardioMin);
      scheduleEndNotice();
      syncBgm(); store.save(); updateHud(); updateRest();
      toast(`${cardio} ${cardioMin}분 · 유산소 보스 사냥 시작!`, 'good'); heroSay('bossStart'); vib('medium');
      return;
    }
    if (isGym()) {
      // 담아둔 다른 부위 루틴도 저장 (다음에 그 부위를 누르면 그대로 불러옴)
      for (const [p, items] of Object.entries(drafts)) st.routines[p] = items;
      const items = st.routines[part] || [];
      if (!items.length) return toast('루틴에 운동을 하나 이상 담아주세요');
      const same = st.routine?.part === part && st.routine.idx < items.length;
      const idx = same ? st.routine.idx : 0;
      const it = items[idx];
      stopTimerFor(it.name);
      st.routine = { part, idx, done: same ? Math.min(st.routine.done, it.sets - 1) : 0 };
      st.current = { sport: 'gym', name: it.name };
      st.setInput[exKey('gym', it.name)] = setValsFor(it, st.routine.done);
      store.save(); setRowKey = ''; updateRest();
      toast(`${part} 루틴 ${same ? '이어서' : '시작'}: ${it.name} ${fmtSet('gym', it.name, setValsFor(it, st.routine.done))} · ${it.sets}세트 (총 ${items.length}개)`, 'good');
      return;
    }
    if (!chosen || chosen.sport !== sport) return toast('운동을 골라주세요');
    stopTimerFor(chosen.name, chosen.sport);
    st.current = chosen; st.routine = null;
    store.save(); setRowKey = ''; updateRest();
    const last = lastSession(chosen.sport, chosen.name);
    toast(last ? `지난 기록 불러옴 (${last.day.slice(5).replace('-', '/')}): ${fmtSet(chosen.sport, chosen.name, last.sets[last.sets.length - 1].v)} · ${last.sets.length}세트` : `${chosen.name} 시작!`);
  }
  // 타이머가 도는 중에 다른 운동으로 바꾸면: 하던 세트는 '바꾸기 전 운동'으로 기록하고 타이머는 멈춤
  function stopTimerFor(name, sport = 'gym') {
    const st = s(); const prev = st.current;
    const changed = !prev || prev.sport !== sport || prev.name !== name;
    if (changed && prev && st.ws && st.ws.phase !== 'idle') {
      const wasWork = st.ws.phase === 'work';
      if (wasWork && Date.now() - st.ws.workStart >= 3000) completeSet(Date.now());
      stopSession();
      toast(wasWork ? `${prev.name} 세트를 기록하고 타이머를 멈췄어요` : '운동을 바꿔서 타이머를 멈췄어요');
    }
  }

  async function openTimerDialog() {
    const t = s().timer || (s().timer = { sec: 120, on: true });
    const cur = s().current;
    const key = cur ? exKey(cur.sport, cur.name) : null;
    let sec = t.sec;
    let sm = key ? (s().setTime?.[key] || 0) : 0;
    const body = h('div', {});
    const paint = () => {
      clear(body);
      body.append(
        h('p', { class: 'small muted' }, '화면 아래 타이머를 탭하면 세트가 시작되고, 다시 탭하면 세트 완료(기록) + 휴식이 시작돼요.'),
        h('label', {}, '세트 사이 휴식'),
        h('div', { class: 'chips' }, [30, 45, 60, 90, 120, 150, 180, 240].map((v) => h('button', { class: `chip ${sec === v ? 'on' : ''}`, onclick: () => { sec = v; paint(); } }, fmtRest(v)))),
        stepper({ value: sec, step: 5, min: 5, unit: '초', onchange: (v) => { sec = v; } }),
        h('label', {}, cur ? `한 세트 시간 — ${cur.name}` : '한 세트 시간'),
        cur ? h('div', {},
          h('div', { class: 'chips' }, [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60].map((v) => h('button', { class: `chip ${sm === v ? 'on' : ''}`, onclick: () => { sm = v; paint(); } }, v ? `${v}분` : '정하지 않음'))),
          h('p', { class: 'small muted' }, sm ? `세트마다 ${sm}분을 세다가 다 되면 자동으로 기록하고 휴식을 시작해요.` : '세트 시간을 재기만 해요. 세트가 끝나면 타이머를 탭하세요.'))
          : h('p', { class: 'small muted' }, '위에서 "지금 하는 운동"을 고르면 운동마다 세트 시간을 정할 수 있어요 (예: 테니스 30분).'),
        h('label', {}, '휴식이 끝나면'),
        h('div', { class: 'chips' }, [[false, '바로 다음 세트 시작'], [true, '0초에서 대기']].map(([v, l]) => h('button', { class: `chip ${!!t.waitAtZero === v ? 'on' : ''}`, onclick: () => { t.waitAtZero = v; paint(); } }, l))),
        h('p', { class: 'small muted' }, t.waitAtZero ? '휴식이 끝나면 0초에서 멈춰 기다려요. 타이머를 탭하면 다음 세트가 시작돼요.' : '휴식이 끝나면 다음 세트 시간이 자동으로 흘러요. 세트가 끝나면 타이머만 탭하면 돼요.'),
        h('label', {}, '화면 표시'),
        h('div', { class: 'chips' }, [[true, '켜기'], [false, '끄기']].map(([v, l]) => h('button', { class: `chip ${t.on === v ? 'on' : ''}`, onclick: () => { t.on = v; paint(); } }, l))),
        h('p', { class: 'small muted' }, '끝나기 5초 전부터 째깍, 끝나면 진동·소리·알림으로 알려줘요. 화면을 꺼도 알림이 와요.'),
      );
    };
    paint();
    const ok = await modal({ title: '⏱ 운동 · 휴식 타이머', body, wide: true, cls: 'sec-modal', actions: [{ label: '취소', value: false }, { label: '저장', value: true, kind: 'primary' }] });
    if (!ok) return;
    t.sec = Math.max(5, Math.round(sec));
    if (key) { s().setTime ||= {}; if (sm) s().setTime[key] = sm; else delete s().setTime[key]; }
    store.save();
    updateRest();
    toast(`휴식 ${fmtRest(t.sec)}${key && sm ? ` · ${cur.name} 세트 ${sm}분` : ''}`);
  }

  // ── 보스 도전 ───────────────────────────────────────
  const bossTitle = h('b', { class: 'boss-name' });
  const bossHpFill = h('i'); const bossHpText = h('span');
  const bossTime = h('div', { class: 'boss-time' });
  const bossLoc = h('div', { class: 'small boss-loc' });
  // 보스 칸 접기: 접으면 이름·HP·남은 양 한 줄만
  const bossFold = h('button', { class: 'boss-fold', title: '접기/펴기', onclick: (e) => { e.stopPropagation(); s().ui ||= {}; s().ui.bossFolded = !s().ui.bossFolded; store.save(); updateBossPanel(); } });
  const bossMini = h('div', { class: 'boss-mini small' });
  bossPanel.append(h('div', { class: 'px-box boss-box' },
    h('div', { class: 'row space' }, h('div', { class: 'row', style: { gap: '6px' } }, bossFold, bossTitle), h('span', { class: 'small muted', id: 'boss-sport' })),
    bossMini,
    h('div', { class: 'bar boss' }, bossHpFill, bossHpText),
    bossTime, bossLoc,
    h('div', { class: 'row' },
      h('button', { class: 'btn primary grow', onclick: () => finishBoss(false) }, '보스 사냥 종료 (정산)'),
      h('button', { class: 'btn', onclick: () => finishBoss(true) }, '나가기'),
    ),
  ));
  function updateBossPanel() {
    const b = s().boss;
    bossPanel.classList.toggle('hidden', !b);
    if (!b) return;
    const folded = !!s().ui?.bossFolded;
    bossPanel.classList.toggle('folded', folded);
    setText(bossFold, folded ? '▼' : '▲');
    const prog = bossProgress();
    setText(bossMini, `HP ${Math.ceil((1 - prog) * 100)}% · ${b.mode === 'move' && b.goal.type === 'dist' ? `${(b.distM / 1000).toFixed(2)}/${b.goal.km}km` : `남은 ${mmss(Math.max(0, (b.mode === 'move' ? b.goal.min : b.durationMin) * 60000 - bossCreditedMs()))}`}`);
    const cred = bossCreditedMs();
    const done = prog >= 1;
    const bossKey = b.bossId || bandForLevel(s().lv).boss;
    setText(bossTitle, `${done ? '☠ ' : ''}${bossInfo(bossKey)?.name || BOSS_NAMES[bossKey] || '보스'}${done ? ' 처치!' : ''}`);
    const move = b.mode === 'move';
    const cardio = b.mode === 'cardio';
    bossPanel.querySelector('#boss-sport').textContent = move ? `${SPORTS[b.sport].name} · ${b.goal.type === 'time' ? `${b.goal.min}분` : `${b.goal.km}km`} 목표` : cardio ? `헬스 유산소 · ${b.ex} ${b.durationMin}분` : `${SPORTS[b.sport].name} · ${b.place.name}`;
    bossHpFill.style.width = `${(1 - prog) * 100}%`;
    setText(bossHpText, `보스 HP ${Math.ceil((1 - prog) * 100)}%`);
    const p = bossPreview();
    let status;
    if (move && b.goal.type === 'dist') status = done ? '목표 거리 달성! 종료를 눌러 정산하세요' : `${(b.distM / 1000).toFixed(2)} / ${b.goal.km}km`;
    else { const left = Math.max(0, (move ? b.goal.min : b.durationMin) * 60000 - cred); status = left > 0 ? `남은 시간 ${mmss(left)}` : '시간 종료! 종료 버튼을 눌러 정산하세요'; }
    clear(bossTime).append(
      h('span', {}, status),
      h('span', { class: 'gold' }, ` · ${move ? '달린 시간' : cardio ? '운동' : '인정'} ${mmss(cred)}${move && b.goal.type === 'time' ? ` · ${(b.distM / 1000).toFixed(2)}km` : ''} · 예상 +${p.xp}XP`),
    );
    const last = b.track[0];
    if (move) {
      bossLoc.className = `small boss-loc ${b.lastInside ? 'muted' : 'red'}`;
      bossLoc.textContent = b.lastInside
        ? `🏃 기록 중${last?.kmh != null ? ` (${last.kmh}km/h)` : ''} · 화면을 꺼도 계속 기록돼요`
        : `⏸ ${BOSS.pauseGraceSec / 60}분 넘게 멈춰 있어요. 멈춘 시간은 빠져요. 다 달렸다면 종료를 눌러주세요.`;
      return;
    }
    if (cardio) { bossLoc.className = 'small boss-loc muted'; bossLoc.textContent = `🏋 ${b.ex} 중 · 위치 없이 시간만 재요 · 다 채우면 💗`; return; }
    bossLoc.className = `small boss-loc ${b.lastInside ? 'muted' : 'red'}`;
    bossLoc.textContent = b.lastInside
      ? `📍 장소 안${last?.d != null ? ` (${last.d}m)` : ''} · 화면을 꺼도 계속 기록돼요`
      : '⚠ 장소를 벗어났어요! 벗어난 시간은 인정되지 않아요. 운동이 끝났다면 종료를 눌러주세요.';
  }

  async function openBossDialog() {
    if (raidUI.inRaid()) return toast('레이드 중에는 보스 사냥을 할 수 없어요', 'bad');
    const st = s();
    const sports = Object.keys(st.sports);
    if (!sports.length) return modal({ title: '보스 도전', body: '설정에서 운동 종목을 먼저 추가해주세요.' });
    const isMove = (id) => !SPORTS[id].place; // 러닝처럼 장소가 없는 종목
    let sel = sports.find((id) => !isDone(`${id}.boss`) && (isMove(id) || st.sports[id].place)) || sports[0];
    let dur = 60, goalType = 'time', moveMin = 30, km = 5;
    const body = h('div', {});
    const paint = () => {
      clear(body);
      const sp = st.sports[sel];
      const move = isMove(sel);
      const chip = (id) => {
        const x = st.sports[id];
        const needPlace = !isMove(id) && !x.place;
        const needHc = isMove(id) && !s().hc?.on;
        return h('button', {
          class: `chip ${sel === id ? 'on' : ''}`, disabled: isDone(`${id}.boss`),
          onclick: async () => {
            sel = id;
            if (needPlace) { const p = await pickPlace(id, null); if (p) { x.place = p; resetArrival(id); store.save(); startArrivalWatch(); toast(`${SPORTS[id].name} 장소를 등록했어요`, 'good'); } }
            if (needHc) await hcConnectFlow();
            paint();
          },
        }, `${SPORTS[id].name}${isDone(`${id}.boss`) ? '(오늘 완료)' : needPlace ? '(장소 등록하기)' : needHc ? '(헬스 커넥트 연결하기)' : ''}`);
      };
      const kids = [
        h('p', { class: 'small muted' }, move
          ? '달리는 동안 보스와 싸워요. 목표 시간이나 거리를 채우면 보스가 쓰러지고, 끝나면 경험치를 정산해요. 화면을 꺼도 GPS로 기록돼요.'
          : '운동하는 동안 보스와 싸워요. 장소 안에 있는 시간만큼 보스에게 데미지가 들어가고, 끝나면 경험치를 정산해요.'),
        h('label', {}, '종목'),
        h('div', { class: 'chips' }, sports.map(chip)),
      ];
      if (move && !s().hc?.on) kids.push(h('p', { class: 'small red' }, `${SPORTS[sel].name} 보스는 헬스 커넥트를 연결해야 도전할 수 있어요. 위 버튼을 눌러 연결하세요. (끝날 때 삼성 헬스·워치의 러닝 기록으로 거리를 확인해요)`));
      if (!move) {
        kids.push(sp.place
          ? h('p', { class: 'small' }, `📍 ${sp.place.name} (반경 ${ATTEND_RADIUS_M}m) `, h('button', { class: 'btn sm', onclick: async () => { const p = await pickPlace(sel, sp.place); if (p) { sp.place = p; store.save(); paint(); } } }, '변경'))
          : h('p', { class: 'small red' }, `${SPORTS[sel].name} 장소가 없어요. 위 버튼을 눌러 등록하면 보스에 도전할 수 있어요.`));
        const preview = Math.round(dur * BOSS.xpPerMin * (1 + BOSS.clearBonus));
        kids.push(
          h('label', {}, '운동할 시간 = 보스를 잡을 시간'),
          h('div', { class: 'chips' }, BOSS.durations.map((m) => h('button', { class: `chip ${dur === m ? 'on' : ''}`, onclick: () => { dur = m; paint(); } }, `${m}분`))),
          h('p', { class: 'small gold' }, `끝까지 하면 최대 +${preview}XP · +${bossGold(dur)}G · 체력 +${BOSS.hp}`),
          h('p', { class: 'small muted' }, `${BOSS.minMinutes}분 미만은 인정되지 않아요. 설정 시간의 90% 이상 채우면 보스 처치 보너스 +${BOSS.clearBonus * 100}%.`));
      } else {
        const estMin = goalType === 'time' ? moveMin : Math.round(km * 6.5); // 거리 목표는 1km 6분 30초로 대략 계산
        kids.push(
          h('label', {}, '목표'),
          h('div', { class: 'chips' }, [['time', '시간으로'], ['dist', '거리로']].map(([v, l]) => h('button', { class: `chip ${goalType === v ? 'on' : ''}`, onclick: () => { goalType = v; paint(); } }, l))),
          goalType === 'time'
            ? h('div', { class: 'chips' }, BOSS.moveDurations.map((m) => h('button', { class: `chip ${moveMin === m ? 'on' : ''}`, onclick: () => { moveMin = m; paint(); } }, `${m}분`)))
            : h('div', { class: 'chips' }, BOSS.moveKm.map((k) => h('button', { class: `chip ${km === k ? 'on' : ''}`, onclick: () => { km = k; paint(); } }, `${k}km`))),
          h('p', { class: 'small gold' }, goalType === 'time'
            ? `끝까지 달리면 +${Math.round(moveMin * BOSS.xpPerMin * (1 + BOSS.clearBonus))}XP · +${bossGold(moveMin)}G · 체력 +${BOSS.hp}`
            : `${km}km 달리면 보스 처치! 달린 시간만큼 XP·골드 (예: ${estMin}분이면 +${Math.round(estMin * (1 + BOSS.clearBonus))}XP · +${bossGold(estMin)}G)`),
          h('p', { class: 'small muted' }, `달린 시간만 인정돼요 (${BOSS.pauseGraceSec / 60}분 넘게 멈추면 그동안은 빠져요). 차·자전거처럼 시속 ${BOSS.maxKmh}km보다 빠른 구간은 거리에서 빠져요. ${BOSS.minMinutes}분 미만은 보상 없음, 목표의 90% 이상이면 처치 보너스 +${BOSS.clearBonus * 100}%.`));
      }
      const goal = move ? (goalType === 'time' ? { type: 'time', min: moveMin } : { type: 'dist', km }) : { type: 'time', min: dur };
      const bi = bossFor(sel, goal); const rec = s().dex.bosses[bi.id];
      kids.push(h('div', { class: 'boss-preview px-box' }, h('div', { class: 'boss-face' }, rec ? bossFace(bi.id, 2) : h('span', { class: 'dex-q' }, '?')),
        h('div', {}, h('b', {}, `이번 상대: ${rec ? bi.name : '??? (처음 만나는 보스)'}`),
          h('p', { class: 'small muted' }, rec ? `${rec.kills}번 쓰러뜨렸어요 · 처치하면 ${Math.round(BOSS_DROP_CHANCE_TXT * 100)}% 확률로 상자` : `처음 쓰러뜨리면 +${BOSS_FIRST_GOLD}G + 보스 상자 확정!`),
          h('p', { class: 'small muted' }, '종목·시간(러닝은 거리)마다 보스가 달라요.'))));
      body.append(...kids);
    };
    paint();
    const go = await modal({ title: '☠ 보스 도전', body, wide: true, actions: [{ label: '취소', value: false }, { label: '시작', value: true, kind: 'primary' }] });
    if (!go) return;
    if (isDone(`${sel}.boss`)) return toast('이 종목은 오늘 이미 보스를 잡았어요');
    if (isMove(sel)) {
      if (!s().hc?.on) return toast('헬스 커넥트를 먼저 연결해주세요');
      await ensureNotifyPermission();
      bossStartMove(sel, goalType === 'time' ? { type: 'time', min: moveMin } : { type: 'dist', km });
      syncBgm();
      await startTracking();
      closeSheet(); updateHud();
      toast('보스 사냥 시작! 달려요!', 'good'); heroSay('bossStart'); vib('medium');
      return;
    }
    const sp = st.sports[sel];
    if (!sp.place) return toast('장소를 먼저 등록해주세요');
    fakePlace = sp.place;
    const r = await checkAt(sp.place);
    if (!r) return;
    if (!r.ok) return modal({ title: '보스에게 닿지 않아요', body: h('p', {}, `${sp.place.name}에서 약 `, h('b', {}, `${r.dist}m`), ` 떨어져 있어요. (${r.allow}m 안에서 시작할 수 있어요)`) });
    await ensureNotifyPermission();
    (st.bossPref ||= {})[sel] = dur;
    bossStart(sel, dur, r);
    syncBgm();
    scheduleEndNotice();
    await startTracking();
    closeSheet();
    updateHud();
    toast('보스 사냥 시작! 운동 화이팅!', 'good'); heroSay('bossStart'); vib('medium');
  }

  const cardioHearts = (min) => Math.max(1, Math.min(HEART.perWorkoutMax, Math.floor(min / 10) * HEART.perTenMin));
  // ── 장소 도착 → 보스 사냥 바로 시작 ──
  async function askArriveBoss(id) {
    const st = s(); const sp = st.sports[id];
    if (!sp?.place || st.boss || isDone(`${id}.boss`)) return;
    let dur = st.bossPref?.[id] || 60;
    const body = h('div', {});
    const paint = () => { clear(body); body.append(
      h('p', {}, `${sp.place.name}에 도착했어요! ${SPORTS[id].name} 보스 사냥을 시작할까요?`),
      h('label', {}, '운동할 시간 = 보스를 잡을 시간'),
      h('div', { class: 'chips' }, BOSS.durations.map((d) => h('button', { class: `chip ${dur === d ? 'on' : ''}`, onclick: () => { dur = d; paint(); } }, `${d}분`))),
      h('p', { class: 'small muted' }, '운동이 끝나고 장소를 떠나면 알아서 정산해요. 폰을 안 봐도 돼요.')); };
    paint();
    const ok = await modal({ title: '⚔ 보스 사냥', body, actions: [{ label: '오늘은 안 해요', value: false }, { label: '시작', value: true, kind: 'primary' }] });
    if (ok) quickStartBoss(id, dur); else if (ok === false) skipArrivalToday(id);
  }
  async function quickStartBoss(id, dur) {
    const st = s(); const sp = st.sports[id];
    if (!sp?.place || st.boss || raidUI.inRaid()) return;
    if (isDone(`${id}.boss`)) return toast('오늘은 이미 이 종목 보스를 잡았어요');
    dur = dur || st.bossPref?.[id] || 60;
    fakePlace = sp.place;
    const r = await checkAt(sp.place);
    if (!r) return;
    if (!r.ok) return toast(`${sp.place.name}에서 ${r.dist}m 떨어져 있어요. 장소 안에서 시작할 수 있어요`, 'bad');
    (st.bossPref ||= {})[id] = dur;
    bossStart(id, dur, r);
    syncBgm(); scheduleEndNotice(); await startTracking();
    tab = 'field'; refreshTab(); updateHud();
    toast(`${SPORTS[id].name} 보스 사냥 시작! 끝나고 떠나면 자동 정산`, 'good'); heroSay('bossStart'); vib('medium');
  }

  // ── 분류별 운동 칩 + 직접 추가 (모든 종목 공통) ──
  // 직접 추가한 운동은 점선 칩 · 꾹 누르면 삭제 (지난 기록은 그대로 남아요)
  function exChip(sport, name, { on, onPick, badge, onRemoved }) {
    const custom = isCustomEx(sport, name);
    let timer = null, fired = false;
    const cancel = () => { clearTimeout(timer); timer = null; };
    const btn = h('button', { class: `chip ${on ? 'on' : ''} ${custom ? 'custom' : ''}`, onclick: () => { if (fired) { fired = false; return; } onPick?.(name); } }, name, badge || '');
    if (custom) {
      btn.addEventListener('pointerdown', () => { fired = false; cancel(); timer = setTimeout(async () => {
        fired = true; timer = null; navigator.vibrate?.(30);
        const ok = await modal({ title: '운동 삭제', body: h('div', {}, h('p', {}, h('b', {}, name), ' 을(를) 목록에서 뺄까요?'), h('p', { class: 'small muted' }, '이미 남긴 기록은 지워지지 않아요.')),
          actions: [{ label: '취소', value: false }, { label: '삭제', value: true, kind: 'danger' }] });
        if (!ok) return;
        removeCustomEx(s().customEx, sport, name);
        if (sport === 'gym') for (const p of Object.keys(s().routines || {})) s().routines[p] = (s().routines[p] || []).filter((x) => x.name !== name);
        store.save(); toast(`${name} 삭제했어요`);
        onRemoved?.(name);
      }, 550); });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, cancel);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    return btn;
  }
  const exHint = (sport) => Object.values(exGroups(sport)).flat().some((n) => isCustomEx(sport, n))
    ? h('p', { class: 'small muted ex-hint' }, '점선 칸은 직접 추가한 운동이에요 · 꾹 누르면 삭제') : null;
  function groupedChips(sport, { isOn, onPick, badge, onRemoved } = {}) {
    const groups = exGroups(sport);
    return h('div', { class: 'ex-groups' }, exHint(sport), Object.entries(groups).filter(([, list]) => list.length).map(([g, list]) => h('div', { class: 'ex-group' },
      h('div', { class: 'small muted ex-g' }, g),
      h('div', { class: 'chips' }, list.map((name) => exChip(sport, name, { on: isOn?.(name), onPick, badge: badge?.(name), onRemoved }))))));
  }
  function customAdder(sport, { group, onAdded, fixedGroup = false, asButton = false } = {}) {
    // asButton: 운동 선택 창 안에서는 입력칸 대신 버튼 → 위쪽에 뜨는 작은 창에서 입력 (키보드가 올라와도 큰 창이 안 밀리게)
    if (asButton) return h('button', { class: 'btn sm ex-add-btn', onclick: async () => {
      const inner = customAdder(sport, { group, fixedGroup, onAdded: (v, g) => { onAdded?.(v, g); inner.closest('.modal-wrap')?.querySelector('.modal-actions .btn')?.click(); } });
      setTimeout(() => inner.querySelector('input')?.focus(), 60);
      await modal({ title: `직접 추가 · ${fixedGroup ? group : SPORTS[sport].name}`, body: inner, cls: 'top-modal', actions: [{ label: '닫기', value: false }] });
    } }, '＋ 목록에 없는 운동 직접 추가');
    const gs = groupList(sport).filter((g) => !(sport === 'gym' && g === '유산소' && !fixedGroup));
    let g = group && groupList(sport).includes(group) ? group : '기타';
    const input = h('input', { class: 'input', placeholder: '직접 추가 (운동 이름)', maxlength: 16 });
    const chipsBox = h('div', { class: 'chips add-g' });
    const paintG = () => { clear(chipsBox); if (fixedGroup) return; chipsBox.append(h('span', { class: 'small muted' }, '분류'), ...gs.map((x) => h('button', { class: `chip sm ${g === x ? 'on' : ''}`, onclick: () => { g = x; paintG(); } }, x))); };
    paintG();
    const add = () => {
      const v = input.value.trim(); if (!v) return;
      addCustomEx(s().customEx, sport, g, v); store.save();
      toast(`${v} → ${SPORTS[sport].name} · ${g}에 추가했어요`, 'good');
      onAdded?.(v, g);
    };
    return h('div', { class: 'custom-add px-box' }, chipsBox, h('div', { class: 'row' }, input, h('button', { class: 'btn sm', onclick: add }, '추가')));
  }

  // 러닝 보스: 그 시간 동안 헬스 커넥트에 기록된 러닝이 있으면, GPS보다 길 때 그 거리·시간으로 인정
  async function hcAdjustRun(b) {
    if (b.mode !== 'move') return null;
    const r = await hcRunBetween(b.startAt, now());
    let note = null;
    if (r?.found) {
      if (r.km * 1000 > b.distM) b.distM = r.km * 1000;
      if (r.min * 60000 > b.insideMs) { b.insideMs = r.min * 60000; b.lastT = now(); b.lastMoveAt = now(); }
      note = `💗 헬스 커넥트 러닝 기록 확인: ${r.km.toFixed(2)}km · ${r.min}분`;
    } else if (r) note = '헬스 커넥트에 이 시간의 러닝 기록은 아직 없어요 (GPS 기록으로 정산). 삼성 헬스에서 운동 기록을 저장한 뒤 정산하면 반영돼요.';
    store.save();
    return note;
  }
  let finishing = false, settling = false; // 정산 창이 두 번 뜨거나 정산이 겹치지 않게
  async function finishBoss(isExit) {
    const b = s().boss;
    if (!b || finishing || settling) return;
    finishing = true;
    try { await finishBossInner(isExit, b); } finally { finishing = false; }
  }
  async function finishBossInner(isExit, b) {
    const hcNote = await hcAdjustRun(b);
    const p = bossPreview();
    const ok = await modal({
      title: isExit ? '보스 사냥에서 나갈까요?' : '보스 사냥 종료',
      body: h('div', {},
        b.mode === 'move'
          ? h('p', {}, `달린 시간: `, h('b', {}, `${p.min}분`), ' · 거리: ', h('b', {}, `${p.km}km`))
          : b.mode === 'cardio' ? h('p', {}, `${b.ex}: `, h('b', {}, `${p.min}분`), p.cleared ? h('span', { class: 'gold' }, ` · 💗+${cardioHearts(p.counted)}`) : h('span', { class: 'small muted' }, ' (시간을 다 채우면 💗)'))
          : h('p', {}, `장소 안에서 보낸 시간: `, h('b', {}, `${p.min}분`)),
        hcNote && h('p', { class: 'small muted' }, hcNote),
        p.counted ? h('p', { class: 'gold' }, `정산: +${p.xp}XP · +${p.gold}G${p.cleared ? ' · 보스 처치 보너스!' : ''}`)
          : h('p', { class: 'red' }, `${BOSS.minMinutes}분 미만이라 보상이 없어요.`),
        isExit && h('p', { class: 'small muted' }, '나가면 지금까지 기록으로 정산하고 보스 사냥이 끝나요.'),
        !isExit && b.mode !== 'cardio' && h('p', { class: 'small muted' }, b.mode === 'move' ? '목표를 채우거나 10분 넘게 멈춰 있으면 알아서 정산돼요.' : '장소를 떠나거나 시간이 다 되면 알아서 정산돼요.'),
      ),
      actions: [{ label: '계속 싸우기', value: false }, { label: '정산하기', value: true, kind: 'primary' }],
    });
    if (!ok) return;
    await settleBoss({});
  }
  // 정산 (직접 누르거나, 장소를 떠나거나 목표를 채워 자동으로)
  const AUTO_REASON = { left: '장소를 떠나서', time: '시간이 다 돼서', goal: '목표를 채워서', idle: '10분 넘게 멈춰 있어서' };
  async function settleBoss(o) {
    if (settling) return;
    settling = true;
    try { await settleBossInner(o); } finally { settling = false; }
  }
  async function settleBossInner({ auto = false, reason = '' }) {
    const b = s().boss;
    if (!b) return;
    await stopTracking();
    cancelBossNotices();
    if (auto) await hcAdjustRun(b);
    const startAt = b.startAt, endAt = now();
    const bossId = b.bossId || bandForLevel(s().lv).boss, sport = b.sport, isRun = b.mode === 'move';
    const cardioEx = b.mode === 'cardio' ? b.ex : null;
    const placeName = b.place?.name;
    const res = bossFinish();
    // 헬스 유산소: 한 시간을 기록으로 남기고, 보스를 잡았으면 💗
    if (cardioEx && res.counted) {
      const e = logSet('gym', cardioEx, { m: res.counted });
      handleEvents(onSetLogged(e, {}));
      if (res.cleared) { const n = cardioHearts(res.counted); addHearts(n, `헬스 유산소 ${cardioEx} ${res.counted}분`); toast(`💗 +${n} (${cardioEx} ${res.counted}분)`, 'good'); }
    }
    syncBgm();
    if (auto) {
      notifyNow(NOTI.AUTO_END, `⚔ 보스 사냥 자동 정산 (${AUTO_REASON[reason] || '끝나서'})`,
        res.counted ? `+${res.gained}XP · +${res.gold}G${res.cleared ? ' · 보스 처치!' : ''} · 앱을 열어 오늘 한 운동을 남겨보세요` : `${BOSS.minMinutes}분 미만이라 보상은 없어요`);
      toast(`보스 사냥 자동 정산 (${AUTO_REASON[reason] || ''})`, 'good');
    }
    if (res.counted) {
      if (!auto) toast(`보스 사냥 정산! +${res.gained}XP +${res.gold}G`, 'good');
      afterXp(res);
      const evs = [markDay(sport, { boss: res.cleared ? 1 : 0, min: res.counted, km: isRun ? res.km || 0 : 0 })];
      markBy(dayKey(startAt), cardioEx ? 'cardio' : sport, { boss: res.cleared ? 1 : 0, min: res.counted, km: isRun ? res.km || 0 : 0 });
      if (!cardioEx) { addSession({ sport, min: res.counted, km: isRun ? res.km || 0 : 0, src: isRun ? 'gps' : 'place', t: startAt }); setTimeout(() => maybeAskGoals(sport), 1500); }
      if (isRun && res.km) s().stats.runKm = (s().stats.runKm || 0) + res.km;
      handleEvents(evs);
      store.save();
    }
    updateHud(); refreshTab();
    startArrivalWatch();
    // 운동 후 기록: 수영·테니스·배드민턴·러닝 (헬스는 세트로 이미 기록됨)
    if (res.counted && sport !== 'gym') await workoutRecap(sport, { startAt, endAt, min: res.counted, km: res.km, placeName });
    if (res.counted && res.cleared) {
      heroSay('bossWin'); vib('level');
      const d = onBossCleared(bossId, res, { run: isRun });
      await bossRewardModal(bossId, d);
      store.save();
    }
    // 보물상자: 헬스장 위치로 확인된 운동·GPS 러닝은 '인증', 유산소(시간만)는 '타이머'
    if (res.counted) {
      const grade = cardioEx ? 'timer' : isRun ? ((res.km || 0) >= 0.3 ? 'verified' : 'timer') : 'verified';
      const c = grantChest(grade, `${SPORTS[sport]?.name || ''} 보스 사냥`);
      if (c) await chestGot(c); else toast(`오늘 보물상자는 다 받았어요 (${CHEST_DAILY_MAX}/${CHEST_DAILY_MAX}) · 내일 또 받을 수 있어요`);
    }
  }

  // ── 보물상자 ──
  function chestIcon(tier, scale = 4, open = 0) {
    const c = icon(`chest_full_open_anim_f${open}`, scale);
    c.style.filter = CHEST_TIERS[tier].filter;
    return c;
  }
  async function chestGot(c) {
    vib('success'); sfx('coin');
    if (await openChestModal(c.id, c) === 'next') await openChestsMenu();
  }
  // 상자를 직접 두드려서 연다. 좋은 상자일수록 여러 번 두드려야 하고(2번마다 색이 한 단계 오름), 여는 연출도 화려해짐
  const CHEST_TAPS = [1, 3, 5, 7];
  async function openChestModal(id, got = null) {
    const c = (s().chests || []).find((x) => x.id === id); if (!c) return;
    let res = null, shown = 0, opened = false, taps = 0, fx = null, btn = null, box = null, nextBtn = null;
    const sprite = h('span', { class: 'chest-sprite' });
    const stage = h('div', { class: 'chest-stage' }, sprite);
    const label = h('p', { class: 'chest-name' });
    const hint = h('p', { class: 'small muted chest-hint' }, '상자를 터치해서 열어요!');
    const info = (x) => h('div', { class: 'chest-info small muted' },
      h('p', {}, `${x.why} 보상`),
      h('p', {}, `${GRADE_NAME[x.grade]}${x.streak > 1 ? ` · 🔥 ${x.streak}일 연속` : ''}${got ? ` · 오늘 ${chestsToday()}/${CHEST_DAILY_MAX}개` : ''}`),
      (s().chests || []).length > 1 ? h('p', {}, `쌓인 상자 ${(s().chests || []).length}개`) : null);
    // 보상 칸은 높이 고정: 열기 전엔 상자 정보, 연 뒤엔 보상 → 등급과 상관없이 창 크기가 같음
    const reward = h('div', { class: 'chest-slot' }, info(c));
    const skipBtn = h('button', { class: 'btn sm chest-skip', onclick: () => skip() }, '연출 건너뛰기 ⏩');
    const paint = () => {
      clear(sprite); sprite.append(chestIcon(shown, 6, opened ? 2 : 0));
      stage.style.setProperty('--glow', CHEST_TIERS[shown].glow);
      stage.className = `chest-stage tier${shown}${opened ? ' opened' : ''}`;
      label.textContent = CHEST_TIERS[shown].name; label.style.color = CHEST_TIERS[shown].color;
    };
    const jolt = (amp) => { stage.style.setProperty('--amp', `${amp}deg`); stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake'); };
    const doOpen = (quick = false) => {
      opened = true; shown = res.tier; paint(); skipBtn.style.visibility = 'hidden';
      const T = CHEST_TIERS[res.tier];
      const left = (s().chests || []).length;
      if (nextBtn && left) { nextBtn.style.display = ''; nextBtn.textContent = `다음 상자 열기 (${left}개 남음)`; }
      if (btn) btn.textContent = '확인';
      if (quick) { // 건너뛰기: 연출 없이 결과만
        sfx('coin'); vib('light');
        hint.textContent = ''; showReward(0); return;
      }
      fx?.open(res.tier, T.color, T.glow);
      if (res.tier >= 2 && box) { box.classList.remove('mshake', 'big'); void box.offsetWidth; box.classList.add('mshake'); if (res.tier >= 3) box.classList.add('big'); }
      vib(res.tier >= 2 ? 'level' : 'medium'); sfx(res.tier >= 1 ? 'levelup' : 'coin');
      if (res.tier >= 3) setTimeout(() => sfx('levelup', {}), 650);
      hint.textContent = ['', '반짝반짝!', '황금빛이 쏟아진다!', '★ 전설 등장 ★'][res.tier];
      hint.className = `small chest-hint ${res.tier >= 2 ? 'gold' : ''}`;
      showReward([150, 300, 500, 900][res.tier]);
      if (res.tier === 3) field.celebrate?.('전설 상자!', 3);
      heroSay(res.tier >= 2 ? 'pr' : 'set');
    };
    const showReward = (delay) => {
      setTimeout(() => {
        clear(reward);
        reward.append(h('div', { class: 'chest-rewards pop-in' },
          h('div', { class: 'chest-chips' },
            h('span', { class: 'chip gold' }, `🪙 +${res.gold}G`),
            res.hearts ? h('span', { class: 'chip' }, `💗 +${res.hearts}`) : null,
            res.gems ? h('span', { class: 'chip' }, `💎 +${res.gems}`) : null,
            ...res.potions.map((p) => h('span', { class: 'chip' }, `🧪 ${p.name}`))),
          res.item ? h('div', { class: 'chest-item px-box' }, h('span', { class: 'ci-pic' }, shopPreview(res.item)), h('div', {}, h('b', { class: 'gold' }, res.item.name), h('div', { class: 'small muted' }, '획득! 상점에서 장착하세요'))) : null));
      }, delay);
    };
    const roll = () => { if (!res) { res = openChest(id); if (res) { updateHud(); paintNav(); } } return res; };
    const skip = () => { if (opened || !roll()) return; doOpen(true); };
    const tap = () => {
      if (opened) return;
      if (!roll()) return;
      taps++;
      const need = CHEST_TAPS[res.tier];
      if (taps >= need) { jolt(14); return doOpen(); }
      const T = CHEST_TIERS[shown];
      if (taps % 2 === 0) { // 한 단계 업그레이드
        shown++; paint(); jolt(12); stage.classList.add('up');
        const N = CHEST_TIERS[shown]; fx?.upgrade(N.color, N.glow);
        vib(shown >= 2 ? 'heavy' : 'medium'); sfx(shown >= 2 ? 'levelup' : 'good');
        hint.textContent = shown === 3 ? '전설…?!' : shown === 2 ? '황금빛이…!' : '어? 상자가 바뀐다…!';
      } else { // 덜컹: 틈으로 빛이 샌다
        jolt(5 + taps * 1.5); fx?.tap(taps / need, T.glow);
        vib('light'); sfx('hit');
        hint.textContent = taps === 1 ? '덜컹! 뭔가 들어있다…' : '조금만 더!';
      }
    };
    stage.addEventListener('click', tap);
    paint();
    const p = modal({ title: got ? '🎁 보물상자 획득!' : '🎁 보물상자', wide: true, cls: 'chest-modal', body: h('div', { class: 'center' }, stage, label, hint, skipBtn, reward),
      actions: [{ label: '나중에 열기', value: true }, { label: '다음 상자', value: 'next', kind: 'primary' }] });
    box = stage.closest('.modal');
    const bs = [...(box?.querySelectorAll('.modal-actions button') || [])];
    btn = bs.find((b) => b.textContent === '나중에 열기'); nextBtn = bs.find((b) => b.textContent === '다음 상자');
    if (nextBtn) nextBtn.style.display = 'none';
    fx = chestFx(stage);
    const v = await p;
    fx.destroy();
    if (v === 'next' && opened) { updateHud(); refreshTab(); paintNav(); return 'next'; }
    if (!res) { if (got) toast('상자는 미션 탭 맨 위에서 열 수 있어요'); updateHud(); paintNav(); return; }
    if (!opened) toast(`${CHEST_TIERS[res.tier].name}: +${res.gold}G${res.item ? ` · ${res.item.name}` : ''}`, 'good'); // 두드리다 닫아도 보상은 이미 들어감
    updateHud(); refreshTab(); paintNav();
  }
  async function openChestsMenu() {
    const list = s().chests || [];
    if (!list.length) return toast('열 상자가 없어요. 운동을 끝내면 상자를 얻어요!');
    // 연속 열기: 상자를 연 뒤 '다음 상자'를 누르면 받은 순서대로 이어서 연다
    while ((s().chests || []).length) {
      if (await openChestModal(s().chests[0].id) !== 'next') break;
    }
  }

  // ── 운동 후 기록: 오늘 한 것 + (라켓 종목) 경기 결과 + 워치 기록 ──
  async function workoutRecap(sport, info) {
    const st = s();
    const day = dayKey(info.startAt);
    const picked = new Set();
    const matches = [];
    const isMatch = MATCH_SPORTS.includes(sport);
    const watch = h('p', { class: 'small muted' }, '⌚ 워치·폰 기록 확인 중…');
    const body = h('div', {});
    let hc = null;
    // 수영: 오늘 헤엄친 거리 (워치 기록이 없으면 직접). 세트로 남긴 m가 있으면 그 합으로 먼저 채움
    const isSwim = sport === 'swim';
    const swimSets = st.workLog.filter((e) => e.day === day && e.sport === 'swim').reduce((a, e) => a + (Number(e.v.d) || 0), 0);
    let swimM = Math.max(swimSets, st.days[day]?.swimM || 0), swimTouched = false;
    hcSessionBetween(sport, info.startAt, info.endAt).then((r) => {
      hc = r;
      if (isSwim && r?.found && r.km && !swimTouched && r.km * 1000 > swimM) { swimM = Math.round(r.km * 1000); paint(); }
      if (r === null) watch.textContent = '⌚ 헬스 커넥트를 연결하면 워치 기록(시간·거리·칼로리)도 함께 남아요.';
      else if (!r.found) watch.textContent = '⌚ 이 시간에 워치·폰에 기록된 운동은 없어요.';
      else { watch.className = 'small gold'; watch.textContent = `⌚ 워치 기록: ${r.type} ${r.min}분${r.km ? ` · ${r.km >= 1 ? `${r.km.toFixed(2)}km` : `${Math.round(r.km * 1000)}m`}` : ''}${r.kcal ? ` · ${r.kcal}kcal` : ''}`; }
    });
    function paint() {
      clear(body);
      body.append(
        h('p', { class: 'small' }, `${SPORTS[sport].name}${info.placeName ? ` · ${info.placeName}` : ''} · ${info.min}분${info.km ? ` · ${info.km}km` : ''}`),
        watch,
        isSwim && h('label', {}, '오늘 헤엄친 거리'),
        isSwim && stepper({ value: swimM, step: 25, unit: 'm', onchange: (v) => { swimM = v; swimTouched = true; } }),
        isSwim && h('p', { class: 'small muted' }, hc?.found && hc.km ? '워치 기록으로 채웠어요. 다르면 고쳐도 돼요.' : '워치 기록이 없으면 대략 몇 m 했는지 적어주세요. (25m 레인 4번 = 100m)'),
        h('label', {}, '오늘 한 것 (여러 개 골라도 돼요)'),
        groupedChips(sport, { isOn: (n) => picked.has(n), onPick: (n) => { picked.has(n) ? picked.delete(n) : picked.add(n); paint(); }, onRemoved: (n) => { picked.delete(n); paint(); } }),
        customAdder(sport, { onAdded: (v) => { picked.add(v); paint(); } }),
      );
      if (isMatch) {
        body.append(h('label', {}, '경기 결과'),
          ...matches.map((m, i) => h('div', { class: 'match-row px-box' },
            h('div', { class: 'row space' },
              h('div', { class: 'chips' },
                h('button', { class: `chip ${m.win ? 'on' : ''}`, onclick: () => { m.win = true; paint(); } }, '승'),
                h('button', { class: `chip ${!m.win ? 'on bad' : ''}`, onclick: () => { m.win = false; paint(); } }, '패'),
                ...['단식', '복식'].map((k) => h('button', { class: `chip ${m.kind === k ? 'on' : ''}`, onclick: () => { m.kind = k; paint(); } }, k))),
              h('button', { class: 'btn sm ghost', onclick: () => { matches.splice(i, 1); paint(); } }, '✕')),
            h('input', { class: 'input', value: m.score, placeholder: sport === 'tennis' ? '세트 스코어 (예: 6-4 3-6 7-5)' : '점수 (예: 21-18 15-21 21-19)', oninput: (e) => { m.score = e.target.value; } }))),
          h('button', { class: 'btn sm', onclick: () => { matches.push({ win: true, kind: matches[matches.length - 1]?.kind || '복식', score: '' }); paint(); } }, '+ 경기 추가'),
          h('p', { class: 'small muted' }, '앞이 내 점수예요. 연승·무패의 날·역전승 같은 업적이 있어요.'));
      }
    }
    paint();
    const ok = await modal({ title: `🏁 오늘 뭐 했어요?`, body, wide: true, dismissable: false, actions: [{ label: '건너뛰기', value: false }, { label: '저장', value: true, kind: 'primary' }] });
    if (!ok) return;
    const t0 = now();
    [...picked].forEach((ex, i) => { st.workLog.unshift({ t: t0 + i, day, sport, ex, v: { tag: 1 } }); });
    if (hc?.found) { const d = (st.days[day] ||= { sp: {} }); d.watch ||= {}; d.watch[sport] = { min: hc.min, km: Math.round(hc.km * 100) / 100, kcal: hc.kcal }; }
    if (matches.length) recordMatches(sport, day, matches);
    if (isSwim && swimM > 0) {
      // 하루 수영 거리는 덮어쓰기 (세트·워치·직접 입력 중 가장 큰 값을 리포트에서 씀). 업적 누적은 늘어난 만큼만
      const d = (st.days[day] ||= { sp: {} });
      const counted = Math.max(swimSets, d.swimM || 0);
      if (swimM > counted) st.stats.swimM = (st.stats.swimM || 0) + (swimM - counted);
      d.swimM = swimM;
    }
    store.save();
    const w = matches.filter((m) => m.win).length;
    toast(`기록했어요${isSwim && swimM ? ` · ${swimM.toLocaleString()}m` : ''}${picked.size ? ` · ${picked.size}개` : ''}${matches.length ? ` · ${w}승 ${matches.length - w}패` : ''}`, 'good');
    achLoop();
  }

  onBossEvent((e) => {
    if (e.type === 'left' && !document.hidden) toast(`장소를 벗어났어요. ${BOSS.autoLeaveMin}분 안에 안 돌아오면 자동으로 정산해요`);
    if (e.type === 'autoend') settleBoss({ auto: true, reason: e.reason });
    if (e.type === 'noperm') toast('위치 권한이 필요해요. 설정에서 위치를 "항상 허용" 또는 "앱 사용 중 허용"으로 바꿔주세요.');
  });

  // 위치 확인 (진행 상황 표시)
  async function checkAt(place) {
    const msg = h('p', {}, '위치를 잡는 중…');
    const wrap = h('div', { class: 'modal-wrap' }, h('div', { class: 'modal px-box' }, h('div', { class: 'modal-title' }, '📍 위치 확인'), msg, h('p', { class: 'small muted' }, '정확도가 20m 이내가 될 때까지 최대 12초 측정해요.')));
    document.body.append(wrap);
    try {
      const pos = await getPosition({ onProgress: (b) => { msg.textContent = `측정 중… 정확도 ±${Math.round(b.acc)}m · 거리 ${Math.round(distanceM(b, place))}m`; } });
      const r = withinPlace(pos, place);
      if (pos.acc > 200) toast('정확도가 낮아요. 폰의 "정확한 위치" 설정을 확인해주세요.');
      return r;
    } catch (e) {
      modal({ title: '위치를 확인할 수 없어요', body: e.message });
      return null;
    } finally { wrap.remove(); }
  }

  // ── 하단 메뉴 ───────────────────────────────────────
  const TABS = [
    { id: 'field', label: '모험', icon: 'floor_stairs' },
    { id: 'mission', label: '미션', icon: 'chest_full_open_anim_f0' },
    { id: 'goal', label: '목표', icon: 'flask_big_red' },
    { id: 'party', label: '파티', icon: 'skull' },
    { id: 'log', label: '기록', icon: 'wall_banner_yellow' },
    { id: 'char', label: '캐릭터', icon: null },
    { id: 'settings', label: '설정', icon: 'lever_left' },
  ];
  let tab = 'field';
  let lastTab = 'field';
  function paintNav() {
    clear(nav);
    for (const t of TABS) {
      const ic = t.id === 'char' ? icon(anim(`${CLASSES[s().cls].body}_${s().gender}`, 'idle')[0], 2) : icon(t.icon, 2);
      const badge = (t.id === 'mission' && pendingMissions() > 0) || (t.id === 'char' && canAdvance()) || (t.id === 'goal' && clearableGoals() > 0);
      nav.append(h('button', { class: `nav-btn ${tab === t.id || (t.id === 'settings' && tab === 'debug') || (t.id === 'char' && (tab === 'shop' || tab === 'ach' || tab === 'dex' || tab === 'equip')) ? 'on' : ''}`, onclick: () => openTab(t.id) },
        ic, h('span', {}, t.label), badge && h('i', { class: 'badge' })));
    }
  }
  function openTab(id) { tab = (tab === id && id !== 'field') ? 'field' : id; refreshTab(); }
  function closeSheet() { tab = 'field'; refreshTab(); }
  // 아래 탭 창이 열려 있을 때 위쪽 사냥 화면(배경)을 누르면 창 닫기
  canvas.addEventListener('click', () => { if (tab !== 'field') closeSheet(); });
  let shownTab = null;
  function refreshTab() {
    // 다른 탭에 갔다가 기록 탭으로 돌아오면 첫 화면(달력)부터
    if (tab !== shownTab) { if (tab === 'log') { logView = 'cal'; repOff = 0; } shownTab = tab; }
    sheet.classList.toggle('hidden', tab === 'field');
    clear(sheet);
    if (tab === 'mission') sheet.append(missionTab());
    if (tab === 'goal') sheet.append(goalTab());
    if (tab === 'char') sheet.append(charTab());
    if (tab === 'log') sheet.append(logTab());
    if (tab === 'settings') sheet.append(settingsTab());
    if (tab === 'debug' && DEBUG_TOOLS) sheet.append(debugTab());
    if (tab === 'shop') sheet.append(shopTab());
    if (tab === 'equip') sheet.append(equipTab());
    if (tab === 'ach') sheet.append(achTab());
    if (tab === 'dex') sheet.append(dexTab());
    if (tab === 'party') sheet.append(raidUI.partyTab());
    if (tab !== lastTab) sheet.scrollTop = 0;
    updateRest();
    lastTab = tab;
    paintNav();
  }
  function pendingMissions() {
    let n = 0;
    // 빨간 점은 '지금 눌러서 받을 게 있을 때'만: 사냥 임무 완료하기 · 열지 않은 보물상자
    if (huntReady()) n++;
    n += (s().chests || []).length;
    return n;
  }
  function clearableGoals() {
    let n = 0;
    for (const g of s().goalsV2 || []) if (!g.clearedAt && g.kind !== 'memo' && evalGoal(g).reached) n++; // 달성했는데 아직 '완료하기' 안 누른 목표
    return n;
  }


  // 용사의 한마디 (모험 화면 말풍선)
  let lastSay = 0;
  function heroSay(kind, force = true) {
    if (!force && Date.now() - lastSay < 90000) return;
    lastSay = Date.now();
    field.say?.(quip(kind));
  }
  // ── 진행 이벤트 연출 (최고 기록 · 주간 목표 · 업적) ─────────
  function handleEvents(evs) {
    for (const e of (evs || []).filter(Boolean)) {
      if (e.type === 'pr') {
        field.notice('★ NEW RECORD! ★', '#ffd23d'); sfx('levelup'); vib('heavy'); setTimeout(() => heroSay('pr'), 1200);
        toast(`최고 기록 경신! ${e.ex}${e.gold ? ` +${e.gold}G` : ''}`, 'good');
      } else if (e.type === 'week') {
        field.notice(e.intro ? '입문 주간 달성!' : `주간 목표 달성! ${e.weeks}주 연속`, '#7cf0a0'); sfx('levelup');
        modal({ title: e.intro ? '🌱 입문 주간 달성!' : '🔥 주간 목표 달성!', body: h('div', { class: 'center' },
          e.intro ? h('p', {}, '첫 주 목표를 채웠어요! ', h('b', { class: 'gold' }, '주간 연속 1주'), ' 시작!')
            : h('p', {}, `이번 주 종목별 목표 횟수를 모두 채웠어요. `, h('b', { class: 'gold' }, `${e.weeks}주 연속!`)),
          h('p', { class: 'gold' }, `+${e.gold}G`),
          e.chest ? h('p', {}, '🎁 입문 보너스: ', h('b', {}, '강철 상자 확정'), ' (미션 탭 맨 위)') : null,
          e.intro ? h('p', { class: 'small muted' }, '다음 주 월요일부터는 종목별 주 N회를 채우면 돼요.') : null,
          e.shield ? h('p', {}, '🛡 4주 연속 보상으로 ', h('b', {}, '보호막 1개'), '를 받았어요. 못 채운 주가 생기면 대신 막아줘요.') : null) });
      } else if (e.type === 'shield') toast(`🛡 보호막이 지난주를 막아줬어요 (${e.weeks}주 연속 유지)`, 'good');
      else if (e.type === 'break') toast(`주간 연속 기록이 끊겼어요 (${e.weeks}주). 이번 주부터 다시!`, 'bad');
    }
    updateHud();
  }
  // 업적은 주기적으로 확인 (여러 곳에서 값이 바뀌어서 한 곳에서 몰아서)
  const achQueue = [];
  let achShowing = false;
  function achLoop() {
    if (!s()) return;
    const got = checkAchievements();
    if (got.length) { achQueue.push(...got); updateHud(); }
    if (!achShowing && achQueue.length) {
      achShowing = true;
      const a = achQueue.shift();
      if (tab === 'field') field.notice(`🏆 ${a.hidden ? '숨은 업적! ' : ''}${a.name}`, '#f7c548');
      sfx('levelup'); vib('success');
      toast(`🏆 업적 달성: ${a.name}${a.gold ? ` +${a.gold}G` : ''} · 칭호 「${a.title}」`, 'good');
      setTimeout(() => { achShowing = false; }, 2600);
    }
  }
  const achTimer = setInterval(achLoop, 1500);
  // 친구·레이드
  initPush();
  onPushOpen(() => { tab = 'party'; refreshTab(); });
  // 앱을 열면 인사, 모험 화면에 가만히 있으면 가끔 한마디
  setTimeout(() => {
    const st = s(); if (!st) return;
    const gap = st.lastWorkoutDay ? _dayIndex(dayKey()) - _dayIndex(st.lastWorkoutDay) : 0;
    const kind = st.dead ? 'dead' : gap >= 3 ? 'comeback' : (new Date().getHours() >= 20 && st.lastWorkoutDay !== dayKey()) ? 'night' : 'hello';
    heroSay(kind);
  }, 1800);
  setInterval(() => {
    if (document.hidden || tab !== 'field' || s()?.boss || ws().phase !== 'idle') return;
    if (Math.random() < 0.5) heroSay(new Date().getHours() >= 20 && s().lastWorkoutDay !== dayKey() ? 'night' : 'idle', false);
  }, 120000);
  const raidUI = createRaidUI({ bossFace, afterXp, updateHud, refreshTab: () => refreshTab(), getTab: () => tab, sfx, field, openField: () => { tab = 'field'; refreshTab(); }, openParty: () => { tab = 'party'; refreshTab(); } });
  raidSlot.append(raidUI.panel);

  // 보스 첫 처치 · 상자 보상
  async function bossRewardModal(bossId, d) {
    const b = bossInfo(bossId);
    if (!d.first && !d.drop && !d.gold) return;
    await modal({ title: d.first ? '🏆 첫 처치!' : '🎁 보스 상자!', body: h('div', { class: 'center' },
      h('div', { class: 'boss-face' }, bossFace(bossId, 3)),
      h('p', {}, h('b', {}, b?.name || '보스'), d.first ? '을(를) 처음 쓰러뜨렸어요! 도감에 등록됐어요.' : '이(가) 상자를 떨어뜨렸어요!'),
      d.gold ? h('p', { class: 'gold' }, `+${d.gold}G`) : null,
      d.drop ? h('div', { class: 'drop-box px-box' }, shopPreview(d.drop), h('p', {}, h('b', { class: 'gold' }, d.drop.name), ' 획득! (상점에서 장착)')) : null) });
  }

  // ── 미션 탭 ─────────────────────────────────────────
  function streakCard() {
    const st = s(); const p = weekProgress(); const k = st.streak;
    const wd = ['월', '화', '수', '목', '금', '토', '일']; // 주간 연속은 월~일 기준
    const today = dayKey();
    return h('div', { class: 'card px-box streak-card' },
      h('div', { class: 'row space' }, h('b', {}, `🔥 주간 연속 ${k.weeks}주`), h('span', { class: 'small' }, `🛡 보호막 ${k.shields}/${STREAK.maxShields}`)),
      h('div', { class: 'week-dots' }, p.days.map((d, i) => h('span', { class: `wdot ${dowCls((i + 1) % 7)} ${Object.keys(st.days[d]?.sp || {}).length ? 'on' : ''} ${d === today ? 'today' : ''} ${isRestDay(_dayIndex(d)) ? 'rest' : ''}` }, wd[i]))),
      h('div', { class: 'small' }, p.list.map((x) => h('span', { class: x.done >= x.need ? 'gold' : 'muted' }, `${x.name} ${Math.min(x.done, x.need)}/${x.need}  `))),
      h('p', { class: 'small muted' }, p.intro && !(p.complete && k.rewardedWeek === p.wk)
        ? ['🌱 ', h('b', { class: 'gold' }, '입문 주간'), ': 이번 주는 아무 운동이나 1번만 해도 달성! (보너스 강철 상자)', h('br'), '다음 주 월요일부터 종목별 주 N회로 바뀌어요.']
        : p.complete && k.rewardedWeek === p.wk
        ? '이번 주 목표 달성 완료! 다음 주도 이어가요.'
        : [`종목별 '주 N회'를 모두 채우면 +${streakGold(k.weeks + 1)}G.`, h('br'), '4주 연속마다 보호막 1개 (못 채운 주를 한 번 막아줘요).']),
      h('div', { class: 'row space rest-row' },
        h('span', { class: 'small' }, '💤 휴식일: ', restDays().length ? [...restDays()].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).flatMap((i, k) => [k ? ' · ' : '', h('span', { class: dowCls(i) }, '일월화수목금토'[i])]) : '없음'),
        h('button', { class: 'btn sm', onclick: () => restDayModal() }, '휴식일 설정')));
  }
  function secTitle(t, sub) {
    return h('div', { class: 'sec-title' }, h('span', {}, t), sub && h('span', { class: 'small muted' }, sub));
  }
  async function restDayModal() {
    const body = h('div', {});
    const paint = () => { clear(body); body.append(restDayBody()); };
    restPaint = paint; paint();
    await modal({ title: '💤 휴식일', body, actions: [{ label: '확인', value: true, kind: 'primary' }] });
    restPaint = null; refreshTab();
  }
  let restPaint = null;
  // 종목 설정: 주간 횟수 + 장소
  async function sportSettings(id) {
    const st = s(); const sp = st.sports[id]; const S = SPORTS[id];
    const body = h('div', { class: 'secs' });
    const paint = () => {
      clear(body);
      body.append(h('label', {}, '주 몇 회 할까요?'),
        h('div', { class: 'chips' }, [1, 2, 3, 4, 5, 6, 7].map((n) => h('button', { class: `chip ${sp.freq === n ? 'on' : ''}`, onclick: () => { sp.freq = n; store.save(); paint(); } }, `${n}회`))),
        h('p', { class: 'small muted' }, '주간 연속·휴식일 개수·체력 감소 기준에 쓰여요.'));
      if (S.place) body.append(h('label', {}, `${S.placeLabel} 장소`),
        h('div', { class: 'row space' }, h('span', { class: 'small' }, sp.place ? `📍 ${sp.place.name}` : '장소 미등록'),
          h('button', { class: 'btn sm', onclick: async () => { const p = await pickPlace(id, sp.place); if (p) { sp.place = p; resetArrival(id); store.save(); startArrivalWatch(); paint(); } } }, sp.place ? '장소 변경' : '장소 등록')));
    };
    paint();
    await modal({ title: `${S.name} 설정`, body, actions: [{ label: '확인', value: true, kind: 'primary' }] });
    refreshTab(); updateHud();
  }

  function missionTab() {
    const st = s();
    const d = daysUntilDecay();
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '오늘의 미션'), h('span', { class: 'muted small' }, dayKey().slice(5).replace('-', '/'))),
      isRestDay(_dayIndex(dayKey())) && h('p', { class: 'small gold' }, '💤 오늘은 휴식일이에요. 쉬어도 체력이 줄지 않아요 (운동하면 그대로 기록돼요).'),
      h('p', { class: `small hp-hint ${d <= 1 ? 'red' : 'muted'}`, onclick: () => hpRulesModal() },
        d > 0 ? `💡 ${d}일${restDays().length ? '(휴식일 제외)' : ''} 안에 운동하지 않으면 매일 체력이 ${HP_DECAY_PER_DAY}씩 줄어요.` : `⚠ 운동 공백 중! 매일 체력이 ${HP_DECAY_PER_DAY}씩 줄고 있어요.`, h('span', { class: 'hp-more' }, ' ⓘ')),
      st.dead && h('p', { class: 'small red' }, '쓰러진 상태에선 경험치 대신 골드만 받아요. 골드로 부활하세요!'),
      chestCard(),
      secTitle('📅 이번 주'),
      streakCard(),
      secTitle('🎯 오늘의 미션'),
      huntMissionCard(),
      bodyMissionCard(),
      secTitle('🏋 운동별 미션', '종목마다 주 몇 회 할지는 ⚙에서 바꿔요'),
      Object.entries(st.sports).map(([id, sp]) => {
        const S = SPORTS[id];
        const rows = [];
        if (S.place) {
          const done = isDone(`${id}.attend`);
          rows.push(missionRow({
            title: `${S.placeLabel} 출석`, sub: sp.place ? `📍 ${sp.place.name} (반경 ${ATTEND_RADIUS_M}m)` : '장소를 먼저 등록해주세요',
            reward: `+${REWARD.attend.xp}XP · +${REWARD.attend.gold}G`, done,
            btn: sp.place ? (done ? '완료' : '출석하기') : '장소 등록',
            onclick: sp.place ? () => doAttend(id) : async () => { const p = await pickPlace(id, null); if (p) { sp.place = p; resetArrival(id); store.save(); startArrivalWatch(); refreshTab(); } },
          }));
          const bd = isDone(`${id}.boss`);
          rows.push(missionRow({
            title: '보스 도전 (운동 시간 기록)', sub: '장소에서 운동한 시간만큼 경험치',
            reward: `1분당 +${BOSS.xpPerMin}XP · 완주 보너스 +${BOSS.clearBonus * 100}%`, done: bd,
            btn: bd ? '완료' : st.boss ? '진행 중' : '도전', onclick: () => { if (!st.boss) openBossDialog(); },
          }));
        }
        const done = isDone(`${id}.workout`);
        if (id === 'gym') rows.push(gymRoutineRow(done));
        else rows.push(sportTodayRow(id, done));
        return h('div', { class: 'card px-box' }, h('div', { class: 'card-head' }, sportIcon(S.icon), h('b', {}, S.name),
          h('button', { class: 'chip sport-set', onclick: () => sportSettings(id) }, `주 ${sp.freq}회 ⚙`)), rows);
      }),
      addSportButton(),
      h('p', { class: 'muted small center' }, '미션은 매일 자정에 초기화돼요.'),
    );
  }
  // 안 연 보물상자: 미션 탭 맨 위 (있을 때만)
  // 체력 규칙 (미션 탭 💡 줄을 누르면)
  function hpRulesModal() {
    const st = s();
    modal({ title: '❤ 체력 규칙', cls: 'sec-modal', body: h('div', {},
      h('label', {}, '줄어들 때'),
      h('p', { class: 'small' }, `가장 자주 하는 운동(주 ${maxFreq()}회) 기준, ${grace()}일${restDays().length ? '(휴식일 제외)' : ''} 넘게 운동 기록이 없으면 하루마다 체력 -${HP_DECAY_PER_DAY}.`),
      h('label', {}, '쓰러지면'),
      h('p', { class: 'small' }, `체력이 0이 되면 쓰러져요. ${REVIVE_COST}G로 부활하거나, 골드가 모자라면 광고를 보고 부활할 수 있어요.`),
      h('label', {}, '회복'),
      h('p', { class: 'small' }, `출석 +${REWARD.attend.hp} · 운동 완료 +${REWARD.workout.hp} · 목표 달성 +${REWARD.goalHp} · 보스 사냥 +${BOSS.hp}`)),
      actions: [{ label: '확인', value: true, kind: 'primary' }] });
  }
  function chestCard() {
    const list = s().chests || [];
    if (!list.length) return null;
    return h('div', { class: 'card px-box chest-card tap', onclick: () => openChestsMenu() },
      h('div', { class: 'row' }, h('span', { class: 'chest-bob' }, icon('chest_full_open_anim_f0', 4)),
        h('div', {}, h('b', {}, `보물상자 ${list.length}개`), h('div', { class: 'small gold' }, '상자를 터치해서 열어요'))));
  }
  function huntMissionCard() {
    const k = Math.min(huntKills(), HUNT_MISSION.kills), done = isDone('hunt'), ready = huntReady();
    const row = missionRow({
      title: `몬스터 ${HUNT_MISSION.kills}마리 사냥`, sub: `${k} / ${HUNT_MISSION.kills}마리`,
      reward: `+${HUNT_MISSION.xp}XP`, done,
      btn: done ? '완료' : ready ? '완료하기' : '사냥 중',
      onclick: () => {
        if (!ready) return toast('모험 화면에서 용사가 알아서 잡고 있어요');
        if (s().dead) return toast('쓰러진 상태에선 경험치를 못 받아요. 먼저 부활하세요!', 'bad');
        const r = claimHunt(); if (!r) return;
        toast(`사냥 임무 완료! +${r.gained}XP`, 'good'); vib('success'); afterXp(r); updateHud(); refreshTab();
      },
    });
    if (!done && !ready) row.querySelector('button')?.classList.remove('primary');
    row.querySelector('.mtext')?.append(h('div', { class: 'hunt-prog' }, h('i', { style: { width: `${(k / HUNT_MISSION.kills) * 100}%` } })));
    return h('div', { class: 'card px-box' }, h('div', { class: 'card-head' }, icon('skull', 2), h('b', {}, '오늘의 사냥')), row);
  }
  function bodyMissionCard() {
    const st = s();
    const rows = [];
    if (dietActive()) {
      const today = dietToday();
      const m = st.diet.meals;
      rows.push(h('div', { class: `mrow ${today ? 'done' : ''}` },
        h('div', { class: 'mtext' },
          h('b', {}, '오늘의 식단은 잘 지켰나요?'),
          h('div', { class: 'small muted' }, [m.b && `아침 ${m.b}`, m.l && `점심 ${m.l}`, m.d && `저녁 ${m.d}`].filter(Boolean).join(' · ')),
          h('div', { class: `small ${today === 'missed' ? 'red' : 'gold'}` }, today === 'kept' ? '✔ 지켰어요' : today === 'missed' ? '✖ 못 지킴 → 비만 상태이상' : `지키면 +${DIET.xp}XP · +${DIET.gold}G`)),
        !today && h('div', { class: 'col' },
          h('button', { class: 'btn sm primary', onclick: () => doDiet(true) }, '지켰어요'),
          h('button', { class: 'btn sm', onclick: () => doDiet(false) }, '못 지켰어요'))));
    }
    const e = bodyEval(st.body);
    rows.push(missionRow({
      title: '몸 기록하기', sub: st.body ? `최근 ${st.body.weight}kg${e ? ` · BMI ${e.bmi}${e.fatPct != null ? ` · 체지방률 ${e.fatPct}%` : ''}` : ''}` : '키·몸무게를 입력하면 비만 여부를 판정해요',
      reward: '체중계에 올라간 날 기록해두세요', done: false, btn: st.body ? '기록' : '입력', onclick: () => editBody(),
    }));
    return h('div', { class: 'card px-box' }, h('div', { class: 'card-head' }, icon('flask_big_green', 2), h('b', {}, '몸 관리')), rows);
  }
  async function doDiet(kept) {
    if (kept) {
      const ok = await honorConfirm('오늘 정한 식단을 지켰어요', `보상: +${DIET.xp}XP · +${DIET.gold}G`);
      if (!ok) return;
    } else {
      const ok = await modal({ title: '식단을 못 지켰나요?', body: '솔직하게 말해줘서 고마워요. 오늘은 \'비만\' 상태이상이 걸려요. 내일 다시 지키면 풀려요!', actions: [{ label: '취소', value: false }, { label: '못 지켰어요', value: true, kind: 'danger' }] });
      if (!ok) return;
    }
    const r = answerDiet(kept);
    if (r && kept) { toast(`식단 지킴! +${r.gained}XP`, 'good'); afterXp(r); }
    statusKey = ''; lastPortraitKey = '';
    refreshTab(); updateHud();
  }
  async function editBody() {
    const st = s();
    const b = st.body ? { ...st.body } : { sex: st.gender, age: 30, height: 172, weight: 72 };
    const ok = await modal({ title: '몸 기록', wide: true, body: bodyInfoForm(b, { withSexAge: !st.body }), actions: [{ label: '취소', value: false }, { label: '저장', value: true, kind: 'primary' }] });
    if (!ok) return;
    const vals = { sex: b.sex, age: b.age, height: b.height, weight: b.weight };
    if (b.muscle != null) vals.muscle = b.muscle;
    if (b.fatPct != null) vals.fatPct = b.fatPct;
    if (b.fatKg != null) vals.fatKg = b.fatKg;
    logBody(vals);
    const e = bodyEval(st.body);
    toast(e?.obese ? `저장했어요 · ${e.basis} 기준 비만` : '저장했어요 · 비만 아님', e?.obese ? 'bad' : 'good');
    statusKey = ''; lastPortraitKey = '';
    refreshTab(); updateHud();
    for (const k of Object.keys(st.bodyGoals)) if (bodyGoalReached(k) && !st.bodyGoals[k].clearedAt) { toast('몸 목표에 도달했어요! 목표 탭에서 달성 버튼을 눌러주세요', 'good'); break; }
  }
  async function editBodyGoals() {
    const st = s();
    if (!st.body) return editBody();
    const g = {}; const diet = { ...st.diet, meals: { ...st.diet.meals } };
    const ok = await modal({ title: '몸 목표 · 식단', wide: true, cls: 'sec-modal', body: h('div', {}, bodyGoalForm(st.body, g, diet), h('p', { class: 'small' }, '⚠ 몸 목표도 설정 후 ', h('b', { class: 'gold' }, `${GOAL_LOCK_DAYS}일 동안`), ' 변경·달성할 수 없어요.')),
      actions: [{ label: '취소', value: false }, { label: '확정', value: true, kind: 'primary' }] });
    if (!ok) return;
    for (const k of ['weight', 'muscle', 'fat']) {
      if (!g[k]) continue;
      const old = st.bodyGoals[k];
      if (old && !old.clearedAt && goalLocked(old) && old.target !== g[k].target) { toast('잠긴 목표는 아직 바꿀 수 없어요'); continue; }
      if (!old || old.clearedAt || old.target !== g[k].target || old.dueDay !== g[k].dueDay) setBodyGoal(k, g[k].target, g[k].dueDay, g[k].unit);
    }
    const wasOn = st.diet.on;
    st.diet.on = diet.on; st.diet.meals = diet.meals;
    if (diet.on && !wasOn) st.diet.since = now();
    st.diet.until = st.bodyGoals.weight?.dueDay || null;
    store.save();
    syncDietNotice();
    refreshTab(); updateHud();
  }
  function syncDietNotice() {
    if (dietActive()) {
      ensureNotifyPermission().then(() => notifyDaily(NOTI.DIET, DIET.hour, DIET.minute, '오늘의 식단은 잘 지켰나요?', '앱의 미션에서 식단 검사를 받아주세요. 답하지 않으면 못 지킨 걸로 처리돼요!'));
    } else cancelNotify([NOTI.DIET]);
  }

  function missionRow({ title, sub, reward, done, btn, onclick }) {
    return h('div', { class: `mrow ${done ? 'done' : ''}` },
      h('div', { class: 'mtext' }, h('b', {}, title), h('div', { class: 'small muted' }, sub), h('div', { class: 'small gold' }, reward)),
      h('button', { class: `btn sm ${done ? '' : 'primary'}`, disabled: done, onclick }, btn));
  }
  async function doAttend(id) {
    const sp = s().sports[id];
    fakePlace = sp.place;
    const r = await checkAt(sp.place);
    if (!r) return;
    if (!r.ok) return modal({ title: '출석 실패', body: h('p', {}, `${sp.place.name}에서 약 `, h('b', {}, `${r.dist}m`), ` 떨어져 있어요.`, h('br'), `(GPS 정확도 ±${r.acc}m · ${r.allow}m 안에서 출석할 수 있어요)`) });
    const res = completeAttend(id);
    if (res) { toast(`출석 완료! +${res.gained}XP +${res.gold}G`, 'good'); afterXp(res); handleEvents([markDay(id)]); store.save(); }
    refreshTab(); updateHud();
  }
  // 헬스: 오늘 고른 부위 루틴(지금 하는 운동)의 세트를 다 기록하면 완료
  function gymPlan() {
    const st = s(); const part = st.ui?.gymPart;
    const items = part && part !== '유산소' ? (st.routines?.[part] || []) : [];
    if (!items.length) return null;
    const planned = items.reduce((a, it) => a + (it.per?.length || it.sets || 0), 0);
    const done = items.reduce((a, it) => a + Math.min(setsToday('gym', it.name).length, it.per?.length || it.sets || 0), 0);
    return { part, items, planned, done };
  }
  function gymRoutineRow(done) {
    const plan = gymPlan();
    const reward = `+${REWARD.workout.xp}XP · +${REWARD.workout.gold}G`;
    if (!plan) {
      return missionRow({
        title: '오늘 헬스 루틴',
        sub: h('span', { class: 'red' }, '오늘 할 운동을 먼저 정해주세요'),
        reward, done, btn: done ? '완료' : '운동 정하기',
        onclick: async () => { await openExercisePicker({ sport: 'gym' }); refreshTab(); },
      });
    }
    const full = plan.done >= plan.planned;
    const row = missionRow({
      title: `오늘 루틴 · ${plan.part}`,
      sub: `${plan.items.map((x) => x.name).join(' · ')} · ${plan.done}/${plan.planned}세트`,
      reward, done, btn: done ? '완료' : full ? '완료하기' : '진행 중',
      onclick: async () => {
        if (!full) {
          const go = await modal({ title: '아직 루틴이 남았어요', body: h('div', {},
            h('p', {}, `${plan.part} 루틴 `, h('b', { class: 'gold' }, `${plan.done}/${plan.planned}세트`), ' 했어요.'),
            h('p', { class: 'small muted' }, '루틴의 세트를 모두 기록하면 완료할 수 있어요. 오늘 루틴을 바꾸려면 「지금 하는 운동」에서 고쳐주세요.')),
            actions: [{ label: '닫기', value: false }, { label: '루틴 보기', value: true, kind: 'primary' }] });
          if (go) { await openExercisePicker({ sport: 'gym' }); refreshTab(); }
          return;
        }
        const res = completeWorkout('gym'); // 세트 기록으로 확인됐으니 '정말 했나요?' 확인 없이 바로
        if (res) { toast(`${plan.part} 루틴 완료! +${res.gained}XP +${res.gold}G`, 'good'); afterXp(res); handleEvents([markDay('gym')]); store.save(); }
        refreshTab(); updateHud();
      },
    });
    if (!done && !full) row.querySelector('button')?.classList.remove('primary');
    if (!done) row.querySelector('.mtext')?.append(h('div', { class: 'hunt-prog' }, h('i', { style: { width: `${(plan.done / plan.planned) * 100}%` } })));
    return row;
  }
  // ── 헬스 외 운동: 오늘 N분 (증명된 기록 100% · 타이머만 20%) ──
  function sportTodayRow(id, done) {
    const st = todayStatus(id); const tm = sessTimer();
    const running = tm?.sport === id;
    const pct = Math.min(1, st.total / st.target);
    const reward = `+${REWARD.workout.xp}XP · +${REWARD.workout.gold}G`;
    const proof = hasProof(id);
    const subs = [`${st.total}/${st.target}분${st.tm ? ` (타이머 ${st.tm}분)` : ''}`];
    let btn, onclick;
    if (done) { btn = '완료'; }
    else if (st.ok) {
      btn = '완료하기';
      onclick = async () => {
        if (st.factor < 1) {
          const go = await modal({ title: '타이머 기록으로 완료', body: h('div', {}, h('p', {}, `타이머 기록은 보상의 `, h('b', { class: 'gold' }, `${Math.round(TIMER_FACTOR * 100)}%`), '만 받아요.'), proofHint(id)),
            actions: [{ label: '취소', value: false }, { label: `${Math.round(TIMER_FACTOR * 100)}%로 완료`, value: true, kind: 'primary' }] });
          if (!go) return;
        }
        const res = completeWorkout(id, st.factor);
        if (res) { toast(`${SPORTS[id].name} 완료! +${res.gained}XP +${res.gold}G`, 'good'); afterXp(res); handleEvents([markDay(id)]); store.save(); }
        refreshTab(); updateHud();
      };
    } else if (running) {
      const m = Math.floor((now() - tm.start) / 60000);
      subs.push(`⏱ 타이머 ${m}분째`);
      btn = '■ 끝내기';
      onclick = () => { const r = stopSessTimer(); if (r && r.min < 3) toast('3분 미만은 기록되지 않아요'); else if (r) toast(`${SPORTS[id].name} ${r.min}분 기록 (타이머)`, 'good'); refreshTab(); };
    } else {
      btn = '▶ 타이머';
      onclick = async () => {
        if (sessTimer()) return toast(`${SPORTS[sessTimer().sport].name} 타이머가 이미 돌고 있어요`);
        const go = await modal({ title: `${SPORTS[id].name} 타이머`, body: h('div', {},
          h('p', {}, '운동 시작할 때 한 번, 끝나고 한 번만 누르면 돼요. 중간엔 폰을 넣어둬도 괜찮아요.'),
          h('p', { class: 'small red' }, `타이머 기록은 보상의 ${Math.round(TIMER_FACTOR * 100)}%만 받아요.`), timerHint(id)),
          actions: [{ label: '취소', value: false }, { label: '시작', value: true, kind: 'primary' }] });
        if (!go) return;
        startSessTimer(id); toast('타이머 시작! 끝나면 「■ 끝내기」를 눌러주세요'); refreshTab();
      };
    }
    const row = missionRow({ title: `오늘 ${SPORTS[id].name} ${st.target}분`, sub: subs.join(' · '), reward: st.ok && st.factor < 1 && !done ? `${reward} → 타이머 ${Math.round(TIMER_FACTOR * 100)}%` : reward, done, btn, onclick });
    if (!done && !st.ok && !running) row.querySelector('button')?.classList.remove('primary');
    if (!done) {
      row.querySelector('.mtext')?.append(h('div', { class: 'hunt-prog' }, h('i', { style: { width: `${pct * 100}%` } })));
      row.querySelector('.mtext')?.append(h('div', { class: 'small muted', style: { marginTop: '3px' } }, proof ? autoHint(id) : h('span', { class: 'red' }, `장소 등록이나 헬스 커넥트를 연결하면 자동으로 채워지고 보상 100%`)));
    }
    return row;
  }
  function autoHint(id) {
    const p = proofOptions(id); const a = [];
    if (p.place) a.push('장소에서 보스 사냥'); if (p.gps) a.push('러닝 보스(GPS)'); if (p.hc) a.push('헬스 커넥트 기록');
    return `${a.join(' · ')}으로 자동으로 채워져요 (보상 100%)`;
  }
  // 타이머 시작 창 안내: 자동 기록 수단이 있으면 타이머는 '예비용'
  function timerHint(id) {
    const p = proofOptions(id); const a = [];
    if (p.hc) a.push('헬스 커넥트'); if (p.gps) a.push('러닝 보스(GPS)'); if (p.place) a.push(`${SPORTS[id].placeLabel} 보스 사냥`);
    if (!a.length) return proofHint(id);
    return h('p', { class: 'small muted' }, `${a.join('·')}로 기록하면 자동으로 채워져서 타이머는 안 눌러도 돼요. 위치를 못 잡거나 기록이 안 들어올 때만 타이머를 써주세요.`);
  }
  function proofHint(id) {
    const p = proofOptions(id);
    if (p.hc || p.place || p.gps) return h('p', { class: 'small muted' }, `${autoHint(id)}`);
    return h('p', { class: 'small muted' }, `100% 받으려면: ${SPORTS[id].place ? `설정에서 ${SPORTS[id].placeLabel} 장소 등록 또는 ` : ''}헬스 커넥트 연결 (워치·삼성헬스 기록)`);
  }
  onGoalReached((g) => { toast(`🎯 목표 달성! ${evalGoal(g).targetText} · 목표 탭에서 완료하기`, 'good'); sfx('levelup'); vibCombo(); });

  // ── 목표 (새 방식) ──
  function sportGoalCard(id) {
    const list = goalsOf(id).sort((a, b) => !!a.clearedAt - !!b.clearedAt);
    return h('div', { class: 'card px-box secs' },
      h('div', { class: 'card-head' }, sportIcon(SPORTS[id].icon), h('b', {}, SPORTS[id].name), h('button', { class: 'btn sm', onclick: () => addGoalModal(id) }, '+ 목표')),
      !list.length && h('p', { class: 'small muted' }, id === 'gym' ? '운동 하나를 골라 무게·횟수 목표를 정해요. 세트 기록으로 자동 확인돼요.' : id === 'run' ? '거리·5km 기록·이번 달 시간 중에 골라요. GPS·헬스 커넥트로 자동 확인돼요.' : '이번 달 운동 시간을 목표로 해요. 장소 출석·헬스 커넥트로 자동 확인돼요.'),
      list.map((g) => {
        const ev = evalGoal(g);
        let act;
        if (g.clearedAt) act = h('span', { class: 'small gold' }, '달성 ✔');
        else if (ev.reached) act = h('button', { class: 'btn sm primary', onclick: () => doClaimGoal(g) }, '완료하기');
        else if (g.kind === 'memo') act = h('button', { class: 'btn sm', onclick: () => { g.checked = true; store.save(); doClaimGoal(g); } }, '했어요');
        else if (ev.expired) act = h('span', { class: 'small red' }, '기간 끝');
        return h('div', { class: `goal ${g.clearedAt ? 'done' : ''}` },
          h('div', { class: 'goal-line' }, h('b', {}, KIND_LABEL[g.kind]), h('span', { class: 'gold' }, ev.targetText)),
          g.kind !== 'memo' && h('div', { class: 'bar goalbar' }, h('i', { style: { width: `${(g.clearedAt ? 1 : ev.pct) * 100}%` } }), h('span', {}, g.clearedAt ? '달성 완료 ✔' : ev.curText)),
          h('div', { class: 'goal-act' },
            h('span', { class: 'small muted' }, g.kind === 'memo' ? '기록으로 확인할 수 없어 보상 없이 체크만 해요' : g.clearedAt ? '' : `+${GOAL_XP}XP${g.kind === 'hours' && ev.factor < 1 && ev.reached ? ` (타이머 ${Math.round(TIMER_FACTOR * 100)}%)` : ''}`),
            act,
            !g.clearedAt && h('button', { class: 'btn sm ghost', onclick: async () => { if (await modal({ title: '목표 지우기', body: h('p', {}, `「${ev.targetText}」 목표를 지울까요?`), actions: [{ label: '취소', value: false }, { label: '지우기', value: true, kind: 'primary' }] })) { removeGoal(g.id); refreshTab(); } } }, '✕'),
            g.clearedAt && h('button', { class: 'btn sm ghost', onclick: () => { removeGoal(g.id); refreshTab(); } }, '정리')));
      }));
  }
  async function doClaimGoal(g) {
    const r = claimGoal(g.id);
    if (!r) return toast('아직 목표에 도달하지 않았어요');
    if (r.memo) toast('나만의 목표 달성! 🎉', 'good');
    else { toast(`🎯 목표 달성!! +${r.gained}XP +${r.gold}G`, 'good'); afterXp(r); }
    refreshTab(); updateHud();
    setTimeout(() => addGoalModal(g.sport, g.kind), 700); // 다음 목표 바로 정하기
  }
  // 목표 추가: 종류 고르고, 추천값이 채워진 상태로
  async function addGoalModal(id, kind0) {
    const kinds = kindsFor(id);
    let kind = kinds.includes(kind0) ? kind0 : kinds[0];
    const sug = suggest(id);
    const st0 = s(); let goalPart = null;
    let g = null;
    const lifts = id === 'gym' ? liftCandidates(60) : [];
    const pick = (k) => ({ ...((k === 'runTime' && sug.find((x) => x.kind === k && x.dist === 5)) || sug.find((x) => x.kind === k) || (k === 'lift' ? lifts[0] : null) || { kind: k, sport: id, ...(k === 'lift' ? { ex: '벤치프레스', w: 40, r: 10 } : k === 'runDist' ? { km: 3 } : k === 'runTime' ? { dist: 5, sec: 1800 } : k === 'swimDist' ? { m: 500 } : k === 'hours' ? { hours: 8, month: dayKey().slice(0, 7) } : { text: '' }) }) });
    g = pick(kind);
    const body = h('div', {});
    const paint = () => {
      clear(body);
      body.append(h('div', { class: 'chips' }, kinds.map((k) => h('button', { class: `chip ${kind === k ? 'on' : ''}`, onclick: () => { kind = k; g = pick(k); paint(); } }, KIND_LABEL[k]))));
      if (g.base) body.append(h('p', { class: 'small gold' }, `📈 ${g.base} → 추천값을 채워뒀어요`));
      if (kind === 'lift') {
        // 운동 고르기: ① 최근 기록한 운동(추천값 있음) ② 부위 탭 → 그 부위 운동만 (긴 드롭다운 대신)
        const choose = (ex) => { const c = lifts.find((x) => x.ex === ex); g = c ? { ...c } : { kind, sport: id, ex, w: g.w, r: g.r }; paint(); };
        const exChipG = (ex) => h('button', { class: `chip ${g.ex === ex ? 'on' : ''}`, onclick: () => choose(ex) }, ex);
        const recent = lifts.slice(0, 8);
        goalPart ||= gymPartOf(g.ex) || st0.ui?.gymPart || '가슴';
        const partList = GYM_PART_LIST.filter((p) => p !== '유산소');
        const box = h('div', { class: 'ex-chipbox goal-ex-box' }, h('div', { class: 'chips' }, (exGroups('gym')[goalPart] || []).map(exChipG)));
        body.append(h('label', {}, '운동 ', h('span', { class: 'gold' }, `· ${g.ex}`)),
          recent.length && h('div', { class: 'small muted', style: { margin: '2px 0' } }, '최근 기록한 운동'),
          recent.length && h('div', { class: 'chips' }, recent.map((c) => exChipG(c.ex))),
          h('div', { class: 'small muted', style: { margin: '6px 0 2px' } }, '부위에서 찾기'),
          h('div', { class: 'chips part-tabs' }, partList.map((p) => h('button', { class: `chip ${goalPart === p ? 'on' : ''}`, onclick: () => { goalPart = p; paint(); } }, p))),
          box,
          h('label', {}, '무게'), stepper({ value: g.w, step: g.w >= 20 ? 2.5 : 1, min: 0, unit: 'kg', onchange: (v) => { g.w = v; } }),
          h('label', {}, '횟수'), stepper({ value: g.r, step: 1, min: 1, unit: '회', onchange: (v) => { g.r = v; } }),
          h('p', { class: 'small muted' }, '이 무게·횟수 이상으로 세트를 기록하면 달성이에요 (목표를 정한 뒤 기록부터).'));
      } else if (kind === 'runDist') body.append(h('label', {}, '한 번에 달릴 거리'), stepper({ value: g.km, step: 0.5, min: 0.5, unit: 'km', onchange: (v) => { g.km = v; } }), h('p', { class: 'small muted' }, 'GPS 러닝 보스·헬스 커넥트 기록으로 확인해요.'));
      else if (kind === 'runTime') {
        const setDist = (d) => { const c = sug.find((x) => x.kind === 'runTime' && x.dist === d); g = c ? { ...c } : { kind, sport: id, dist: d, sec: Math.round(d * 360) }; paint(); }; // 기록 없으면 1km 6분 페이스
        body.append(h('label', {}, '거리'), h('div', { class: 'chips' }, RUN_DISTS.map(([d, n]) => h('button', { class: `chip ${g.dist === d ? 'on' : ''}`, onclick: () => setDist(d) }, n))),
          h('label', {}, `${distName(g.dist)} 목표 기록`),
          h('div', { class: 'time-steps' },
            stepper({ value: Math.floor(g.sec / 60), step: 1, min: 1, unit: '분', onchange: (v) => { g.sec = v * 60 + (g.sec % 60); } }),
            stepper({ value: g.sec % 60, step: 5, min: 0, unit: '초', onchange: (v) => { g.sec = Math.floor(g.sec / 60) * 60 + Math.min(55, v); } })),
          h('p', { class: 'small muted' }, `${distName(g.dist)} 이상 달린 기록의 페이스로 계산해요 (GPS 러닝 보스·헬스 커넥트).`));
      }
      else if (kind === 'swimDist') body.append(h('label', {}, '한 번에 수영할 거리'), stepper({ value: g.m, step: 50, min: 50, unit: 'm', onchange: (v) => { g.m = v; } }), h('p', { class: 'small muted' }, '헬스 커넥트(워치·삼성헬스) 수영 기록으로 확인해요.'));
      else if (kind === 'hours') body.append(h('label', {}, `${dayKey().slice(5, 7)}월 운동 시간`), stepper({ value: g.hours, step: 1, min: 1, unit: '시간', onchange: (v) => { g.hours = v; } }),
        h('p', { class: 'small muted' }, hasProof(id) ? `${autoHint(id)}. 타이머 기록으로도 할 수 있지만 보상이 적어요 (보상 ${Math.round(TIMER_FACTOR * 100)}%).` : `타이머 기록으로도 할 수 있지만 보상이 적어요 (보상 ${Math.round(TIMER_FACTOR * 100)}%). 장소 등록이나 헬스 커넥트를 연결하면 100%.`));
      else { const inp = h('input', { class: 'input', maxlength: 30, value: g.text || '', placeholder: id === 'badminton' ? '예: 연속 랠리 20회' : id === 'tennis' ? '예: 서브 성공 10/10' : '예: 턱걸이 10개', oninput: (e) => { g.text = e.target.value; } });
        body.append(h('label', {}, '나만의 목표'), inp, h('p', { class: 'small muted' }, '기록으로 확인할 수 없는 목표라 보상 없이, 해냈을 때 체크만 해요.')); }
    };
    paint();
    const ok = await modal({ title: `${SPORTS[id].name} 목표`, body, cls: 'sec-modal', actions: [{ label: '취소', value: false }, { label: '목표로 정하기', value: true, kind: 'primary' }] });
    if (!ok) return;
    if (kind === 'memo' && !g.text?.trim()) return toast('목표를 적어주세요');
    const { base, ...clean } = g;
    addGoal({ ...clean, kind, sport: id, ...(kind === 'hours' ? { month: dayKey().slice(0, 7) } : {}) });
    toast('목표를 정했어요!', 'good'); refreshTab();
  }
  // 오늘 기록 직후 한 번: 추천 목표 (그 종목 목표가 없고 7일 안에 안 물어봤을 때)
  async function maybeAskGoals(id) {
    if (!s().sports[id] || !shouldAsk(id)) return;
    markAsked(id);
    let cands = suggest(id).filter((x) => x.base).slice(0, 3);
    if (id === 'gym') {
      // 헬스: 오늘 루틴에 담은 운동 전부 (최근 최고 기록 + 한 단계 추천, 기록 없으면 루틴 값 기준)
      const lifts = liftCandidates(60);
      const items = gymPlan()?.items || [];
      const fromRoutine = items.map((it) => lifts.find((x) => x.ex === it.name) || { kind: 'lift', sport: 'gym', ex: it.name, w: +(it.v?.w ?? 0) + ((+it.v?.w || 0) >= 20 ? 2.5 : (+it.v?.w ? 1 : 0)), r: +(it.v?.r || 10) + (+it.v?.w ? 0 : 2), base: `루틴 ${+it.v?.w ? `${it.v.w}kg×` : '맨몸 '}${it.v?.r ?? 10}회` });
      if (fromRoutine.length) cands = fromRoutine;
    }
    if (!cands.length) return;
    const on = cands.map(() => false);
    const label = (c) => (c.kind === 'lift' ? `${c.ex} ${c.w ? `${c.w}kg×` : '맨몸 '}${c.r}회` : c.kind === 'runDist' ? `한 번에 ${c.km}km` : c.kind === 'runTime' ? `${distName(c.dist)} ${fmtSec(c.sec)} 안에` : c.kind === 'swimDist' ? `한 번에 ${c.m}m` : `${c.month.slice(5)}월 ${c.hours}시간`);
    const body = h('div', {});
    const list = h('div', { class: 'goal-pick-list' });
    const paint = () => { const keep = list.scrollTop; clear(body); clear(list);
      list.append(...cands.map((c, i) => h('button', { class: `goal-pick ${on[i] ? 'on' : ''}`, onclick: () => { on[i] = !on[i]; paint(); } },
        h('span', { class: 'gp-box' }, on[i] ? '☑' : '☐'), h('span', { class: 'gp-main' }, h('b', {}, label(c)), h('span', { class: 'small muted' }, c.base)))));
      body.append(h('p', { class: 'small' }, id === 'gym' ? `오늘 루틴 운동이에요. 목표로 정할 운동을 골라주세요 (${cands.length}개).` : '오늘 기록을 보고 추천해 봤어요. 체크한 걸 목표로 정할게요.'), list,
      h('p', { class: 'small muted' }, `달성하면 +${GOAL_XP}XP · +${REWARD.goalGold}G. 숫자는 목표 탭에서 언제든 바꿀 수 있어요.`));
      list.scrollTop = keep; };
    paint();
    const ok = await modal({ title: `🎯 ${SPORTS[id].name} 목표 정해볼까요?`, body, actions: [{ label: '나중에', value: false }, { label: '목표로 정하기', value: true, kind: 'primary' }] });
    if (!ok) return;
    let n = 0;
    cands.forEach((c, i) => { if (on[i]) { const { base, ...x } = c; addGoal(x); n++; } });
    if (n) { toast(`목표 ${n}개를 정했어요! 목표 탭에서 확인하세요`, 'good'); refreshTab(); } else toast('고른 운동이 없어요. 목표 탭에서 언제든 정할 수 있어요');
  }
  async function doWorkout(id) {
    const ok = await honorConfirm(SPORTS[id].workoutText, `보상: +${REWARD.workout.xp}XP · +${REWARD.workout.gold}G · 체력 +${REWARD.workout.hp}`);
    if (!ok) return;
    const res = completeWorkout(id);
    if (res) { toast(`운동 완료! +${res.gained}XP +${res.gold}G`, 'good'); afterXp(res); handleEvents([markDay(id)]); store.save(); }
    refreshTab(); updateHud();
  }

  // ── 목표 탭 ─────────────────────────────────────────
  // 전직 버튼 (재료가 모자라면 눌러도 안내만)
  function advBtn(ok) {
    const st = s(); const c = CLASSES[st.cls];
    return h('button', { class: `btn ${ok ? 'primary glow' : ''} big`, onclick: async () => {
      if (!ok) return toast('전직 재료가 모자라요', 'bad');
      const to = c.titles[st.tier + 1];
      const cost = advanceCost();
      const yes = await modal({ title: `★ ${to}(으)로 전직`, body: h('p', {}, '재료 ', h('b', { class: 'gold' }, `${cost.gold.toLocaleString()}G · 💗${cost.hearts} · 💎${cost.gems}`), '를 써서 전직할까요?'), actions: [{ label: '전직', value: true, kind: 'primary' }, { label: '취소', value: false }] });
      if (!yes) return;
      if (st.gold < cost.gold || (st.hearts || 0) < cost.hearts) return toast('전직 재료가 모자라요', 'bad');
      if (cost.gems) { const pay = await spendGems('advance', `${st.rebirths || 0}_${st.cls}_${st.tier + 1}`, cost.gems); if (!pay.ok) return toast(pay.msg, 'bad'); }
      if (!advance({ gemsPaid: !!cost.gems })) return;
      lastPortraitKey = ''; updateHud();
      closeSheet(); vibCombo();
      field.celebrate(`★ 전직: ${to} ★`, st.tier);
      await new Promise((r) => setTimeout(r, 2000));
      const cos = cosmetics();
      await modal({ title: '★ 전직 완료 ★', body: h('div', { class: 'center' }, heroCanvas({ body: `${c.body}_${st.gender}`, weapon: cos.weapon, tier: st.tier, auraKey: cos.aura, cls: st.cls, scale: 4 }), h('p', {}, h('b', { class: 'gold' }, to), '(이)가 되었어요!'), h('p', { class: 'small muted' }, AURA_DESC[st.cls][st.tier], ' 공격력도 강해졌어요. 망토·갑옷 등 겉모습도 바뀌었어요!')) });
      heroSay('levelup');
    } }, `★ ${c.titles[st.tier + 1]}(으)로 전직하기`);
  }
  // ── 득근 챌린지 ──
  let chPick = { weeks: 4, target: 3 };
  const rewardText = (r) => `💎${r.gems} · ${r.gold.toLocaleString()}G · ${r.chests.map((t) => (t === 3 ? '전설' : '황금')).join('+')} 상자`;
  function challengeCard() {
    const c = challenge();
    if (!c) {
      const r = chReward(chPick.weeks, chPick.target);
      return h('div', { class: 'card px-box ch-card secs' },
        h('div', { class: 'card-head' }, h('b', {}, '🔥 득근 챌린지')),
        h('p', { class: 'small' }, '기간과 주간 운동 횟수를 정하고 큰 보상을 받으세요!'),
        h('p', { class: 'small warn-line' }, '❗ 한 주라도 못 채우면 실패예요'),
        h('label', {}, '기간'),
        h('div', { class: 'chips' }, CH_WEEKS.map((w) => h('button', { class: `chip ${chPick.weeks === w ? 'on' : ''}`, onclick: () => { chPick.weeks = w; refreshTab(); } }, w === 12 ? '3개월' : `${w}주`))),
        h('label', {}, '일주일에'),
        h('div', { class: 'chips' }, CH_TARGETS.map((n) => h('button', { class: `chip ${chPick.target === n ? 'on' : ''}`, onclick: () => { chPick.target = n; refreshTab(); } }, `${n}회`))),
        h('p', { class: 'small gold' }, `성공 보상: ${rewardText(r)}`),
        h('button', { class: 'btn primary', onclick: async () => {
          const ok = await modal({ title: '🔥 챌린지 시작', body: h('div', {},
            h('p', {}, h('b', {}, `${chPick.weeks === 12 ? '3개월' : `${chPick.weeks}주`} 동안 일주일에 ${chPick.target}번`), ' 운동해요.'),
            h('p', { class: 'small muted' }, '오늘부터 7일씩 한 주로 세요. 운동 기록이 있는 날이 하루로 세져요.'),
            h('p', { class: 'small muted' }, '한 주라도 못 채우면 실패예요. 단, 챌린지마다 한 번은 광고를 보고 그 주를 살릴 수 있어요.'),
            h('p', { class: 'small gold' }, `성공 보상: ${rewardText(r)}`)),
            actions: [{ label: '시작', value: true, kind: 'primary' }, { label: '취소', value: false }] });
          if (!ok) return;
          startChallenge(chPick.weeks, chPick.target); heroSay('bossStart'); vib('medium'); refreshTab();
        } }, '도전 시작'),
        (s().chHistory || []).length ? h('p', { class: 'small muted' }, `지난 챌린지: 성공 ${(s().stats.ch_success || 0)}번 · 실패 ${(s().stats.ch_fail || 0)}번`) : null);
    }
    if (c.state === 'success') return h('div', { class: 'card px-box ch-card done' },
      h('div', { class: 'card-head' }, h('b', { class: 'gold' }, '🏆 챌린지 성공!')),
      h('p', {}, `${c.weeks === 12 ? '3개월' : `${c.weeks}주`} · 주 ${c.target}회를 끝까지 해냈어요!`),
      h('button', { class: 'btn primary', onclick: () => claimFlow() }, '보상 받기'));
    if (c.state === 'fail') return h('div', { class: 'card px-box ch-card' },
      h('div', { class: 'card-head' }, h('b', { class: 'red' }, '💀 챌린지 실패')),
      h('p', { class: 'small' }, '이번엔 아쉽게 놓쳤어요. 다시 도전해 볼까요?'),
      h('button', { class: 'btn primary', onclick: () => { clearFailed(); refreshTab(); } }, '새 챌린지'));
    const stt = chStatus(c);
    const r = chReward(c.weeks, c.target);
    const dots = h('div', { class: 'ch-dots' }, Array.from({ length: c.target }, (_, i) => h('span', { class: `ch-dot ${i < stt.count ? 'on' : ''}` })));
    const leftInWeek = 7 - stt.dayInBlock;
    const need = Math.max(0, c.target - stt.count);
    return h('div', { class: 'card px-box ch-card' },
      h('div', { class: 'card-head' }, h('b', {}, '🔥 득근 챌린지'), h('span', { class: 'small' }, `${stt.cur + 1}/${c.weeks}주차`)),
      h('div', { class: 'bar' }, h('i', { style: { width: `${Math.round(((stt.cur + stt.dayInBlock / 7) / c.weeks) * 100)}%` } })),
      h('p', { class: 'small' }, `이번 주 ${stt.count}/${c.target}회`), dots,
      need ? h('p', { class: need > leftInWeek ? 'small red' : 'small' }, `${leftInWeek}일 안에 ${need}번 더! ${need > leftInWeek ? '(이번 주는 위험해요)' : ''}`) : h('p', { class: 'small gold' }, '이번 주 목표 달성! 💪'),
      h('p', { class: 'small muted' }, `다시 기회: ${c.revived ? '사용함' : '1번 남음'} · 남은 기간 ${stt.daysLeft}일`),
      h('p', { class: 'small gold' }, `성공 보상: ${rewardText(r)}`),
      h('button', { class: 'btn sm', onclick: async () => {
        const ok = await modal({ title: '챌린지 포기', body: '지금 포기하면 보상을 받을 수 없어요. 포기할까요?', actions: [{ label: '포기', value: true, kind: 'danger' }, { label: '취소', value: false }] });
        if (ok) { giveUpChallenge(); refreshTab(); }
      } }, '포기하기'));
  }
  // 앱을 열 때·날짜가 바뀔 때 끝난 주를 검사
  let chBusy = false;
  async function runChallengeCheck() {
    if (chBusy) return; chBusy = true;
    try {
      const r = checkChallenge();
      if (r.type === 'pending') {
        const c = challenge();
        const yes = await modal({ title: '😱 이번 주 목표를 못 채웠어요', body: h('div', {},
          h('p', {}, `${r.week + 1}주차에 ${r.count ?? blockCount(c, r.week)}/${c.target}회 했어요.`),
          h('p', {}, '광고를 보면 이 주를 살려서 챌린지를 이어갈 수 있어요. (챌린지마다 한 번)'),
          h('p', { class: 'small muted' }, '안 보면 챌린지는 실패로 끝나요.')),
          actions: [{ label: '광고 보고 다시 기회', value: true, kind: 'primary' }, { label: '실패로 끝내기', value: false }], dismissable: false });
        if (yes && await showRewardedAd('챌린지 다시 기회')) { reviveWeek(); toast('챌린지를 이어가요! 이번엔 꼭 채워봐요 🔥', 'good'); heroSay('comeback'); chBusy = false; return runChallengeCheck(); }
        if (yes) { toast('광고를 끝까지 봐야 기회를 받을 수 있어요'); chBusy = false; return; }
        failPending(); toast('챌린지 실패… 다음엔 꼭!', 'bad'); heroSay('dead'); vib('heavy');
      } else if (r.type === 'fail') { toast('챌린지 실패… 다음엔 꼭!', 'bad'); heroSay('dead'); }
      else if (r.type === 'success') { await claimFlow(); }
    } finally { chBusy = false; refreshTab(); }
  }
  async function claimFlow() {
    const c = challenge(); if (!c || c.state !== 'success') return;
    vibCombo(); sfx('levelup'); field.celebrate?.('챌린지 성공!', 3); heroSay('routine');
    const r = claimChallenge(); if (!r) return;
    await modal({ title: '🏆 득근 챌린지 성공!', body: h('div', { class: 'center' },
      h('p', {}, `${c.weeks === 12 ? '3개월' : `${c.weeks}주`} 동안 주 ${c.target}회, 끝까지 해냈어요!`),
      h('p', { class: 'gold' }, `💎 +${r.gems} · +${r.gold.toLocaleString()}G`),
      h('p', {}, `${r.chests.map((t) => (t === 3 ? '전설' : '황금')).join(' + ')} 상자를 받았어요. 미션 탭 맨 위에서 열어보세요!`),
      h('p', { class: 'small muted' }, '💎는 보석 상점과 전직 재료에 쓸 수 있어요.')) });
    updateHud(); refreshTab();
  }
  setTimeout(() => runChallengeCheck(), 4000);
  setInterval(() => { if (!document.hidden) runChallengeCheck(); }, 10 * 60000);

  function goalTab() {
    const st = s();
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '목표')),
      challengeCard(),
      bodyGoalCard(),
      !(st.goalsV2 || []).some((g) => !g.clearedAt) && h('p', { class: 'small gold' }, `🎯 목표를 정하면 달성할 때 +${GOAL_XP}XP · +${REWARD.goalGold}G를 받아요. 운동 기록을 바탕으로 추천해 드려요.`),
      Object.keys(st.sports).map((id) => sportGoalCard(id)),
    );
  }
  function bodyGoalCard() {
    const st = s();
    const names = { weight: ['체중', 'kg'], muscle: ['골격근량', 'kg'], fat: ['체지방', ''] };
    const goals = Object.entries(st.bodyGoals || {}).filter(([, g]) => g);
    return h('div', { class: 'card px-box' },
      h('div', { class: 'card-head' }, icon('flask_big_green', 2), h('b', {}, '몸 목표'), h('button', { class: 'btn sm', onclick: editBodyGoals }, goals.length ? '변경·식단' : '설정')),
      !goals.length && h('p', { class: 'small muted' }, st.body ? '목표 몸무게를 정해보세요. 식단 관리도 여기서 켤 수 있어요.' : '먼저 몸 정보를 입력해주세요.'),
      goals.map(([k, g]) => {
        const cur = currentBodyValue(k);
        const unit = k === 'fat' ? (g.unit === 'kg' ? 'kg' : '%') : names[k][1];
        const locked = goalLocked(g);
        const reached = bodyGoalReached(k);
        const left = g.dueDay ? _dayIndex(g.dueDay) - _dayIndex(dayKey()) : null;
        let action;
        if (g.clearedAt) action = h('span', { class: 'small gold' }, '달성 ✔');
        else if (locked) action = h('button', { class: 'btn sm', disabled: true }, `🔒 ${fmtDays(goalLockLeftMs(g))} 후`);
        else action = h('button', { class: `btn sm ${reached ? 'primary' : ''}`, onclick: () => doBodyGoal(k) }, '목표 달성!');
        return h('div', { class: `goal ${g.clearedAt ? 'done' : ''}` },
          h('div', { class: 'goal-line' }, h('b', {}, `${names[k][0]}${k === 'fat' ? (g.unit === 'kg' ? '량' : '률') : ''}`), h('span', {}, `${cur ?? '-'}${unit} → `, h('b', { class: 'gold' }, `${g.target}${unit}`))),
          h('div', { class: 'goal-act' },
            h('span', { class: `small ${left != null && left < 0 && !g.clearedAt ? 'red' : 'muted'}` }, g.clearedAt ? '' : left == null ? '' : left >= 0 ? `목표일 ${g.dueDay.slice(5).replace('-', '/')} (D-${left})` : `목표일 지남 → 비만 상태이상`),
            action));
      }),
      st.diet?.on && h('p', { class: 'small muted' }, `🍽 식단 관리 중${st.diet.until ? ` (~${st.diet.until.slice(5).replace('-', '/')})` : ''}`),
    );
  }
  async function doBodyGoal(k) {
    const g = s().bodyGoals[k];
    const label = k === 'weight' ? `체중 ${g.target}kg` : k === 'muscle' ? `골격근량 ${g.target}kg` : `체지방 ${g.target}${g.unit === 'kg' ? 'kg' : '%'}`;
    const ok = await honorConfirm(`${label} 달성 (체중계·인바디로 확인)`, `보상: +${GOAL_XP}XP · +${REWARD.goalGold}G`);
    if (!ok) return;
    const r = clearBodyGoal(k);
    if (r) { toast(`몸 목표 달성!! +${r.gained}XP`, 'good'); afterXp(r); statusKey = ''; lastPortraitKey = ''; refreshTab(); updateHud(); }
  }

  async function doGoal(id, meta) {
    const m = s().sports[id].metrics[meta.id];
    const ok = await honorConfirm(`${meta.name} ${m.goal}${meta.unit} 달성`, `보상: +${GOAL_XP}XP · +${REWARD.goalGold}G`);
    if (!ok) return;
    const res = clearGoal(id, meta.id);
    if (res) { toast(`목표 달성!! +${res.gained}XP`, 'good'); afterXp(res); refreshTab(); updateHud(); setTimeout(() => editGoal(id, meta), 600); }
  }
  async function editGoal(id, meta) {
    const m = s().sports[id].metrics[meta.id];
    let v = roundTo(m.cur * 1.15, meta.step, m.cur + meta.step);
    const ok = await modal({
      title: `${meta.name} 새 목표`,
      body: h('div', {}, h('p', {}, `현재 ${m.cur}${meta.unit}`),
        stepper({ value: v, step: meta.step, min: m.cur + meta.step, unit: meta.unit, onchange: (x) => { v = x; } }),
        h('p', { class: 'small' }, '⚠ 설정 후 ', h('b', { class: 'gold' }, `${GOAL_LOCK_DAYS}일 동안`), ' 변경도, 달성 버튼도 잠겨요.')),
      actions: [{ label: '취소', value: false }, { label: '이 목표로 확정', value: true, kind: 'primary' }],
    });
    if (!ok) return;
    if (v <= m.cur) return toast('목표는 현재보다 높아야 해요');
    setNewGoal(id, meta.id, v);
    toast(`새 목표 ${v}${meta.unit} 설정!`);
    refreshTab();
  }

  // ── 기록 탭 (타임라인) ─────────────────────────────────
  // 기록 탭: 달력 / 주간 리포트 / 전체 기록
  let logView = 'cal';
  let calMonth = null; // 'YYYY-MM'
  let calSel = null;   // 선택한 날짜
  function logTab() {
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '운동 기록'), h('button', { class: 'btn sm', onclick: addRecordManually }, '+ 기록 추가')),
      h('div', { class: 'chips' }, [['cal', '📅 달력'], ['report', '📊 주간 리포트'], ['all', '📜 전체 기록']].map(([k, l]) => h('button', { class: `chip ${logView === k ? 'on' : ''}`, onclick: () => { logView = k; refreshTab(); } }, l))),
      logView === 'cal' ? calendarView() : logView === 'report' ? reportView() : allLogView());
  }
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const dayLabel2 = (d) => { const [y, mo, da] = d.split('-').map(Number); const w = new Date(y, mo - 1, da).getDay(); return h('span', { class: dowCls(w) }, `${mo}/${da} (${WD[w]})`); };
  function calendarView() {
    const st = s();
    const today = dayKey();
    if (!calMonth) calMonth = today.slice(0, 7);
    if (!calSel) calSel = today;
    const [y, m] = calMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1), nDays = new Date(y, m, 0).getDate();
    const lead = first.getDay(); // 일요일 시작 (한국 달력)
    const rests = restDays();
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(h('div', { class: 'cal-cell empty' }));
    let monthDays = 0;
    for (let d = 1; d <= nDays; d++) {
      const k = `${calMonth}-${String(d).padStart(2, '0')}`;
      const rec = st.days[k];
      const sp = Object.keys(rec?.sp || {});
      if (sp.length) monthDays++;
      cells.push(h('button', { class: `cal-cell ${sp.length ? 'on' : ''} ${k === today ? 'today' : ''} ${k === calSel ? 'sel' : ''}`, onclick: () => { calSel = k; refreshTab(); } },
        h('span', { class: `cal-d ${dowCls(new Date(y, m - 1, d).getDay())}` }, d),
        h('span', { class: 'cal-ic' }, sp.map((id) => h('i', { class: 'cal-dot', style: { background: SPORT_COLOR[id] || '#f7c548' } }))),
        (rec?.boss || rec?.pr) ? h('i', { class: 'cal-star' }, rec.boss ? '☠' : '★') : null,
        !sp.length && rests.includes(new Date(y, m - 1, d).getDay()) ? h('i', { class: 'cal-rest' }, 'z') : null));
    }
    const move = (dm) => { const d = new Date(y, m - 1 + dm, 1); calMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; refreshTab(); };
    return h('div', {},
      h('div', { class: 'row space cal-head' }, h('button', { class: 'btn sm', onclick: () => move(-1) }, '◀'), h('b', {}, `${y}년 ${m}월 · 운동 ${monthDays}일`), h('button', { class: 'btn sm', onclick: () => move(1) }, '▶')),
      h('div', { class: 'cal-grid' }, ['일', '월', '화', '수', '목', '금', '토'].map((w, i) => h('div', { class: `cal-wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}` }, w)), cells),
      h('p', { class: 'small muted' }, Object.keys(st.sports).map((id) => h('span', {}, h('i', { class: 'cal-dot', style: { background: SPORT_COLOR[id] } }), ` ${SPORTS[id].name}  `)), '☠ 보스 처치 · ★ 최고 기록 · z 휴식일. 날짜를 누르면 그날 기록이 아래에 나와요.'),
      dayTimeline(calSel));
  }
  // 하루 타임라인: 세트·출석·보스·헬스 커넥트
  function dayTimeline(day) {
    const st = s();
    const rec = st.days[day] || {};
    const sets = st.workLog.filter((e) => e.day === day).reverse();
    const byEx = new Map();
    for (const e of sets) { const k = exKey(e.sport, e.ex); if (!byEx.has(k)) byEx.set(k, []); byEx.get(k).push(e); }
    const items = [];
    const sp = Object.keys(rec.sp || {});
    if (sp.length) items.push(h('div', { class: 'small' }, '🏷 ', sp.map((id) => SPORTS[id]?.name).join(' · ')));
    if (rec.boss || rec.min) items.push(h('div', { class: 'small' }, `☠ 보스 ${rec.boss || 0}마리 처치 · 보스 시간 ${rec.min || 0}분`));
    if (rec.pr) items.push(h('div', { class: 'small gold' }, `★ 최고 기록 ${rec.pr}번 경신`));
    if (rec.hcMin || rec.steps) items.push(h('div', { class: 'small' }, `💗 헬스 커넥트: ${rec.hcMin ? `유산소 ${rec.hcMin}분${rec.hcKm ? ` · ${rec.hcKm}km` : ''}` : ''}${rec.steps ? ` · 걸음 ${rec.steps.toLocaleString()}보` : ''}`));
    for (const list of byEx.values()) {
      const e0 = list[0];
      const vol = list.reduce((a, e) => a + (e.v.w || 0) * (e.v.r || 0), 0);
      items.push(h('div', { class: 'tl-ex' },
        h('div', { class: 'row space' }, h('b', {}, `${new Date(e0.t).toTimeString().slice(0, 5)} ${SPORTS[e0.sport]?.name || ''} · ${e0.ex}`), h('span', { class: 'small muted' }, `${list.length}세트${vol ? ` · ${vol.toLocaleString()}kg` : ''}`)),
        h('div', { class: 'set-chips' }, list.map((e, i) => h('span', { class: 'set-chip' }, `${i + 1}. ${fmtSet(e.sport, e.ex, e.v)}`)))));
    }
    return h('div', { class: 'card px-box' },
      h('div', { class: 'tl-day' }, dayLabel2(day)),
      items.length ? items : h('p', { class: 'small muted' }, '이날은 기록이 없어요.'));
  }
  // 주간 리포트: 위는 모든 운동 공통 요약, 아래는 그 주에 한 종목만 카드로 (종목마다 의미 있는 숫자가 달라서)
  // 같은 운동을 앱과 워치가 둘 다 기록한 날은 큰 쪽 하나만 쳐요 (두 번 더해지지 않게)
  const REP_ICON = { gym: '🏋', run: '🏃', swim: '🏊', tennis: '🎾', badminton: '🏸', cardio: '💗' };
  const REP_ORDER = ['gym', 'run', 'swim', 'tennis', 'badminton', 'cardio'];
  const repName = (k) => (k === 'cardio' ? '유산소' : SPORTS[k]?.name || k);
  function dayAgg(day) {
    const st = s();
    const rec = st.days[day] || {};
    const by = rec.by || {}, hb = rec.hcBy || {};
    const sets = st.workLog.filter((e) => e.day === day);
    const old = !rec.by && !rec.hcBy; // 종목별로 나눠 저장하기 전 기록
    const mx = (k, f) => Math.max(by[k]?.[f] || 0, hb[k]?.[f] || 0);
    const out = {};
    // 헬스 (유산소 제외)
    const gs = sets.filter((e) => e.sport === 'gym' && !isCardioEx('gym', e.ex) && !e.v.tag);
    const parts = {}; const exs = {};
    for (const e of gs) { const pt = groupOf('gym', e.ex); parts[pt] = (parts[pt] || 0) + 1; exs[e.ex] = (exs[e.ex] || 0) + 1; }
    out.gym = { sets: gs.length, vol: gs.reduce((a, e) => a + (e.v.w || 0) * (e.v.r || 0), 0), parts, exs, min: by.gym?.min || 0, boss: by.gym?.boss || 0, on: !!(rec.sp?.gym || gs.length) };
    // 러닝: 앱(GPS·세트) 거리와 워치 거리 중 큰 쪽
    const rs = sets.filter((e) => e.sport === 'run');
    const rKm = Math.max(rec.km || 0, hb.run?.km || 0);
    out.run = { km: rKm, min: mx('run', 'min'), boss: by.run?.boss || 0, on: !!(rec.sp?.run || rKm || hb.run || rs.length) };
    // 수영: 세트 합 · 직접 입력 · 워치 중 큰 쪽 (m)
    const ss = sets.filter((e) => e.sport === 'swim');
    const sEx = {}; for (const e of ss) sEx[e.ex] = (sEx[e.ex] || 0) + 1;
    const sM = Math.max(ss.reduce((a, e) => a + (Number(e.v.d) || 0), 0), rec.swimM || 0, Math.round((hb.swim?.km || 0) * 1000));
    out.swim = { m: sM, min: mx('swim', 'min'), boss: by.swim?.boss || 0, exs: sEx, on: !!(rec.sp?.swim || sM || hb.swim) };
    // 라켓 종목: 경기
    for (const k of MATCH_SPORTS) {
      const ms = (st.matches || []).filter((m) => m.day === day && m.sport === k);
      out[k] = { games: ms.length, wins: ms.filter((m) => m.win).length, sets: ms.reduce((a, m) => a + parseScore(m.score).length, 0), min: mx(k, 'min'), boss: by[k]?.boss || 0, on: !!(rec.sp?.[k] || ms.length || hb[k]) };
    }
    // 유산소 시간: 헬스 유산소(앱) vs 워치의 실내 자전거·걷기·일립티컬 등
    const cs = sets.filter((e) => e.sport === 'gym' && isCardioEx('gym', e.ex));
    const cEx = {}; for (const e of cs) cEx[e.ex] = (cEx[e.ex] || 0) + (Number(e.v.m) || 0);
    const appC = Math.max(cs.reduce((a, e) => a + (Number(e.v.m) || 0), 0), by.cardio?.min || 0);
    const hcC = (hb.cardio?.min || 0) + (old ? rec.hcMin || 0 : 0);
    out.cardio = { min: Math.max(appC, hcC), boss: by.cardio?.boss || 0, exs: cEx, on: !!(appC || hcC) };
    // 공통
    const sportMin = REP_ORDER.reduce((a, k) => a + (out[k].min || 0), 0);
    out.total = { min: old ? Math.max(rec.min || 0, sportMin) : sportMin, boss: rec.boss || 0, pr: rec.pr || 0, steps: rec.steps || 0, on: REP_ORDER.some((k) => out[k].on) || !!Object.keys(rec.sp || {}).length };
    return out;
  }
  function weekStats(wk) {
    const ds = weekDays(wk);
    const W = { ds, days: 0, min: 0, boss: 0, pr: 0, steps: 0, sp: {} };
    for (const k of REP_ORDER) W.sp[k] = { days: 0, min: 0, boss: 0, sets: 0, vol: 0, km: 0, m: 0, games: 0, wins: 0, gsets: 0, parts: {}, exs: {} };
    const addMap = (to, from) => { for (const [k, v] of Object.entries(from || {})) to[k] = (to[k] || 0) + v; };
    for (const d of ds) {
      const a = dayAgg(d);
      if (a.total.on) W.days++;
      W.min += a.total.min; W.boss += a.total.boss; W.pr += a.total.pr; W.steps += a.total.steps;
      for (const k of REP_ORDER) {
        const x = a[k], y = W.sp[k];
        if (!x.on) continue;
        y.days++; y.min += x.min || 0; y.boss += x.boss || 0;
        y.sets += x.sets || 0; y.vol += x.vol || 0; y.km += x.km || 0; y.m += x.m || 0;
        y.games += x.games || 0; y.wins += x.wins || 0;
        if (MATCH_SPORTS.includes(k)) y.gsets += x.sets || 0;
        addMap(y.parts, x.parts); addMap(y.exs, x.exs);
      }
    }
    W.sp.run.km = Math.round(W.sp.run.km * 10) / 10;
    return W;
  }
  let repOff = 0; // 0 = 이번 주, 1 = 지난주
  let repOpen = null; // 펼친 종목 카드 ('주번호:종목')
  // 주간 리포트 종목 카드를 펼쳤을 때: 그 주에 한 날짜별 기록
  function weekDetail(k, ds) {
    const st = s();
    const out = [];
    for (const d of [...ds].reverse()) {
      const a = dayAgg(d)[k]; if (!a?.on) continue;
      const rec = st.days[d] || {};
      const ents = st.workLog.filter((e) => e.day === d && (k === 'cardio' ? e.sport === 'gym' && isCardioEx('gym', e.ex) : e.sport === k && !(k === 'gym' && isCardioEx('gym', e.ex))));
      const extra = [];
      if (k === 'run' && a.km) extra.push(`${Math.round(a.km * 10) / 10}km${a.min ? ` · ${a.min}분` : ''}`);
      if (k === 'swim' && a.m) extra.push(`${a.m.toLocaleString()}m${a.min ? ` · ${a.min}분` : ''}`);
      if (MATCH_SPORTS.includes(k)) for (const m of (st.matches || []).filter((m) => m.day === d && m.sport === k)) extra.push(`${m.kind ? `${m.kind} ` : ''}${m.win ? '승' : '패'}${m.score ? ` ${m.score}` : ''}`);
      if (k === 'cardio' && a.min && !ents.length) extra.push(`유산소 ${a.min}분`);
      if (a.boss) extra.push(`☠ 보스 ${a.boss}마리`);
      if (rec.hcBy?.[k]) extra.push('💗 워치 기록 포함');
      if (ents.length) out.push(dayLogCard(d, ents, { title: false }));
      else out.push(h('div', { class: 'day-log' }, h('div', { class: 'small tl-day2' }, dayLabel2(d))));
      if (extra.length) out[out.length - 1].append(h('div', { class: 'small' }, extra.join(' · ')));
    }
    return h('div', { class: 'rep-detail' }, out.length ? out : h('p', { class: 'small muted' }, '자세한 기록이 없어요.'));
  }
  function reportView(fixedWk) {
    const cur = weekOf(dayKey());
    const off = fixedWk != null ? cur - fixedWk : repOff;
    const wk = cur - off;
    const a = weekStats(wk), b = weekStats(wk - 1);
    const p = weekProgress(wk);
    const diff = (x, y, unit = '') => { const d = Math.round((x - y) * 10) / 10; return d === 0 ? h('span', { class: 'muted' }, ' (=)') : h('span', { class: d > 0 ? 'gold' : 'red' }, ` (${d > 0 ? '+' : ''}${d.toLocaleString()}${unit})`); };
    const row = (label, x, y, unit = '') => h('div', { class: 'rep-row' }, h('span', {}, label), h('b', {}, `${x.toLocaleString()}${unit}`, diff(x, y, unit)));
    const top = (m, n = 3, fmt = (k, v) => `${k} ${v}`) => Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => fmt(k, v)).join(' · ');
    const most = REP_ORDER.filter((k) => a.sp[k].days).sort((x, y) => a.sp[y].days - a.sp[x].days || a.sp[y].min - a.sp[x].min)[0];
    const pace = (km, min) => { if (!km || !min) return null; const sec = Math.round((min * 60) / km); return `${Math.floor(sec / 60)}'${String(sec % 60).padStart(2, '0')}"/km`; };
    function card(k) {
      const x = a.sp[k], y = b.sp[k];
      const rows = [];
      if (k === 'gym') {
        rows.push(row('세트', x.sets, y.sets), row('볼륨', x.vol, y.vol, 'kg'));
        if (x.sets) rows.push(h('div', { class: 'small' }, '부위: ', top(x.parts, 6, (n, v) => `${n} ${v}`)));
        if (x.sets) rows.push(h('div', { class: 'small muted' }, '많이 한 운동: ', top(x.exs, 3, (n, v) => `${n} ${v}세트`)));
      } else if (k === 'run') {
        rows.push(row('거리', x.km, y.km, 'km'));
        const pc = pace(x.km, x.min); if (pc) rows.push(h('div', { class: 'rep-row' }, h('span', {}, '평균 페이스'), h('b', {}, pc)));
      } else if (k === 'swim') {
        rows.push(row('거리', x.m, y.m, 'm'));
        if (Object.keys(x.exs).length) rows.push(h('div', { class: 'small muted' }, '많이 한 것: ', top(x.exs, 3, (n) => n)));
      } else if (MATCH_SPORTS.includes(k)) {
        rows.push(row('경기', x.games, y.games, '경기'));
        if (x.games) rows.push(h('div', { class: 'rep-row' }, h('span', {}, '승 · 패'), h('b', {}, `${x.wins}승 ${x.games - x.wins}패 · 승률 ${Math.round((x.wins / x.games) * 100)}%`)));
        if (x.gsets) rows.push(row('세트', x.gsets, y.gsets));
      } else if (k === 'cardio') {
        if (Object.keys(x.exs).length) rows.push(h('div', { class: 'small muted' }, top(x.exs, 4, (n, v) => `${n} ${v}분`)));
      }
      if (x.min || y.min) rows.push(row(k === 'cardio' ? '유산소 시간' : '운동 시간', x.min, y.min, '분'));
      if (x.boss || y.boss) rows.push(row('보스 처치', x.boss, y.boss, '마리'));
      const open = repOpen === `${wk}:${k}`;
      return h('div', { class: `card px-box rep-card tap ${open ? 'open' : ''}`, onclick: (e) => { if (e.target.closest('.rep-detail')) return; repOpen = open ? null : `${wk}:${k}`; refreshTab(); } },
        h('div', { class: 'row space' }, h('b', {}, `${REP_ICON[k]} ${repName(k)}`), h('span', { class: 'small' }, `${x.days}일`, diff(x.days, y.days, '일'), h('span', { class: 'muted' }, open ? ' ▲' : ' ▼'))),
        ...rows,
        open ? weekDetail(k, a.ds) : h('div', { class: 'small muted rep-more' }, '눌러서 이 주에 한 기록 보기'));
    }
    const cards = REP_ORDER.filter((k) => a.sp[k].days || b.sp[k].days)
      .sort((x, y) => a.sp[y].days - a.sp[x].days || a.sp[y].min - a.sp[x].min || REP_ORDER.indexOf(x) - REP_ORDER.indexOf(y));
    return h('div', {},
      fixedWk == null && h('div', { class: 'chips' }, [[0, '이번 주'], [1, '지난주']].map(([o, l]) => h('button', { class: `chip ${repOff === o ? 'on' : ''}`, onclick: () => { repOff = o; refreshTab(); } }, l))),
      h('div', { class: 'card px-box' },
        h('div', { class: 'row space' }, h('b', {}, off === 1 ? '지난주 요약' : off ? `${off}주 전 요약` : '이번 주 요약'), h('span', { class: 'small muted' }, dayLabel2(a.ds[0]), ' ~ ', dayLabel2(a.ds[6]))),
        h('p', { class: 'small muted' }, `괄호는 ${off ? '그 전 주' : '지난주'}와 비교`),
        row('운동한 날', a.days, b.days, '일'), row('총 운동 시간', a.min, b.min, '분'),
        row('보스 처치', a.boss, b.boss, '마리'), row('최고 기록 경신', a.pr, b.pr, '번'),
        a.steps ? row('걸음 수', a.steps, b.steps, '보') : null,
        most && h('div', { class: 'small', style: { marginTop: '6px' } }, '가장 많이 한 운동: ', h('b', { class: 'gold' }, `${REP_ICON[most]} ${repName(most)} ${a.sp[most].days}일`)),
        h('div', { class: 'small' }, '주간 목표: ', p.list.map((x) => h('span', { class: x.done >= x.need ? 'gold' : 'muted' }, `${x.name} ${Math.min(x.done, x.need)}/${x.need}  `)))),
      cards.length ? cards.map(card) : h('p', { class: 'small muted center' }, off ? '이 주엔 기록이 없어요.' : '이번 주 기록이 아직 없어요. 운동하면 종목별로 정리돼요.'));
  }
  // 운동 하나의 요약 (전체 기록에서 운동 이름을 누르면)
  function exSummaryModal(sport, ex) {
    const list = s().workLog.filter((e) => e.sport === sport && e.ex === ex);
    if (!list.length) return;
    const f0 = fieldsFor(sport, ex)[0];
    const best = list.reduce((b, e) => ((e.v[f0.k] || 0) > (b.v[f0.k] || 0) ? e : b), list[0]);
    const days = [...new Set(list.map((e) => e.day))];
    // 최근 5번 운동한 날의 가장 좋은 세트 (무게 변화)
    const trend = days.slice(0, 5).map((d) => {
      const ds = list.filter((e) => e.day === d);
      const top = ds.reduce((b, e) => (setScore(sport, ex, e.v) > setScore(sport, ex, b.v) ? e : b), ds[0]);
      return h('div', { class: 'rep-row' }, dayLabel2(d), h('span', {}, `${fmtSet(sport, ex, top.v)} `, h('span', { class: 'small muted' }, `· ${ds.length}세트`)));
    });
    modal({ title: `${SPORTS[sport]?.name || ''} · ${ex}`, body: h('div', {},
      h('p', {}, `운동한 날 ${days.length}일 · 총 ${list.length}세트`),
      h('p', {}, '최고 기록: ', h('b', { class: 'gold' }, fmtSet(best.sport, best.ex, best.v)), ' (', dayLabel2(best.day), ')'),
      h('label', {}, '최근 기록 (그날 가장 좋은 세트)'), ...trend),
      actions: [{ label: '닫기', value: true, kind: 'primary' }] });
  }
  // 날짜 하나의 운동 기록 카드 (전체 기록·주간 리포트에서 같이 씀). onlySport: 그 종목만
  function dayLogCard(d, entries, { title = true } = {}) {
    const m = new Map();
    for (const e of entries) { const k = exKey(e.sport, e.ex); if (!m.has(k)) m.set(k, []); m.get(k).push(e); }
    return h('div', { class: title ? 'card px-box' : 'day-log' },
      title ? h('div', { class: 'tl-day' }, dayLabel2(d)) : h('div', { class: 'small tl-day2' }, dayLabel2(d)),
      [...m.values()].map((sets) => {
        const e0 = sets[0];
        const ordered = [...sets].reverse();
        const vol = e0.sport === 'gym' ? ordered.reduce((a, e) => a + (e.v.w || 0) * (e.v.r || 0), 0) : 0;
        return h('div', { class: 'tl-ex' },
          h('div', { class: 'row space' },
            h('button', { class: 'link-btn', onclick: () => exSummaryModal(e0.sport, e0.ex) }, h('b', {}, `${SPORTS[e0.sport]?.name || ''} · ${e0.ex}`)),
            h('span', { class: 'small muted' }, `${sets.length}세트${vol ? ` · 볼륨 ${vol.toLocaleString()}kg` : ''}`)),
          h('div', { class: 'set-chips' }, ordered.map((e, i) => h('button', { class: 'set-chip', onclick: async () => {
            const ok = await modal({ title: '세트 기록', body: h('p', {}, dayLabel2(e.day), ` ${e.ex} ${i + 1}세트: `, h('b', {}, fmtSet(e.sport, e.ex, e.v))), actions: [{ label: '닫기', value: false }, { label: '삭제', value: true, kind: 'danger' }] });
            if (ok) { deleteSet(e.t); refreshTab(); }
          } }, `${i + 1}. ${fmtSet(e.sport, e.ex, e.v)}`))));
      }));
  }
  // 전체 기록: 날짜순 히스토리 (운동 이름을 누르면 그 운동 요약). 처음엔 14일치, '더 보기'로 이어서
  let logDays = 14;
  function allLogView() {
    const log = s().workLog;
    const days = new Map();
    for (const e of log) { if (!days.has(e.day)) days.set(e.day, []); days.get(e.day).push(e); }
    const keys = [...days.keys()];
    return h('div', {},
      h('p', { class: 'small muted' }, '운동 이름을 누르면 최고 기록·변화를, 세트를 누르면 지울 수 있어요.'),
      !log.length && h('p', { class: 'muted center' }, '아직 기록이 없어요. 운동하거나 위의 + 기록 추가로 넣어보세요.'),
      keys.slice(0, logDays).map((d) => dayLogCard(d, days.get(d))),
      keys.length > logDays && h('button', { class: 'btn', style: { width: '100%' }, onclick: () => { logDays += 14; refreshTab(); } }, `더 보기 (${keys.length - logDays}일 더)`));
  }
  // 기록 추가: 운동은 최근 칩 + 분류 탭 + 칸 안 스크롤로 고르고, 헬스는 세트마다 무게·횟수를 따로 한 번에 입력
  async function addRecordManually(prev = {}) {
    const st = s();
    const ids = Object.keys(st.sports);
    let sport = prev.sport && ids.includes(prev.sport) ? prev.sport : st.current?.sport && ids.includes(st.current.sport) ? st.current.sport : ids[0];
    let ex = st.current?.sport === sport ? st.current.name : null;
    let back = prev.back || 0; let count = 1;
    let vals = {}; let rows = null; // rows: 헬스 세트별 [{w, r}, …]
    let cat = null;
    const body = h('div', { class: 'rec-add' });
    const multi = () => sport === 'gym' && !isCardioEx('gym', ex);
    const recentOf = (sp) => [...new Set(st.workLog.filter((e) => e.sport === sp).map((e) => e.ex))].slice(0, 8);
    const initVals = () => {
      const fs = fieldsFor(sport, ex); const last = lastSession(sport, ex);
      vals = {}; for (const f of fs) vals[f.k] = st.setInput[exKey(sport, ex)]?.[f.k] ?? (last ? last.sets[last.sets.length - 1].v[f.k] : f.def);
      // 헬스: 지난번 그 운동의 세트들을 그대로 채워둠 (처음이면 1세트)
      rows = multi() ? (last ? last.sets.map((e) => Object.fromEntries(fs.map((f) => [f.k, e.v[f.k] ?? f.def]))) : [{ ...vals }]) : null;
    };
    const pickEx = (n) => { ex = n; initVals(); paint(); };
    const paint = () => {
      clear(body);
      const groups = exGroups(sport);
      const all = allExOf(sport);
      if (!ex || !all.includes(ex)) { ex = recentOf(sport)[0] || all[0]; initVals(); }
      if (!rows && !Object.keys(vals).length) initVals();
      const cats = Object.entries(groups).filter(([, l]) => l.length).map(([g]) => g);
      if (!cat || !cats.includes(cat)) cat = groupOf(sport, ex) && cats.includes(groupOf(sport, ex)) ? groupOf(sport, ex) : cats[0];
      const chip = (n) => h('button', { class: `chip ${ex === n ? 'on' : ''}`, onclick: () => pickEx(n) }, n);
      const recent = recentOf(sport);
      const fs = fieldsFor(sport, ex);
      const d = dayKey(now() - back * 86400000);
      body.append(
        h('label', {}, '종목'),
        h('div', { class: 'chips' }, ids.map((id) => h('button', { class: `chip ${sport === id ? 'on' : ''}`, onclick: () => { sport = id; ex = null; cat = null; rows = null; vals = {}; paint(); } }, SPORTS[id].name))),
        h('label', {}, '운동 ', h('span', { class: 'gold' }, `· ${ex}`)),
        recent.length ? h('div', { class: 'small muted' }, '최근 한 운동') : null,
        recent.length ? h('div', { class: 'chips' }, recent.map(chip)) : null,
        cats.length > 1 ? h('div', { class: 'chips part-tabs' }, cats.map((g) => h('button', { class: `chip ${cat === g ? 'on' : ''}`, onclick: () => { cat = g; paint(); } }, g))) : null,
        h('div', { class: 'ex-chipbox goal-ex-box' }, h('div', { class: 'chips' }, (groups[cat] || all).map(chip))),
        customAdder(sport, { group: cat, onAdded: (v) => pickEx(v), asButton: true }),
        h('label', {}, '날짜'),
        h('div', { class: 'chips' }, [0, 1, 2, 3, 4, 5, 6].map((b) => h('button', { class: `chip ${back === b ? 'on' : ''}`, onclick: () => { back = b; paint(); } }, b === 0 ? '오늘' : `${b}일 전`))),
        h('p', { class: 'small muted' }, dayLabel2(d)),
      );
      if (multi()) {
        const list = h('div', { class: 'rec-sets' });
        const num = (r, f) => h('input', { class: 'input rs-in', type: 'number', inputmode: 'decimal', min: 0, step: f.step, value: r[f.k] ?? f.def,
          oninput: (e) => { const v = parseFloat(e.target.value); r[f.k] = Number.isFinite(v) ? v : 0; } });
        rows.forEach((r, i) => list.append(h('div', { class: 'rs-row' },
          h('span', { class: 'rs-n' }, `${i + 1}세트`),
          ...fs.flatMap((f, j) => [j ? h('span', { class: 'muted' }, '×') : null, num(r, f), h('span', { class: 'small' }, f.unit)]),
          h('button', { class: 'btn sm rs-del', disabled: rows.length <= 1, onclick: () => { rows.splice(i, 1); paint(); } }, '✕'))));
        body.append(h('label', {}, '세트별 기록'), list,
          h('button', { class: 'btn sm', onclick: () => { rows.push({ ...rows[rows.length - 1] }); paint(); setTimeout(() => body.querySelector('.rs-row:last-child input')?.focus(), 30); } }, '+ 세트 추가 (위 세트 복사)'),
          h('p', { class: 'small muted' }, lastSession(sport, ex) ? '지난번 기록을 채워뒀어요. 숫자만 고치면 돼요.' : ''));
      } else {
        body.append(...fs.map((f) => h('div', { class: 'metric' }, h('label', {}, f.unit), stepper({ value: vals[f.k], step: f.step, unit: f.unit, onchange: (v) => { vals[f.k] = v; } }))),
          h('label', {}, '세트 수'),
          stepper({ value: count, step: 1, min: 1, unit: '세트', onchange: (v) => { count = v; } }));
      }
      // 고른 운동이 스크롤 칸 안에서 보이게
      requestAnimationFrame(() => { const box = body.querySelector('.goal-ex-box'); const on = box?.querySelector('.chip.on'); if (box && on) box.scrollTop = Math.max(0, on.offsetTop - box.offsetTop - 30); });
    };
    paint();
    const res = await modal({ title: '기록 추가', body, wide: true, actions: [{ label: '취소', value: false }, { label: '추가하고 다른 운동도', value: 'more' }, { label: '추가', value: true, kind: 'primary' }] });
    if (!res) return;
    const list = multi() ? rows.map((r) => ({ ...r })) : Array.from({ length: count }, () => ({ ...vals }));
    const n = list.length;
    const t0 = now() - back * 86400000;
    list.forEach((v, i) => st.workLog.push({ t: t0 - (n - i) * 1000, day: dayKey(t0), sport, ex, v }));
    st.workLog.sort((a, b) => b.t - a.t);
    // 달력·통계 반영 (직접 추가한 기록은 최고 기록 보상 없이 기록만)
    const k = exKey(sport, ex);
    const best = Math.max(...list.map((v) => setScore(sport, ex, v)));
    if (best > (st.bests[k] || 0)) st.bests[k] = best;
    if (st.workLog.filter((e) => e.day === dayKey(t0) && e.sport === sport && e.ex === ex).length === n) st.exDays[k] = (st.exDays[k] || 0) + 1;
    const vol = list.reduce((a, v) => a + (v.w || 0) * (v.r || 0), 0);
    const dist = list.reduce((a, v) => a + (v.d || 0), 0);
    st.stats.sets = (st.stats.sets || 0) + n;
    st.stats.volume = (st.stats.volume || 0) + vol;
    if (sport === 'run' && dist) st.stats.runKm = (st.stats.runKm || 0) + dist;
    if (sport === 'swim' && dist) st.stats.swimM = (st.stats.swimM || 0) + dist;
    handleEvents([markDay(sport, { sets: n, vol, km: sport === 'run' ? dist : 0 }, dayKey(t0))]);
    store.save();
    toast(`${ex} ${n}세트 추가`);
    refreshTab();
    if (res === 'more') setTimeout(() => addRecordManually({ sport, back }), 250);
  }


  // ── 업적 탭 ─────────────────────────────────────────
  let achCat = '꾸준함';
  function achTab() {
    const st = s();
    const list = ACH.filter((a) => a.cat === achCat);
    const n = (c) => ACH.filter((a) => a.cat === c && st.ach.got[a.id]).length;
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, `🏆 업적 ${Object.keys(st.ach.got).length}/${ACH.length}`), h('button', { class: 'btn sm', onclick: () => openTab('char') }, '← 캐릭터')),
      h('p', { class: 'small muted' }, '달성한 업적을 누르면 칭호로 달 수 있어요. 칭호는 이름 앞에 붙어요.'),
      h('div', { class: 'chips' }, ACH_CATS.map((c) => h('button', { class: `chip ${achCat === c ? 'on' : ''}`, onclick: () => { achCat = c; refreshTab(); } }, `${c} ${n(c)}/${ACH.filter((a) => a.cat === c).length}`))),
      h('div', { class: 'ach-list' }, list.map((a) => {
        const got = st.ach.got[a.id];
        const v = Math.min(achValue(a), a.goal);
        const secret = a.hidden && !got;
        const on = st.ach.title === a.id;
        return h('button', { class: `ach px-box ${got ? 'got' : ''} ${on ? 'on' : ''} ${a.crazy ? 'crazy' : ''}`, onclick: () => {
          if (!got) return toast(secret ? '숨은 업적이에요. 조건은 비밀!' : `${a.desc} — ${v}/${a.goal}`);
          st.ach.title = on ? null : a.id; store.save(); updateHud(); refreshTab();
          toast(on ? '칭호를 뗐어요' : `칭호 「${a.title}」 장착`, 'good');
        } },
          h('div', { class: 'ach-ic' }, got ? '🏆' : secret ? '❓' : '🔒'),
          h('div', { class: 'ach-body' },
            h('b', {}, secret ? '???' : a.name, a.crazy ? h('span', { class: 'red' }, ' (미친 업적)') : null),
            h('span', { class: 'small muted' }, secret ? '조건은 비밀이에요' : a.desc),
            !secret && h('div', { class: 'bar ach-bar' }, h('i', { style: { width: `${(v / a.goal) * 100}%` } }), h('span', {}, `${v.toLocaleString()}/${a.goal.toLocaleString()}${a.unit ? ` ${a.unit}` : ''}`)),
            h('span', { class: 'small gold' }, `칭호 「${secret ? '???' : a.title}」${a.gold ? ` · +${a.gold}G` : ''}${got ? ` · ${got} 달성` : ''}${on ? ' · 장착 중' : ''}`)));
      })));
  }

  // ── 도감 탭 ─────────────────────────────────────────
  let dexView = 'boss';
  function dexTab() {
    const st = s();
    const bossCard = (b) => {
      const rec = st.dex.bosses[b.id];
      return h('div', { class: `dex-card px-box ${rec ? 'got' : ''}` },
        h('div', { class: 'dex-face' }, rec ? bossFace(b.id, 2) : h('span', { class: 'dex-q' }, '?')),
        h('b', { class: 'small' }, rec ? b.name : '???'),
        h('span', { class: 'small muted' }, `${SPORTS[b.sport].name} · ${b.sport === 'run' ? ['~3km/30분', '~5km/60분', '~10km/90분', '그 이상'][b.tier] : BOSS_TIER_NAMES[b.tier]}`),
        h('span', { class: 'small' }, rec ? `${rec.kills}번 처치 · 첫 ${rec.first.slice(5).replace('-', '/')}` : '아직 못 만났어요'));
    };
    const mobs = Object.keys(MOB_NAMES);
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '📖 도감'), h('button', { class: 'btn sm', onclick: () => openTab('char') }, '← 캐릭터')),
      h('div', { class: 'chips' }, [['boss', `보스 ${Object.keys(st.dex.bosses).length}/${BOSS_DEX.length}`], ['raid', `레이드 ${Object.keys(st.dex.raids || {}).length}/${RAIDS.length}`], ['mob', `몬스터 ${mobs.filter((m) => st.dex.mobs[m]).length}/${mobs.length}`]].map(([k, l]) => h('button', { class: `chip ${dexView === k ? 'on' : ''}`, onclick: () => { dexView = k; refreshTab(); } }, l))),
      dexView === 'raid'
        ? h('div', {},
          h('p', { class: 'small muted' }, '친구와 함께 잡는 레이드 보스예요. 처음 토벌하면 그 보스 전용 오라를 받아요.'),
          h('div', { class: 'dex-grid' }, RAIDS.map((r) => {
            const rec = st.dex.raids?.[r.id];
            const item = raidItemFor(r.id);
            return h('div', { class: `dex-card px-box ${rec ? 'got' : ''}` },
              h('div', { class: 'dex-face' }, rec ? bossFace(r.boss, 2) : h('span', { class: 'dex-q' }, '?')),
              h('b', { class: 'small' }, rec ? r.name : '???'),
              h('span', { class: 'small muted' }, `${r.min}분 · ${r.need}명`),
              h('span', { class: 'small' }, rec ? `${rec.kills}번 토벌 · 첫 ${rec.first.slice(5).replace('-', '/')}` : `첫 토벌 보상: ${item?.name || '-'}`),
              rec?.party?.length ? h('span', { class: 'small muted' }, `함께: ${rec.party.join(', ')}`) : null);
          })))
        : dexView === 'boss'
        ? h('div', {},
          h('p', { class: 'small muted' }, `보스는 종목과 도전 시간(러닝은 거리)마다 달라요. 처음 쓰러뜨리면 +${BOSS_FIRST_GOLD}G와 보스 상자를 확정으로 줘요.`),
          Object.keys(SPORTS).map((sp) => h('div', {}, h('label', {}, SPORTS[sp].name), h('div', { class: 'dex-grid' }, BOSS_DEX.filter((b) => b.sport === sp).map(bossCard)))))
        : h('div', { class: 'dex-grid' }, mobs.map((m) => {
          const n = st.dex.mobs[m];
          return h('div', { class: `dex-card px-box ${n ? 'got' : ''}` },
            h('div', { class: 'dex-face' }, n ? icon(anim(m, 'idle')[0], 2) : h('span', { class: 'dex-q' }, '?')),
            h('b', { class: 'small' }, n ? MOB_NAMES[m] : '???'),
            h('span', { class: 'small muted' }, n ? `${n.toLocaleString()}마리` : '-'));
        })));
  }

  // ── 캐릭터 탭 ───────────────────────────────────────
  function charTab() {
    const st = s();
    const c = CLASSES[st.cls];
    const next = st.tier < 3 ? JOB_LEVELS[st.tier + 1] : null;
    return h('div', { class: 'tab' },
      h('div', { class: 'char-top' },
        h('div', { class: 'char-hero px-box' }, heroCanvas({ body: `${c.body}_${st.gender}`, weapon: cosCache.weapon, tier: st.tier, auraKey: cosCache.aura, cls: st.cls, wscale: cosCache.wscale, pet: cosCache.pet?.pet, scale: 3 })),
        h('div', {},
          h('h3', {}, st.nickname),
          h('p', {}, h('b', { class: 'gold' }, c.titles[st.tier]), ` · ${c.name}`),
          h('p', { class: 'small' }, st.lv >= MAX_LV ? `Lv.${MAX_LV} (최대 레벨)` : `Lv.${st.lv} · 다음 레벨까지 ${xpToNext(st.lv) - st.xp}XP`),
          st.rebirths > 0 && h('p', { class: 'small gold' }, `★ 환생 ${st.rebirths}회`),
          h('p', { class: 'small muted' }, '스킬: ', ...c.skills.map((n, k) => h('span', { class: k <= st.tier ? 'gold' : 'muted', style: { opacity: k <= st.tier ? 1 : 0.5 } }, `${k ? ' · ' : ''}${n}${k > st.tier ? `(${JOB_LEVELS[k]})` : ''}`))),
          h('p', { class: 'small muted' }, next ? `다음 전직: Lv.${next}` : st.lv >= MAX_LV ? '환생할 수 있어요!' : `최종 전직 완료! Lv.${MAX_LV}에 환생할 수 있어요`),
        ),
      ),
      canAdvance() && (() => {
        const cost = advanceCost();
        const have = { gold: st.gold, hearts: st.hearts || 0, gems: st.gems || 0 };
        const ok = !cost || (have.gold >= cost.gold && have.hearts >= cost.hearts && have.gems >= cost.gems);
        const line = (k, ic, how) => h('div', { class: 'rep-row' }, h('span', {}, `${ic} ${how}`), h('b', { class: have[k] >= cost[k] ? 'gold' : 'red' }, `${have[k].toLocaleString()} / ${cost[k].toLocaleString()}`));
        return h('div', { class: 'card px-box' },
          h('b', {}, `★ ${c.titles[st.tier + 1]} 전직 재료`),
          cost && line('gold', '🪙', '골드'), cost && line('hearts', '💗', '유산소(헬스 커넥트·유산소 보스)'), cost && line('gems', '💎', '보석(챌린지·상자)'),
          !ok && h('p', { class: 'small muted' }, '재료가 모자라요. 💗는 유산소 운동, 💎는 득근 챌린지 성공과 황금·전설 상자에서 모을 수 있어요.'),
          advBtn(ok));
      })(),
      canRebirth() && h('button', { class: 'btn primary big glow', onclick: doRebirth }, `✦ 환생하기 (+${rebirthGold(st.rebirths)}G · 💎${rebirthGems(st.rebirths)})`),
      equipSummary(true),
      h('div', { class: 'row', style: { gap: '6px' } },
        h('button', { class: 'btn', style: { flex: 1 }, onclick: () => openTab('ach') }, `🏆 업적 ${Object.keys(st.ach.got).length}/${ACH.length}`),
        h('button', { class: 'btn', style: { flex: 1 }, onclick: () => openTab('dex') }, `📖 도감 ${Object.keys(st.dex.bosses).length}/${BOSS_DEX.length}`)),
      h('div', { class: 'small muted' }, `칭호: ${st.ach.title ? `「${achById(st.ach.title)?.title}」` : '없음'} (업적 화면에서 바꿔요)`),
      h('label', {}, '전직 루트'),
      h('div', { class: 'tier-path' }, c.titles.map((t, k) => h('div', { class: `tier ${k <= st.tier ? 'got' : ''} ${k === st.tier ? 'cur' : ''}` },
        heroCanvas({ body: `${c.body}_${st.gender}`, weapon: c.weapons[k], tier: k, cls: st.cls, scale: 2 }),
        h('b', {}, t), h('span', { class: 'small muted' }, k <= st.tier ? '획득' : `Lv.${JOB_LEVELS[k]}`)))),
      h('label', {}, '기록'),
      h('div', { class: 'stats' },
        stat('운동 완료', st.stats.workouts), stat('출석', st.stats.attends), stat('목표 달성', st.stats.goalsCleared), stat('보스(분)', st.stats.bossMinutes || 0)),
      h('div', { class: 'stats' }, stat('처치', st.stats.kills), stat('이동', `${Math.floor(st.field.meters)}m`), stat('맵', st.field.stage), stat('보스 처치', st.stats.bossClears || 0)),
      h('label', {}, '최근 활동'),
      h('div', { class: 'log' }, st.log.slice(0, 8).map((l) => h('div', { class: 'small' }, h('span', { class: 'muted' }, dayKey(l.t).slice(5).replace('-', '/') + ' '), l.text)),
        !st.log.length && h('p', { class: 'small muted' }, '아직 기록이 없어요.')),
    );
  }
  const stat = (k, v) => h('div', { class: 'stat px-box' }, h('b', {}, v), h('span', { class: 'small muted' }, k));

  // ── 환생 ────────────────────────────────────────────
  async function doRebirth() {
    const st = s();
    let pick = null;
    const opts = h('div', { class: 'rebirth-opts' });
    const paint = () => { clear(opts); for (const [id, c] of Object.entries(CLASSES)) opts.append(h('button', { class: `rebirth-opt px-box ${pick === id ? 'on' : ''}`, onclick: () => { pick = id; paint(); } }, heroCanvas({ body: `${c.body}_${st.gender}`, weapon: c.weapons[0], scale: 2 }), h('b', {}, c.name), id === st.cls && h('span', { class: 'small muted' }, '지금 직업'))); };
    paint();
    const ok = await modal({
      title: '✦ 환생 ✦',
      body: h('div', {},
        h('p', {}, `Lv.1 견습으로 돌아가 새 직업으로 다시 시작해요. 환생 보상으로 `, h('b', { class: 'gold' }, `${rebirthGold(st.rebirths)}G · 💎${rebirthGems(st.rebirths)}`), '를 받아요.'),
        h('p', { class: 'small muted' }, '골드·상점 아이템·펫·기록은 그대로 남고, 이름 옆에 환생 별(★)이 붙어요.'),
        h('label', {}, '다음 직업'), opts),
      actions: [{ label: '취소', value: false }, { label: '환생하기', value: true, kind: 'primary' }],
    });
    if (!ok) return;
    if (!pick) return toast('다음 직업을 골라주세요');
    const r = rebirth(pick);
    if (!r) return;
    lastPortraitKey = ''; updateHud(); closeSheet();
    field.celebrate(`✦ 환생 ${r.n}회차 · ${CLASSES[pick].name} ✦`, 3, { purge: true });
    toast(`환생 보상 +${r.gold}G · 💎${r.gems}`, 'good');
  }

  // ── 상점 ────────────────────────────────────────────
  let shopCat = 'pet';
  // 상점 물건 미리보기 (상점·보스 상자 창 공용)
  // 미리보기: 이미지(🔍)를 누르면 훈련장에서 실제로 어떻게 보이는지
  function previewThumb(it) {
    if (it.kind === 'potion') return h('div', { class: 'shop-prev' }, shopPreview(it));
    return h('div', { class: 'shop-prev zoomable', onclick: (e) => { e.stopPropagation(); openPreview(it); } }, shopPreview(it), h('span', { class: 'zoom-ic' }, '🔍'));
  }
  async function openPreview(it) {
    const st = s();
    const equip = { weapon: shopItem(st.inv.equip.weapon), aura: shopItem(st.inv.equip.aura), trail: shopItem(st.inv.equip.trail), pet: shopItem(st.inv.equip.pet) };
    const wrongCls = it.kind === 'weapon' && it.for !== CLASSES[st.cls].attack;
    if (!wrongCls) equip[it.kind] = it;
    const canvas = trainingCanvas({ cls: st.cls, gender: st.gender, tier: st.tier, equip, focus: it.kind });
    await modal({ title: `🔍 ${it.name}`, wide: true, body: h('div', { class: 'center' }, canvas,
      it.desc ? h('p', { class: 'small' }, it.desc) : null,
      wrongCls ? h('p', { class: 'small red' }, `${{ melee: '전사·도적', arrow: '궁수', magic: '마법사' }[it.for]} 전용 무기라 지금 직업으로는 들 수 없어요.`) : null,
      h('p', { class: 'small muted' }, it.kind === 'aura' && !st.tier ? '오라는 1차 전직부터 보여요. (미리보기는 1차 전직 모습)' : it.kind === 'trail' ? '달릴 때 발밑에 나타나요.' : '다른 장비는 지금 장착한 그대로 보여요.')),
      actions: [{ label: '닫기', value: true }] });
  }
  // ── 장비 설정: 보유한 꾸미기 장착·해제 ──
  let equipCat = 'all';
  const EQUIP_CATS = [['all', '전체'], ['pet', '펫'], ['weapon', '무기'], ['aura', '오라'], ['trail', '발자국']];
  function equipTab() {
    const st = s(); const cls = CLASSES[st.cls];
    const owned = st.inv.owned.map(shopItem).filter((it) => it && it.kind !== 'potion' && (equipCat === 'all' || it.kind === equipCat));
    const order = ['pet', 'weapon', 'aura', 'trail'];
    owned.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || (st.inv.equip[b.kind] === b.id) - (st.inv.equip[a.kind] === a.id));
    const act = (it) => {
      if (it.kind === 'weapon' && it.for !== cls.attack) return h('span', { class: 'small muted' }, '이 직업은 못 들어요');
      const on = st.inv.equip[it.kind] === it.id;
      return h('button', { class: `btn sm ${on ? '' : 'primary'}`, onclick: () => { equipItem(it.kind, on ? null : it.id); updateHud(); refreshTab(); } }, on ? '해제' : '장착');
    };
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '장비 설정'), h('button', { class: 'btn sm', onclick: () => openTab('char') }, '← 캐릭터')),
      equipSummary(false),
      h('div', { class: 'chips' }, EQUIP_CATS.map(([k, l]) => h('button', { class: `chip ${equipCat === k ? 'on' : ''}`, onclick: () => { equipCat = k; refreshTab(); } }, l))),
      h('p', { class: 'small muted' }, '이미지를 누르면 🔍 미리보기로 실제 모습을 볼 수 있어요.'),
      owned.length ? h('div', { class: 'shop-list' }, owned.map((it) => h('div', { class: `shop-item px-box ${st.inv.equip[it.kind] === it.id ? 'on' : ''}` },
        previewThumb(it),
        h('div', { class: 'shop-info' }, h('b', {}, it.name), h('span', { class: 'small muted' }, { pet: '펫', weapon: '무기', aura: '오라', trail: '발자국' }[it.kind])),
        h('div', { class: 'shop-act' }, act(it)))))
        : h('div', { class: 'card px-box center' }, h('p', { class: 'small muted' }, '아직 가진 장비가 없어요.'), h('button', { class: 'btn sm primary', onclick: () => openTab('shop') }, '상점 가기')));
  }
  // 캐릭터 탭의 장착 요약 (누르면 장비 설정으로)
  function equipSummary(link = true) {
    const st = s();
    const nm = (k) => shopItem(st.inv.equip[k])?.name || (k === 'weapon' ? '기본' : '없음');
    const cell = (label, k) => h('div', { class: 'eq-cell' }, h('span', { class: 'eq-k' }, label), h('span', { class: 'eq-k' }, ':'), h('span', { class: 'eq-v' }, nm(k)));
    return h('div', { class: `card px-box eq-card ${link ? 'clickable' : ''}`, onclick: link ? () => openTab('equip') : null },
      h('div', { class: 'card-head' }, h('b', {}, link ? '🛡 장비 설정' : '지금 장착 중'), link ? h('span', { class: 'small gold' }, '바꾸기 ›') : null),
      h('div', { class: 'eq-grid' }, cell('펫', 'pet'), cell('무기', 'weapon'), cell('오라 색', 'aura'), cell('발자국', 'trail')));
  }
  // 재화 설명 말풍선 (누른 칸 바로 아래에)
  const CUR_TIP = {
    gold: '🪙 골드 · 운동, 사냥, 보스, 보물상자에서 모여요. 기본 꾸미기·물약·전직 재료에 써요.',
    hearts: '💗 유산소 · 유산소 운동과 걸음 수로 모여요. 유산소 상점·전직 재료에 써요. (설정 → 헬스 커넥트 연결)',
    gems: '💎 보석 · 득근 챌린지 성공, 황금·전설 보물상자, 환생에서 모여요. 보석 상점·전직 재료에 써요.',
  };
  let tipEl = null;
  function curTip(e, kind) {
    e.stopPropagation();
    const same = tipEl?.dataset.kind === kind;
    tipEl?.remove(); tipEl = null;
    if (same) return;
    const r = e.currentTarget.getBoundingClientRect();
    tipEl = h('div', { class: 'cur-tip px-box', 'data-kind': kind }, CUR_TIP[kind]);
    document.body.append(tipEl);
    const w = Math.min(260, window.innerWidth - 16);
    tipEl.style.width = `${w}px`;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    tipEl.style.left = `${left}px`; tipEl.style.top = `${r.bottom + 8}px`;
    tipEl.style.setProperty('--arrow', `${Math.round(r.left + r.width / 2 - left)}px`);
    const close = () => { tipEl?.remove(); tipEl = null; document.removeEventListener('pointerdown', close, true); };
    setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
    setTimeout(() => { if (tipEl?.dataset.kind === kind) close(); }, 5000);
  }
  function shopPreview(it) {
    const st = s(); const cls = CLASSES[st.cls];
    if (it.kind === 'pet') return icon(`pet_${it.pet}_0`, 3);
    if (it.kind === 'weapon') return icon(it.weapon, 2);
    if (it.kind === 'potion') return icon(it.icon, 3);
    if (it.kind === 'aura') return auraPreview(Math.max(1, st.tier), it.aura, st.cls, `${cls.body}_${st.gender}`, cosCache.weapon);
    return trailPreview(it.trail, `${cls.body}_${st.gender}`);
  }
  function shopTab() {
    const st = s();
    const cls = CLASSES[st.cls];
    const lockLv = (it) => { const l = SHOP_UNLOCK[it.id]; return l && st.lv < l && !st.rebirths ? l : 0; };
    const price = (it) => (it.gems ? `💎${it.gems}` : it.hearts ? `💗${it.hearts}` : `${it.price}G`);
    const action = (it) => {
      if (it.kind === 'potion') {
        const n = st.inv.potions[it.id] || 0;
        return h('div', { class: 'row' },
          h('button', { class: 'btn sm', onclick: () => { const r = buyItem(it.id); if (r.ok) onSpend(it.price); toast(r.ok ? `${it.name} 샀어요` : r.msg, r.ok ? 'good' : 'bad'); updateHud(); refreshTab(); } }, `구매 ${it.price}G`),
          h('button', { class: 'btn sm primary', disabled: !n, onclick: () => { const r = usePotion(it.id); toast(r.ok ? `체력 +${r.healed}` : r.msg, r.ok ? 'good' : 'bad'); updateHud(); refreshTab(); } }, `사용 (${n})`));
      }
      if (it.kind === 'weapon' && it.for !== cls.attack) return h('span', { class: 'small muted' }, owns(it.id) ? '보유 · 이 직업은 못 들어요' : `${{ melee: '전사·도적', arrow: '궁수', magic: '마법사' }[it.for]} 전용`);
      if (!owns(it.id)) {
        if (it.drop) return h('span', { class: 'small muted' }, it.raid ? '⚔ 레이드' : '🎁 보스 상자');
        const l = lockLv(it);
        if (l) return h('span', { class: 'small muted' }, `🔒 Lv.${l}`);
        const can = it.gems ? (st.gems || 0) >= it.gems : it.hearts ? (st.hearts || 0) >= it.hearts : st.gold >= it.price;
        return h('button', { class: `btn sm ${can ? 'primary' : ''}`, onclick: async () => {
          const ok = await modal({ title: '구매할까요?', body: h('p', {}, `${it.name} — `, h('b', { class: 'gold' }, price(it))), actions: [{ label: '취소', value: false }, { label: '구매', value: true, kind: 'primary' }] });
          if (!ok) return;
          if (it.gems) { const pay = await spendGems('shop', it.id, it.gems); if (!pay.ok) { toast(pay.msg, 'bad'); updateHud(); return; } }
          const r = buyItem(it.id, { gemsPaid: !!it.gems }); if (r.ok && !it.hearts && !it.gems) onSpend(it.price);
          toast(r.ok ? `${it.name} 구매·장착 완료! (캐릭터 → 장비 설정에서 바꿀 수 있어요)` : r.msg, r.ok ? 'good' : 'bad'); updateHud(); refreshTab();
        } }, price(it));
      }
      return h('button', { class: 'btn sm', disabled: true }, st.inv.equip[it.kind] === it.id ? '보유 · 장착 중' : '보유');
    };
    const list = shopCat === 'heart' ? SHOP.filter((it) => it.hearts).sort((a, b) => ['pet', 'aura', 'trail', 'weapon'].indexOf(a.kind) - ['pet', 'aura', 'trail', 'weapon'].indexOf(b.kind) || a.hearts - b.hearts) : shopCat === 'gem' ? SHOP.filter((it) => it.gems).sort((a, b) => ['pet', 'aura', 'trail', 'weapon'].indexOf(a.kind) - ['pet', 'aura', 'trail', 'weapon'].indexOf(b.kind) || (a.kind === 'weapon' ? (b.for === cls.attack) - (a.for === cls.attack) : 0) || a.gems - b.gems)
      : SHOP.filter((it) => it.kind === shopCat && !it.hearts && !it.gems).sort((a, b) => (!!a.drop - !!b.drop) || (a.kind === 'weapon' ? (b.for === cls.attack) - (a.for === cls.attack) : 0));
    return h('div', { class: 'tab', onclick: () => onShopClick() },
      h('div', { class: 'tab-head' }, h('h3', {}, '상점'),
        h('div', { class: 'row' }, h('div', { class: 'pill px-box tip-able', onclick: (e) => curTip(e, 'gold') }, icon('coin_anim_f0', 2), h('span', {}, st.gold.toLocaleString())), h('div', { class: 'pill px-box tip-able', onclick: (e) => curTip(e, 'hearts') }, h('span', {}, `💗 ${(st.hearts || 0).toLocaleString()}`)), h('div', { class: 'pill px-box tip-able', onclick: (e) => curTip(e, 'gems') }, h('span', {}, `💎 ${(st.gems || 0).toLocaleString()}`)))),
      h('div', { class: 'chips' }, [...SHOP_TABS, ['heart', '💗 유산소'], ['gem', '💎 보석']].map(([k, l]) => h('button', { class: `chip ${shopCat === k ? 'on' : ''}`, onclick: () => { shopCat = k; refreshTab(); } }, l))),
      h('div', { class: 'small muted' }, {
        pet: '펫은 옆에서 같이 싸워요. 펫이 잡은 몬스터도 골드와 오늘의 사냥 마릿수에 들어가요.',
        weapon: `무기 겉모습만 바뀌어요 (공격력은 전직 단계로 정해져요). ${cls.name}용 무기가 위에 있어요.`,
        aura: `오라 색만 바뀌어요. 모양은 직업(${cls.name}: ${AURA_THEME[st.cls]})과 전직 단계로 정해져요${st.tier ? '' : ' — 미리보기는 1차 전직 모습, 실제로는 1차 전직부터 보여요'}.`,
        trail: '달릴 때 발밑에 효과가 생겨요. 미리보기처럼 보여요.',
        potion: '체력이 줄었을 때 회복해요. 쓰러진 뒤엔 부활(100G)이 필요해요.',
        gem: '💎 보석은 득근 챌린지 성공과 황금·전설 보물상자, 환생에서 모여요.',
        heart: '💗는 유산소 운동과 걸음 수로 모여요. (설정 → 헬스 커넥트 연결)',
      }[shopCat]),
      h('div', { class: 'shop-list' }, shopCat === 'gem' && h('div', { class: 'shop-item px-box' },
        h('div', { class: 'shop-prev nick-thumb' }, '🏷'),
        h('div', { class: 'shop-info' }, h('b', {}, '닉네임 변경권'), h('span', { class: 'small muted' }, `닉네임을 한 번 바꿔요 · 지금: ${st.nickname}`)),
        h('div', { class: 'shop-act' }, h('button', { class: 'btn sm primary', onclick: (e) => { e.stopPropagation(); renameModal(); } }, `💎${NICK_CHANGE_GEMS}`))),
      list.map((it) => h('div', { class: `shop-item px-box ${st.inv.equip[it.kind] === it.id ? 'on' : ''} ${(it.drop && !owns(it.id)) || lockLv(it) ? 'locked' : ''}` },
        previewThumb(it),
        h('div', { class: 'shop-info' }, h('b', {}, it.name), it.desc && h('span', { class: 'small muted' }, it.desc)),
        h('div', { class: 'shop-act' }, action(it))))),
    );
  }

  async function renameModal() {
    const st = s();
    if ((st.gems || 0) < NICK_CHANGE_GEMS) return toast(`💎가 ${NICK_CHANGE_GEMS - (st.gems || 0)}개 부족해요`, 'bad');
    let v = '';
    const msg = h('p', { class: 'small muted' }, `한글·영어·숫자 ${NICK_MIN}~${NICK_MAX}자`);
    const inp = h('input', { class: 'input', maxlength: NICK_MAX, placeholder: '새 닉네임', oninput: (e) => {
      v = e.target.value; const err = v.trim() ? (cleanNick(v) === st.nickname ? '지금 닉네임과 같아요' : nickError(v)) : null;
      msg.textContent = err || `한글·영어·숫자 ${NICK_MIN}~${NICK_MAX}자`; msg.className = `small ${err ? 'red' : 'muted'}`;
    } });
    const ok = await modal({ title: '🏷 닉네임 변경권', body: h('div', {}, h('p', {}, '지금: ', h('b', {}, st.nickname)), inp, msg, h('p', { class: 'small' }, `💎${NICK_CHANGE_GEMS}를 쓰고 바로 바뀌어요.`)),
      actions: [{ label: '취소', value: false }, { label: `💎${NICK_CHANGE_GEMS} 쓰고 바꾸기`, value: true, kind: 'primary' }] });
    if (!ok) return;
    const nick = cleanNick(v);
    const err = nick === st.nickname ? '지금 닉네임과 같아요' : nickError(nick);
    if (err) return toast(err, 'bad');
    const r = await changeNickname(nick, NICK_CHANGE_GEMS);
    if (!r.ok) return toast(r.msg, 'bad');
    st.nickname = nick; store.save(); lastPortraitKey = '';
    toast(`닉네임을 '${nick}'(으)로 바꿨어요`, 'good');
    updateHud(); refreshTab();
  }
  // ── 설정 탭 ─────────────────────────────────────────
  function settingsTab() {
    const st = s();
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '설정')),
      noticeCard(),
      healthCard(),
      DEBUG_TOOLS && h('button', { class: 'btn', onclick: () => { tab = 'debug'; refreshTab(); } }, '🛠 디버그'),
      themeCard(),
      accountCard(),
    );
  }
  async function hcConnectFlow() {
    const r = await connectHealth();
    if (r.ok) { toast('헬스 커넥트 연결!', 'good'); syncHealth().then(() => updateHud()); return true; }
    toast(r.msg, 'bad'); if (r.settings) openHealthSettings();
    return false;
  }
  // 헬스 커넥트 카드
  let hcBusy = false;
  function healthCard() {
    const st = s(); const hs = healthStatus();
    const sync = async () => {
      if (hcBusy) return; hcBusy = true;
      const r = await syncHealth(); hcBusy = false;
      if (r?.error) toast(`동기화 실패: ${r.error}`, 'bad');
      else if (r) toast(r.hearts ? `💗 +${r.hearts} (유산소 ${r.workouts.length}개)` : '새로 가져올 유산소 기록이 없어요');
      updateHud(); refreshTab();
    };
    return h('div', { class: 'card px-box' },
      h('div', { class: 'card-head' }, h('span', {}, '💗'), h('b', {}, '헬스 커넥트')),
      h('p', { class: 'small muted' }, '폰·워치가 잰 유산소(러닝·걷기·자전거·수영·테니스 등)와 걸음 수를 가져와서 💗 하트로 바꿔요. 하트는 상점 "💗 유산소" 칸의 전용 물건을 사는 데만 써요. 연결한 날 이후 기록만 바꿔줘요.'),
      h('p', { class: 'small' }, `💗 ${st.hearts || 0}개 · 유산소 10분당 1 + 1km당 1 (한 번에 최대 30) · 걸음 2000보당 1 (하루 최대 5)`),
      hs.on
        ? h('div', {}, h('p', { class: 'small gold' }, `연결됨 · 마지막 동기화 ${hs.lastSync ? new Date(hs.lastSync).toLocaleString() : '-'}`),
          !(st.stats.heartsEarned > 0) && h('div', { class: 'small px-box', style: { padding: '8px', margin: '6px 0' } },
            h('b', {}, '💡 계속 0개라면'),
            h('p', {}, '용사는 오늘도 득근 중는 헬스 커넥트에 모인 기록만 읽어요. 삼성 헬스·갤럭시 워치 기록이 헬스 커넥트로 넘어가야 해요.'),
            h('p', {}, '① 삼성 헬스 앱 → 오른쪽 위 ⋮ → 설정 → 헬스 커넥트 → 걸음 수·운동·거리 "쓰기" 허용'),
            h('p', {}, '② 아래 "권한 설정"에서 용사는 오늘도 득근 중의 읽기 권한이 켜져 있는지 확인'),
            h('p', { class: 'muted' }, '다른 앱의 권한은 보안상 이 앱이 대신 켤 수 없어서 직접 켜야 해요.')),
          h('div', { class: 'row' }, h('button', { class: 'btn sm primary', onclick: sync }, '지금 가져오기'), h('button', { class: 'btn sm', onclick: () => openHealthSettings() }, '권한 설정')))
        : h('button', { class: 'btn primary', onclick: async () => {
          const r = await connectHealth();
          if (r.ok) { toast('헬스 커넥트 연결! 오늘부터 유산소가 💗로 쌓여요', 'good'); await sync(); }
          else { toast(r.msg, 'bad'); if (r.settings) openHealthSettings(); }
          refreshTab();
        } }, '헬스 커넥트 연결하기'));
  }
  function soundCard() {
    // 끄기 · 작게 · 보통 · 크게 한 줄로 (켜기/끄기와 크기를 따로 고르지 않게)
    const level = (key, volKey) => h('div', { class: 'chips' }, [['off', '끄기'], ...VOLS].map(([v, l]) => {
      const on = v === 'off' ? !sound[key] : sound[key] && sound[volKey] === v;
      return h('button', { class: `chip ${on ? 'on' : ''}`, onclick: () => {
        if (on) return;
        if (v === 'off') sound[key] = false; else { sound[key] = true; sound[volKey] = v; }
        if (key === 'sfx') sound.noti = v === 'off' ? 'silent' : 'pixel'; // 알림음은 효과음 설정을 따름 (끄기 = 무음)
        saveSound(); onVolumeChange(sound, VOLS[VOLS.length - 1][0]);
        if (key === 'sfx' && v !== 'off') sfx(`${s().cls}_skill`);
        refreshTab();
      } }, l);
    }));
    return h('div', {},
      h('div', { class: 'small' }, '배경음악 (맵마다 달라요)'), level('bgm', 'bgmVol'),
      h('div', { class: 'small' }, '효과음 (공격·스킬·타이머·알림음)'), level('sfx', 'sfxVol'),
      h('div', { class: 'small' }, '진동 (세트 완료·강한 몬스터·레벨 업)'),
      h('div', { class: 'chips' }, [[true, '켜기'], [false, '끄기']].map(([v, l]) => h('button', { class: `chip ${(sound.vib !== false) === v ? 'on' : ''}`, onclick: () => { sound.vib = v; saveSound(); if (v) vib('medium'); refreshTab(); } }, l))),
    );
  }

  function themeCard() {
    const cur = document.body.classList.contains('theme-light') ? 'light' : 'dark';
    return h('div', { class: 'card px-box' },
      h('div', { class: 'card-head' }, h('b', {}, '🎨 화면 테마')),
      h('div', { class: 'chips' }, [['dark', '어둡게'], ['light', '밝게 (시험)']].map(([v, l]) => h('button', { class: `chip ${cur === v ? 'on' : ''}`, onclick: () => {
        document.body.classList.toggle('theme-light', v === 'light');
        try { localStorage.setItem('fq.theme', v); } catch {}
        refreshTab();
      } }, l))));
  }
  function pushCard() {
    const on = pushPref();
    return h('div', {},
      h('div', { class: 'chips' }, [[true, '켜기'], [false, '끄기']].map(([v, l]) => h('button', { class: `chip ${on === v ? 'on' : ''}`, onclick: async () => {
        if (on === v) return;
        await setPushPref(v);
        if (v) { await ensureNotifyPermission(); syncDietNotice(); if (s().boss) scheduleEndNotice(); }
        else await cancelAllLocal();
        toast(v ? '푸시 알림을 켰어요' : '푸시 알림을 껐어요'); refreshTab();
      } }, l))),
      h('p', { class: 'small muted' }, '휴식 타이머·보스 사냥·식단·친구 레이드 등 폰 알림 전체를 켜고 꺼요.'));
  }
  // 알림 · 소리 (푸시 알림 · 장소 도착 알림 · 소리를 한 카드로)
  function noticeCard() {
    return h('div', { class: 'card px-box secs' },
      h('div', { class: 'card-head' }, h('b', {}, '🔔 알림 · 소리')),
      h('label', {}, '푸시 알림'), pushCard(),
      h('label', {}, '장소 도착 알림 · 자동 정산'), arriveCard(),
      h('label', {}, '소리 · 진동'), soundCard());
  }
  // ── 계정 (클라우드 백업) ──
  function accountCard() {
    const box = h('div', { class: 'card px-box' }, h('div', { class: 'card-head' }, h('b', {}, '☁ 계정 · 백업')), h('p', { class: 'small muted' }, '확인 중…'));
    getUser().then((u) => {
      while (box.childNodes.length > 1) box.lastChild.remove();
      if (!u) {
        box.append(h('p', { class: 'small' }, '로그인하면 기록이 클라우드에 백업돼요. 폰을 바꿔도 이어할 수 있어요.'),
          h('button', { class: 'btn primary', onclick: () => chooseLogin() }, '카카오 · 구글로 로그인'));
        return;
      }
      if (u.is_anonymous) { // 게스트: 친구·레이드용 계정일 뿐, 사용자 입장에선 클라우드 연동이 아님
        box.firstChild.lastChild.textContent = '👤 계정 · 백업';
        box.append(h('p', { class: 'small' }, '게스트 계정 (친구·레이드용)'),
          h('p', { class: 'small muted' }, '게스트는 다른 폰으로 옮기거나 앱을 지운 뒤 되찾을 수 없어요. 카카오·구글로 로그인하면 기록이 클라우드에 백업돼요. (게스트로 맺은 친구 목록은 새 계정으로 옮겨지지 않아요)'),
          h('div', { class: 'row wrap' },
            h('button', { class: 'btn sm primary', onclick: () => chooseLogin() }, '카카오 · 구글로 로그인'),
            h('button', { class: 'btn sm', onclick: async () => {
              const ok = await modal({ title: '게스트 나가기', body: '게스트로 맺은 친구 목록은 다시 찾을 수 없어요. 이 폰의 기록은 그대로 남아요. 나갈까요?', actions: [{ label: '취소', value: false }, { label: '나가기', value: true, kind: 'danger' }] });
              if (!ok) return;
              await signOut(); toast('게스트 계정에서 나왔어요'); refreshTab();
            } }, '게스트 나가기')));
        return;
      }
      const at = lastSyncAt();
      box.append(h('p', { class: 'small' }, userLabel(u)),
        h('p', { class: 'small muted' }, at ? `마지막 백업: ${dayKey(at).slice(5).replace('-', '/')} ${new Date(at).toTimeString().slice(0, 5)}` : '아직 백업 안 됨'),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn sm primary', onclick: async () => {
            try { const r = await push(); if (r.conflict) await askConflict(r.remote); else toast('☁ 백업했어요', 'good'); } catch (e) { toast(`백업 실패: ${e.message || e}`, 'bad'); }
            refreshTab();
          } }, '지금 백업'),
          h('button', { class: 'btn sm', onclick: async () => {
            try { const r = await fetchRemote(); if (!r) return toast('클라우드에 저장된 기록이 없어요'); await askConflict(r); } catch (e) { toast(`불러오기 실패: ${e.message || e}`, 'bad'); }
          } }, '클라우드 기록 보기'),
          h('button', { class: 'btn sm', onclick: async () => {
            const ok = await modal({ title: '로그아웃', body: '이 폰의 기록은 그대로 남아요. 로그아웃할까요?', actions: [{ label: '취소', value: false }, { label: '로그아웃', value: true, kind: 'primary' }] });
            if (!ok) return;
            toast('☁ 백업하고 로그아웃하는 중…');
            // 마지막 백업은 최대 3초까지만 기다림 (느린 네트워크에서 멈춘 것처럼 보이지 않게)
            try { await Promise.race([pushIfNeeded({ minGap: 0 }), new Promise((r) => setTimeout(r, 3000))]); } catch {}
            await signOut(); toast('로그아웃했어요'); refreshTab();
          } }, '로그아웃'),
          h('button', { class: 'btn sm danger', onclick: async () => {
            const ok = await modal({ title: '계정 삭제', body: h('div', {}, h('p', {}, '계정, 클라우드 백업, 이 폰의 캐릭터와 기록이 모두 지워지고 되돌릴 수 없어요.'), h('p', { class: 'small muted' }, '친구 목록과 레이드 기록도 함께 지워져요. 끝나면 처음 화면으로 돌아가요.')),
              actions: [{ label: '취소', value: false }, { label: '삭제', value: true, kind: 'danger' }] });
            if (!ok) return;
            const done = busy('계정 삭제 중… 잠시만 기다려 주세요'); // 끝날 때까지 다른 버튼을 못 누르게
            try { await deleteAccount(); } catch (e) { done(); toast(`삭제 실패: ${e.message || e}`, 'bad'); refreshTab(); return; }
            done();
            // 폰 데이터도 지우고 처음 화면으로 (로그아웃과 달리 다시 로그인해도 예전 기록이 올라가지 않게)
            await stopTracking(); cancelBossNotices(); destroy(); store.reset(); onReset();
            toast('계정을 삭제했어요');
          } }, '계정 삭제')));
    }).catch(() => { box.lastChild.textContent = '계정 정보를 불러오지 못했어요'; });
    return box;
  }
  function arriveCard() {
    const st = s(); const on = st.autoArrive !== false;
    const places = Object.entries(st.sports).filter(([, sp]) => sp.place);
    return h('div', {},
      h('div', { class: 'chips' }, [[true, '켜기'], [false, '끄기']].map(([v, l]) => h('button', { class: `chip ${on === v ? 'on' : ''}`, onclick: () => {
        st.autoArrive = v; store.save();
        if (v) startArrivalWatch(); else stopArrivalWatch();
        refreshTab();
      } }, l))),
      h('p', { class: 'small muted' }, on
        ? `등록한 장소(${places.map(([, sp]) => sp.place.name).join(', ') || '없음'})에 도착하면 "보스 사냥 시작할까요?" 알림이 와요. 위치를 계속 확인해서 알림창에 "운동 장소에 도착하면…" 표시가 떠 있어요.`
        : '꺼져 있어요. 보스 사냥은 직접 시작해야 해요.'),
      h('p', { class: 'small muted' }, `보스 사냥은 켜기/끄기와 상관없이 장소를 ${BOSS.autoLeaveMin}분 넘게 떠나거나 시간이 다 되면 알아서 정산돼요. 러닝은 목표를 채우거나 ${BOSS.autoIdleMin}분 넘게 멈추면 정산돼요.`));
  }
  function restDayBody() {
    const st = s();
    const max = maxRestDays();
    const cur = restDays();
    const WD = ['일', '월', '화', '수', '목', '금', '토'];
    return h('div', {},
      h('div', { class: 'small' }, `가장 자주 하는 운동이 주 ${maxFreq()}회라 최대 ${max}일까지 정할 수 있어요 (${cur.length}/${max})`),
      h('div', { class: 'chips' }, [1, 2, 3, 4, 5, 6, 0].map((i) => [WD[i], i]).map(([w, i]) => h('button', { class: `chip ${dowCls(i)} ${cur.includes(i) ? 'on' : ''}`, onclick: () => { // 월요일부터
        let r = restDays();
        if (r.includes(i)) r = r.filter((x) => x !== i);
        else if (r.length >= max) return toast(max ? `휴식일은 최대 ${max}일이에요. 다른 요일을 먼저 빼주세요` : '주 7회 하는 운동이 있어서 휴식일을 정할 수 없어요', 'bad');
        else r = [...r, i].sort();
        st.restDays = r; store.save(); restPaint?.();
      } }, w))),
      h('p', { class: 'small muted' }, '휴식일은 아무 운동도 안 해도 되는 날이에요. 이날은 체력이 줄지 않고 공백 일수에서도 빠져요. 종목별 주 N회는 요일이 정해져 있지 않아서, 휴식일이 아닌 날 중에 아무 날이나 채우면 돼요.'));
  }
  function freqEdit(sp) {
    const box = h('div', { class: 'chips' });
    const paint = () => { clear(box); for (let n = 1; n <= 7; n++) box.append(h('button', { class: `chip ${sp.freq === n ? 'on' : ''}`, onclick: () => { sp.freq = n; store.save(); refreshTab(); } }, `${n}`)); };
    paint();
    return box;
  }
  function addSportButton() {
    const left = Object.keys(SPORTS).filter((id) => !s().sports[id]);
    if (!left.length) return null;
    return h('button', { class: 'btn', onclick: () => addSport(left) }, '+ 운동 종목 추가');
  }
  async function addSport(left) {
    const id = await modal({ title: '어떤 운동을 추가할까요?', body: h('div', {}), actions: [...left.map((x) => ({ label: SPORTS[x].name, value: x })), { label: '취소', value: null }] });
    if (!id) return;
    const S = SPORTS[id];
    const cfg = { freq: 3, metrics: {} };
    for (const m of S.metrics) cfg.metrics[m.id] = { cur: m.def, goal: roundTo(m.def * 1.25, m.step, m.def + m.step) };
    const ok = await modal({
      title: `${S.name} 설정`, wide: true,
      body: h('div', {},
        h('label', {}, '주 몇 회?'),
        (() => { const box = h('div', { class: 'chips' }); const p = () => { clear(box); for (let n = 1; n <= 7; n++) box.append(h('button', { class: `chip ${cfg.freq === n ? 'on' : ''}`, onclick: () => { cfg.freq = n; p(); } }, `${n}`)); }; p(); return box; })(),
        h('p', { class: 'small muted' }, '목표(무게·거리·시간 등)는 운동 기록이 쌓이면 목표 탭에서 추천해 드려요.')),
      actions: [{ label: '취소', value: false }, { label: '추가', value: true, kind: 'primary' }],
    });
    if (!ok) return;
    for (const m of S.metrics) { const x = cfg.metrics[m.id]; if (x.goal <= x.cur) x.goal = x.cur + m.step; }
    const t = now();
    const metrics = {};
    for (const [mid, x] of Object.entries(cfg.metrics)) metrics[mid] = { cur: x.cur, goal: x.goal, goalSetAt: t, clearedAt: null };
    s().sports[id] = { freq: cfg.freq, metrics, place: null, sinceWeek: weekOf(dayKey()) }; // 이번 주 목표엔 안 넣고 다음 주부터
    pushLog(`${S.name} 추가`);
    store.save();
    toast(`${S.name} 추가! 주간 목표(주 ${cfg.freq}회)에는 다음 주 월요일부터 들어가요`, 'good');
    refreshTab();
  }

  // ── 디버그 탭 ───────────────────────────────────────
  let hcDiag = [];
  function debugTab() {
    const st = s();
    const out = h('div', { class: 'dbg-out' });
    const act = (label, fn, cls = '') => h('button', { class: `btn sm ${cls}`, onclick: async () => { await fn(); store.save(); updateHud(); refreshTab(); } }, label);
    const section = (title, ...kids) => h('div', { class: 'card px-box' }, h('b', {}, title), ...kids);
    const keys = getKeys();
    let lvInput = st.lv;
    const tierName = (k) => CLASSES[st.cls].titles[k];
    function stepDays(n) {
      const b = { hp: st.hp, lv: st.lv, tier: st.tier, dead: st.dead };
      st.dev.dayOffset += n;
      const msgs = dailyTick();
      const parts = [`HP ${b.hp}→${st.hp}`, `Lv ${b.lv}→${st.lv}${st.lv < b.lv ? ' ↓' : ''}`];
      if (st.tier !== b.tier) parts.push(`${tierName(b.tier)}→${tierName(st.tier)} ↓`);
      if (!b.dead && st.dead) parts.push('💀 쓰러짐');
      (st.dev.sim ||= []).unshift(`${dayKey().slice(5)} (+${n}일) ${parts.join(' · ')}`);
      if (msgs.length) pushLog(`[디버그] ${msgs.join(' / ')}`);
      handleEvents(evalWeeks());
    }
    function setLastWorkout(daysAgo) {
      const t = _dayIndex(dayKey());
      st.lastWorkoutDay = keyOf(t - daysAgo);
      st.lastDecayCheckDay = dayKey(); // 오늘까지는 이미 처리된 걸로 — 다음 날짜 넘기기부터 반영
    }
    function setLevel(lv) {
      st.lv = Math.max(1, Math.min(MAX_LV, lv)); st.xp = 0;
      st.tier = Math.min(st.tier, tierForLevel(st.lv));
    }
    function setBmi(bmi) {
      if (!st.dev.bodyBackup) st.dev.bodyBackup = { body: st.body ? { ...st.body } : null };
      const base = st.body?.height ? st.body : { sex: 'm', age: 30, height: 175 };
      const w = Math.round(bmi * (base.height / 100) ** 2 * 10) / 10;
      const nb = { ...base, weight: w }; delete nb.fatPct; delete nb.fatKg;
      st.body = nb;
      toast(`체중 ${w}kg으로 바꿨어요 (BMI 기준으로 판정)`);
    }

    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '🛠 디버그'), h('button', { class: 'btn sm', onclick: () => { tab = 'settings'; refreshTab(); } }, '◀ 설정')),
      section('위치',
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn sm', onclick: async () => {
            clear(out).append(h('div', {}, '측정 중…'));
            const perm = await locationPermission();
            try {
              const p = await getPosition({ onProgress: (b) => { clear(out).append(h('div', {}, `측정 중… ±${Math.round(b.acc)}m`)); } });
              clear(out).append(
                h('div', {}, `권한: ${perm} · 좌표 ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)} · 정확도 ±${Math.round(p.acc)}m`),
                ...Object.entries(st.sports).filter(([, x]) => x.place).map(([id, x]) => {
                  const r = withinPlace(p, x.place);
                  return h('div', { class: r.ok ? 'gold' : 'red' }, `${SPORTS[id].name} ${x.place.name}: ${r.dist}m / 허용 ${r.allow}m → ${r.ok ? '안' : '밖'}`);
                }));
            } catch (e) { clear(out).append(h('div', { class: 'red' }, `권한: ${perm} · ${e.message}`)); }
          } }, 'GPS 측정'),
        ),
        out,
        h('div', { class: 'small muted' }, `판정: 반경 ${ATTEND_RADIUS_M}m + GPS 오차 최대 ${GPS_TOLERANCE_M}m`),
        h('div', { class: 'small' }, '가짜 위치'),
        h('div', { class: 'chips' }, [[false, '끄기'], ['inside', '장소 안'], ['outside', '장소 밖']].map(([v, l]) =>
          h('button', { class: `chip ${st.dev.fakeLocation === v ? 'on' : ''}`, onclick: async () => {
            st.dev.fakeLocation = v; store.save();
            fakePlace = fakePlace || Object.values(st.sports).find((x) => x.place)?.place || null;
            if (st.boss) await startTracking(); else { await stopArrivalWatch(); startArrivalWatch(); }
            refreshTab();
          } }, l))),
      ),
      section('알림',
        h('div', { class: 'row wrap' },
          act('권한 요청', async () => toast((await ensureNotifyPermission()) ? '알림 허용됨' : '알림 권한 없음')),
          act('알림 테스트', async () => { await ensureNotifyPermission(); await notifyNow(NOTI.TEST, '보스 사냥을 종료해야 경험치가 정산돼요!', '테스트 알림이에요.'); toast('알림 보냄'); }),
        )),
      section('알림음 비교',
        h('p', { class: 'small muted' }, '설정과 상관없이 각 채널로 시스템 알림을 바로 보내요. 두 소리가 다르게 들려야 정상이에요. 채널 목록은 로그에 남아요.'),
        h('div', { class: 'row wrap' },
          act('도트 알림음 채널', async () => { await ensureNotifyPermission(); await notifyTest('pixel'); }),
          act('폰 기본음 채널', async () => { await ensureNotifyPermission(); await notifyTest('default'); }),
          act('앱 안에서 도트 알림음 재생', () => previewDotAlert()))),
      section('헬스 커넥트 진단',
        h('p', { class: 'small muted' }, '최근 7일 헬스 커넥트에 들어있는 걸음·거리·칼로리·운동 기록을 하트 지급 없이 그대로 읽어와요. 삼성 헬스 기록이 넘어오는지 확인용이에요.'),
        h('div', { class: 'row wrap' },
          act('최근 7일 읽어오기', async () => { hcDiag = ['읽는 중…']; refreshTab(); hcDiag = await diagnoseHealth(7); }),
          act('헬스 커넥트 설정 열기', () => openHealthSettings()),
          act('지금 동기화 (하트 지급)', async () => { const r = await syncHealth(); hcDiag = [r?.error ? `실패: ${r.error}` : r ? `운동 ${r.workouts.length}개 · 💗+${r.hearts} · 오늘 걸음 ${r.steps}` : '연결 안 됨']; }),
          act('연결 시작일을 7일 전으로', () => { if (!st.hc?.on) return toast('먼저 연결하세요'); st.hc.since = Date.now() - 7 * 86400000; st.hc.lastSync = st.hc.since; toast('다음 동기화 때 최근 7일 기록도 하트로 바꿔요'); })),
        h('div', { class: 'dbg-out' }, (hcDiag.length ? hcDiag : ['(아직 안 읽었어요)']).map((l) => h('div', {}, l)))),
      section('맵',
        h('div', { class: 'small muted' }, `지금: ${field.mapName()} · 진행 ${field.progress().meters}m / ${field.progress().kills}킬 (다음 맵: ${MAP_CHANGE_METERS}m 또는 ${MAP_CHANGE_KILLS}킬)`),
        h('div', { class: 'chips' }, MAPS.map((m, i) => h('button', { class: `chip ${field.mapIndex() === i ? 'on' : ''}`, onclick: () => { field.forceMapChange(i); toast(`${m.name}(으)로 이동해요 — 모험 탭에서 확인`); setTimeout(refreshTab, 900); } }, m.name))),
        h('div', { class: 'row wrap' }, act('다음 맵', () => field.forceMapChange())),
      ),
      section('시간 · 체력 감소 · 사망 · 강등',
        (() => {
          const t = _dayIndex(dayKey()), gap = t - _dayIndex(st.lastWorkoutDay), g = grace();
          const left = daysUntilDecay();
          return h('div', { class: 'small' },
            h('div', {}, `가상 오늘: ${dayKey()} (+${st.dev.dayOffset}일 +${st.dev.minOffset}분)`),
            h('div', {}, `HP ${st.hp}/${HP_MAX} · Lv.${st.lv} · ${CLASSES[st.cls].titles[st.tier]} · 골드 ${st.gold}`),
            h('div', {}, `마지막 운동 ${st.lastWorkoutDay} (${gap}일 전) · 유예 ${g}일`),
            st.dead
              ? h('div', { class: 'red' }, `💀 쓰러짐 (${keyOf(st.deadDay)}) → 하루 지날 때마다 Lv -1, 전직 기준 아래로 내려가면 직업도 강등`)
              : h('div', { class: left > 0 ? 'gold' : 'red' }, left > 0 ? `체력 감소까지 ${left}일 남음` : `유예 지남 → 하루 지날 때마다 HP -${HP_DECAY_PER_DAY}`));
        })(),
        h('div', { class: 'small' }, '날짜 넘기기 (운동 안 한 채로)'),
        h('div', { class: 'row wrap' }, act('+1일', () => stepDays(1)), act('+3일', () => stepDays(3)), act('+7일', () => stepDays(7)), act('+10분', () => { st.dev.minOffset += 10; })),
        h('div', { class: 'small' }, '상황 만들기'),
        h('div', { class: 'row wrap' },
          act('오늘 운동한 걸로', () => { setLastWorkout(0); toast('유예 기간이 처음부터 다시 시작돼요'); }),
          act('유예 마지막 날로', () => { setLastWorkout(grace()); toast('+1일 하면 체력이 줄기 시작해요'); }),
          act('쓰러지기 직전 (HP 20)', () => { setLastWorkout(grace() + 1); st.hp = Math.min(st.hp, HP_DECAY_PER_DAY); st.dead = false; st.deadDay = null; toast('+1일 하면 쓰러져요'); }),
          act('지금 쓰러지기', () => { st.hp = 0; st.dead = true; st.deadDay = _dayIndex(dayKey()); toast('+1일 할 때마다 레벨이 1씩 떨어져요'); }, 'danger'),
          act('무료 부활', () => { if (!st.dead) return toast('쓰러진 상태가 아니에요'); st.gold += REVIVE_COST; revive(); toast('부활 (골드 차감 없이)', 'good'); }),
          act('HP 가득', () => { if (!st.dead) st.hp = HP_MAX; }),
        ),
        h('div', { class: 'small' }, '시뮬레이션 기록'),
        h('div', { class: 'dbg-out' }, (st.dev.sim || []).slice(0, 12).map((l) => h('div', { class: l.includes('Lv') && l.includes('↓') ? 'red' : '' }, l)), !(st.dev.sim || []).length && h('div', { class: 'muted' }, '날짜를 넘기면 HP·레벨 변화가 여기에 쌓여요')),
        h('div', { class: 'row wrap' }, act('기록 지우기', () => { st.dev.sim = []; }), act('시간 초기화', () => { st.dev.dayOffset = 0; st.dev.minOffset = 0; st.lastDecayCheckDay = dayKey(); })),
      ),
      section('레벨 · 전직',
        h('div', { class: 'small muted' }, `Lv.${st.lv} · EXP ${st.xp}/${xpToNext(st.lv)} · 전직 기준 Lv.${JOB_LEVELS.slice(1).join('/')}`),
        h('div', { class: 'row wrap' },
          act('-10', () => setLevel(st.lv - 10)), act('-1', () => setLevel(st.lv - 1)), act('+1', () => setLevel(st.lv + 1)), act('+10', () => setLevel(st.lv + 10))),
        h('div', { class: 'row' }, h('input', { class: 'input', type: 'number', value: st.lv, style: { width: '90px' }, oninput: (e) => { lvInput = +e.target.value; } }),
          act('레벨 적용', () => setLevel(lvInput | 0))),
        h('div', { class: 'small' }, '직업 단계 (필요하면 레벨도 맞춰 올림)'),
        h('div', { class: 'chips' }, CLASSES[st.cls].titles.map((t, k) => h('button', { class: `chip ${st.tier === k ? 'on' : ''}`, onclick: () => { st.tier = k; if (st.lv < JOB_LEVELS[k]) st.lv = JOB_LEVELS[k]; st.xp = 0; store.save(); updateHud(); refreshTab(); } }, t))),
        h('div', { class: 'row wrap' },
          act('레벨업 직전 EXP', () => { st.xp = xpToNext(st.lv) - 1; }),
          act('EXP +100', () => afterXp(addXp(100))),
          act('골드 +100', () => { st.gold += 100; }),
          act('골드 +1000', () => { st.gold += 1000; }),
          act('💗 +100', () => { st.hearts = (st.hearts || 0) + 100; }),
          act('이번 주 목표 채우기', () => { const p = weekProgress(); const evs = []; for (const x0 of p.list) { const x = x0.id === 'any' ? { ...x0, id: Object.keys(st.sports)[0] } : x0; let n = x.done; for (const d of p.days) { if (n >= x.need) break; if (!st.days[d]?.sp?.[x.id]) { evs.push(markDay(x.id, {}, d)); n++; } } } handleEvents(evs); }),
          act('챌린지 1주 앞당기기', () => { const c = s().challenge; if (!c) return toast('챌린지가 없어요'); const d = new Date(c.start); d.setDate(d.getDate() - 7); c.start = d.toISOString().slice(0, 10); store.save(); runChallengeCheck(); }),
          act('오늘 보스·상자 초기화', () => { const st = s(); for (const k of Object.keys(st.daily.done)) if (k.endsWith('.boss') || k === 'gym.cardio') delete st.daily.done[k]; if (st.chestLog) delete st.chestLog[dayKey()]; toast('오늘 잡은 보스와 받은 상자 수를 초기화했어요'); }),
          act('보물상자 받기 (인증)', () => { const st = s(); st.chestLog = {}; const c = grantChest('verified', '디버그'); if (c) chestGot(c); }),
          act('최고 기록 연출', () => { tab = 'field'; setTimeout(() => handleEvents([{ type: 'pr', ex: '테스트', gold: 0 }]), 300); }),
          act('보스 첫 처치 보상 보기', async () => { const pool = BOSS_DEX.filter((b) => !st.dex.bosses[b.id]); const b = pool[0] || BOSS_DEX[0]; const d = onBossCleared(b.id, {}, {}); await bossRewardModal(b.id, d); }),
          act('환생 직전 (Lv.100 최종 전직)', () => { st.lv = MAX_LV; st.xp = 0; st.tier = 3; st.dead = false; if (st.hp <= 0) st.hp = HP_MAX; }),
          ...CLASSES[st.cls].skills.map((n, k) => act(`스킬: ${n}`, () => { tab = 'field'; setTimeout(() => { if (!field.testSkill(k)) toast('근처에 몬스터가 없어요'); }, 400); })),
          act('전직 연출 보기', () => { tab = 'field'; setTimeout(() => field.celebrate(`★ 전직: ${CLASSES[st.cls].titles[Math.max(1, st.tier)]} ★`, Math.max(1, st.tier)), 300); }),
          act('사냥 임무 리셋', () => { st.daily.huntKills = 0; delete st.daily.done.hunt; }),
          act('목표 추천 창 (헬스)', () => { delete (st.goalAsk || {}).gym; setTimeout(() => maybeAskGoals('gym'), 100); }),
          act('사냥 +19마리', () => { st.daily.huntKills = (st.daily.huntKills || 0) + 19; }),
          act('오늘 미션 리셋', () => { st.daily.done = {}; }),
        )),
      section('몸 · 상태이상',
        (() => {
          const e = bodyEval(st.body); const sts = statuses();
          return h('div', { class: 'small' },
            h('div', {}, st.body?.height ? `키 ${st.body.height}cm · 체중 ${st.body.weight}kg · BMI ${e?.bmi ?? '-'} (${e?.bmiClass ?? '-'})${e?.fatPct != null ? ` · 체지방 ${e.fatPct}%` : ''}` : '몸 정보 없음 (버튼을 누르면 175cm 남성으로 채워요)'),
            sts.length ? h('div', { class: 'red' }, `상태이상: ${sts.map((x) => `${x.name} — ${x.reasons.join(', ')}`).join(' / ')}`) : h('div', { class: 'gold' }, '상태이상 없음'));
        })(),
        h('div', { class: 'row wrap' },
          act('비만 만들기 (BMI 30)', () => setBmi(30)),
          act('비만 전단계 (BMI 24)', () => setBmi(24)),
          act('정상 (BMI 21)', () => setBmi(21)),
          act('원래 몸 정보로', () => { if (!st.dev.bodyBackup) return toast('바꾼 적이 없어요'); st.body = st.dev.bodyBackup.body; st.dev.bodyBackup = null; toast('되돌렸어요'); }),
        ),
        dietActive() ? h('div', { class: 'row wrap' },
          act('오늘 식단 못 지킴', () => { if (!answerDiet(false)) toast('오늘은 이미 답했어요'); }),
          act('오늘 식단 답 지우기', () => { delete st.diet.log[dayKey()]; }),
        ) : h('div', { class: 'small muted' }, '식단 관리가 꺼져 있어요 (미션 탭 몸 관리에서 켜면 식단 상태이상도 테스트 가능)'),
      ),
      section('보스',
        st.boss ? h('div', { class: 'small' },
          h('div', {}, st.boss.mode === 'move' ? `${SPORTS[st.boss.sport].name} · 러닝 ${st.boss.goal.type === 'time' ? `${st.boss.goal.min}분` : `${st.boss.goal.km}km`} · 달린 시간 ${mmss(bossCreditedMs())} · ${(st.boss.distM / 1000).toFixed(2)}km · ${st.boss.lastInside ? '달리는 중' : '멈춤'} (가짜 위치 '장소 안'=달리기, '장소 밖'=멈춤)` : `${SPORTS[st.boss.sport].name} · ${st.boss.durationMin}분 · 인정 ${mmss(bossCreditedMs())} · ${st.boss.lastInside ? '안' : '밖'} · 알림 ${st.boss.alerts}회`),
          h('div', { class: 'dbg-out' }, st.boss.track.slice(0, 10).map((t) => h('div', {}, `${new Date(t.t).toLocaleTimeString()} ${st.boss.mode === 'move' ? `${t.ok ? '이동' : '정지'} +${t.d}m ${t.kmh}km/h` : `${t.ok ? '안' : '밖'} ${t.d ?? '-'}m`} ±${t.acc ?? '-'}m`))),
          h('div', { class: 'row wrap' },
            act('보스 즉사', () => {
              const b = st.boss; b.lastInside = true; b.lastT = now(); b.outsideSince = null;
              if (b.mode === 'move') { b.lastMoveAt = now(); b.insideMs = Math.max(b.insideMs, Math.max(BOSS.minMinutes, b.goal.min || Math.round(b.goal.km * 6.5)) * 60000); if (b.goal.type === 'dist') b.distM = b.goal.km * 1000; }
              else b.insideMs = b.durationMin * 60000;
              tab = 'field'; paintNav();
              setTimeout(() => finishBoss(false), 1800); // 쓰러지는 연출을 보고 정산
            }, 'danger'),
            act('+10분 경과', () => { st.dev.minOffset += 10; }),
            act('추적 재시작', () => startTracking()),
            act('강제 취소', async () => { await stopTracking(); cancelBossNotices(); bossCancel(); syncBgm(); }, 'danger'),
          ))
          : h('div', { class: 'small' },
            h('div', { class: 'muted' }, `진행 중인 보스 없음 · 마지막 위치 ${lastFix ? `±${Math.round(lastFix.acc)}m` : '-'}`),
            h('div', { class: 'row wrap' }, act('테스트 러닝 보스 (1km, 가짜 달리기)', async () => {
              st.dev.fakeLocation = 'inside';
              bossStartMove(Object.keys(st.sports).find((k) => !SPORTS[k].place) || 'run', { type: 'dist', km: 1 });
              syncBgm(); await startTracking(); tab = 'field';
              toast('가짜 위치: 10초마다 약 28m씩 달려요');
            })),
            h('div', { class: 'row wrap' }, act('테스트 보스 시작 (10분, 위치 확인 생략)', () => {
              const id = Object.keys(st.sports).find((k) => st.sports[k].place);
              if (!id) return toast('장소가 등록된 종목이 없어요');
              bossStart(id, 10, null); syncBgm(); tab = 'field';
            })))),
      section('카카오 키 (장소 검색·지도)',
        h('div', { class: 'small muted' }, '비워두면 OpenStreetMap을 써요. JavaScript 키는 카카오 개발자 콘솔에서 SDK 도메인에 https://localhost 등록 필요.'),
        h('label', {}, 'REST API 키'), h('input', { class: 'input', value: keys.kakaoRestKey, oninput: (e) => { keys.kakaoRestKey = e.target.value.trim(); } }),
        h('label', {}, 'JavaScript 키'), h('input', { class: 'input', value: keys.kakaoJsKey, oninput: (e) => { keys.kakaoJsKey = e.target.value.trim(); } }),
        act('키 저장', () => { setKeys(keys); toast('저장했어요. 지도는 앱을 다시 켜면 적용돼요.'); })),
      section('로그',
        h('div', { class: 'dbg-out' }, getLogs().slice(0, 40).map((l) => h('div', { class: l.tag === 'error' ? 'red' : '' }, `${l.t} [${l.tag}] ${l.msg}`)), !getLogs().length && h('div', { class: 'muted' }, '로그 없음')),
        h('div', { class: 'row wrap' }, act('로그 지우기', () => clearLogs()), act('저장 데이터 복사', async () => {
          try { await navigator.clipboard.writeText(JSON.stringify(st, null, 1)); toast('복사했어요'); } catch { toast('복사 실패'); }
        }))),
      h('button', {
        class: 'btn danger', onclick: async () => {
          const ok = await modal({ title: '데이터 초기화', body: h('div', {}, h('p', {}, '이 폰의 캐릭터와 모든 기록이 지워지고, 로그인도 풀려요. 정말 초기화할까요?'),
            h('p', { class: 'small muted' }, '서버에 있는 계정·친구·클라우드 백업은 남아 있어요. 같은 계정으로 다시 로그인하면 그대로 보여요. 서버까지 지우려면 설정 > 계정 삭제를 쓰세요.')),
            actions: [{ label: '취소', value: false }, { label: '초기화', value: true, kind: 'danger' }] });
          if (ok) { await stopTracking(); cancelBossNotices(); try { await signOut(); } catch {} destroy(); store.reset(); onReset(); }
        },
      }, '데이터 초기화'),
    );
  }

  // ── 자리를 비운 동안 사냥 (운동 중일 때만) ─────────────
  // 앱을 내리거나 화면을 끄면 그림(필드)은 멈추지만, 운동 타이머가 돌고 있거나 보스 사냥 중이면
  // 돌아왔을 때 그 시간만큼 사냥한 걸로 정산 (분당 약 5마리, 최대 4시간, 오늘의 사냥 마릿수에 포함)
  const AWAY_KILLS_PER_MIN = 5;
  const sessionActive = () => !!s().boss || (s().ws && s().ws.phase !== 'idle');
  function awayHunt() {
    const st = s();
    const seen = st.seenAt || 0;
    st.seenAt = Date.now();
    if (!seen || !sessionActive() || st.dead) return;
    const ms = Math.min(4 * 3600000, Date.now() - seen);
    if (ms < 60000) return;
    const n = Math.floor((ms / 60000) * AWAY_KILLS_PER_MIN);
    const band = bandForLevel(st.lv);
    let xp = 0, gold = 0, ups = 0, kills = 0, elites = 0;
    for (let i = 0; i < n; i++) {
      const elite = (st.stats.kills + 1) % 12 === 0;
      const r = onKill(elite);
      if (!r) break;
      onMobKill(elite ? band.elite : band.mobs[Math.floor(Math.random() * band.mobs.length)], elite);
      kills++; if (elite) elites++;
      xp += r.gained || 0; gold += r.gold || 0; ups += r.levelUps || 0;
    }
    if (!kills) return;
    st.field.mapKills += kills;
    store.save();
    afterXp({ gained: xp, levelUps: ups });
    updateHud();
    if (st.field.mapKills >= MAP_CHANGE_KILLS) field.forceMapChange();
    setTimeout(() => modal({ title: '⚔ 자리를 비운 동안', body: h('div', {},
      h('p', {}, `${Math.round(ms / 60000)}분 동안 혼자 사냥했어요.`),
      h('p', {}, `몬스터 ${kills}마리${elites ? ` (엘리트 ${elites})` : ''} · `, h('b', { class: 'gold' }, `+${gold}G`)),
      !isDone('hunt') && h('p', { class: 'small muted' }, `오늘의 사냥 ${Math.min(huntKills(), HUNT_MISSION.kills)}/${HUNT_MISSION.kills}${huntReady() ? ' · 미션 탭에서 완료하기!' : ''}`)) }), 500);
  }
  const seenTimer = setInterval(() => { if (!document.hidden) { s().seenAt = Date.now(); } }, 20000);
  // 클라우드 자동 백업: 앱을 보는 동안 5분마다 (바뀐 게 있을 때만)
  const cloudTimer = setInterval(() => { if (!document.hidden) pushIfNeeded().catch(() => {}); }, 5 * 60000);

  // ── 일일 체크 / 앱 복귀 ─────────────────────────────
  function tick() { dailyTick().forEach((m) => toast(m, 'bad')); handleEvents(evalWeeks()); updateHud(); if (tab !== 'field' && tab !== 'debug') refreshTab(); else paintNav(); }
  const tickTimer = setInterval(tick, 60000);
  const onVis = () => {
    if (document.hidden) { s().seenAt = Date.now(); store.save(); scheduleTimerNotices(); timerOngoing(); pushWidget(lastPortraitKey, 0); pushIfNeeded({ minGap: 0 }).catch(() => {}); return; }
    cancelNotify([NOTI.TIMER]);
    autoCheck();
    awayHunt();
    cancelNotify([NOTI.REST, NOTI.WORK_END]);
    tick();
    syncHealth().then((r) => { if (r?.hearts) { toast(`💗 +${r.hearts} (헬스 커넥트 유산소)`, 'good'); updateHud(); } });
    refreshGems().catch(() => {});
    const b = s().boss;
    if (b && !b.lastInside && !b.autoEnding) setTimeout(() => modal({ title: '⚠ 보스 사냥 중이에요', body: h('div', {}, h('p', {}, h('b', {}, '보스 사냥 중이에요')), h('p', { class: 'small muted' }, b.mode === 'move' ? `한동안 움직임이 없어요. ${BOSS.autoIdleMin}분 넘게 멈춰 있으면 자동으로 정산돼요.` : `장소를 벗어난 상태예요. ${BOSS.autoLeaveMin}분 넘게 밖에 있으면 자동으로 정산돼요.`)) }), 300);
  };
  document.addEventListener('visibilitychange', onVis);
  const onAuthCh = () => { if (tab === 'settings' || tab === 'party') refreshTab(); }; // 로그인·로그아웃 직후 화면 바로 갱신
  window.addEventListener('hdg-auth', onAuthCh);

  function syncBgm() { playBgm(s().boss ? 'boss' : MAPS[s().field.map % MAPS.length].bgm); }

  function destroy() {
    playBgm(null);
    field.destroy(); raidUI.destroy(); clearInterval(achTimer); clearInterval(seenTimer); clearInterval(cloudTimer); clearInterval(saveTimer); clearInterval(hudTimer); clearInterval(tickTimer); clearInterval(restTimer); clearInterval(brightTimer);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('hdg-auth', onAuthCh);
  }

  paintNav();
  updateHud();
  syncDietNotice();
  syncBgm();
  if (s().boss) { fakePlace = s().boss.place; startTracking(); dbg('boss', '앱 재시작 — 보스 추적 재개'); setTimeout(autoCheck, 1500); }
  else startArrivalWatch();
  initNotiActions();
  // 도착 감지 → 앱이 켜져 있으면 바로 물어봄
  onArrive((id) => { if (!document.hidden) askArriveBoss(id); });
  // 알림 버튼: 도착 알림의 [보스 사냥 시작], 타이머 알림의 [세트 완료]·[휴식 건너뛰기]
  onNotiAction((action, extra) => {
    if (extra.sport && action === 'later') { skipArrivalToday(extra.sport); return; }
    if (extra.sport && (action === 'boss_start' || action === 'tap')) { setTimeout(() => (action === 'boss_start' ? quickStartBoss(extra.sport) : askArriveBoss(extra.sport)), 400); return; }
    const w = ws();
    if (action === 'set_done' && w.phase === 'work') { completeSet(Date.now()); updateRest(); }
    if (action === 'skip_rest' && w.phase === 'rest') skipRest();
  });
  const first = dailyTick();
  handleEvents(evalWeeks());
  s().seenAtBoot = s().seenAt || 0;
  awayHunt(); // 앱이 꺼졌다 다시 켜진 경우
  // 앱을 완전히 종료했다가 다시 켜면 운동 타이머는 멈춤 (루틴 진행 상황은 그대로라 타이머만 다시 탭하면 이어서 해요)
  // (바로 다시 켠 경우·폰이 잠깐 앱을 정리한 경우는 3분까지 이어서)
  const bootSeen = s().seenAtBoot || 0;
  if (ws().phase !== 'idle' && (Date.now() - bootSeen > 3 * 60000 || (ws().phase === 'work' && Date.now() - ws().workStart > 30 * 60000))) {
    const w = ws(); w.phase = 'idle'; w.workEnd = 0; w.restEnd = 0; w.doneAt = 0; w.advance = false;
    cancelNotify([NOTI.REST, NOTI.WORK_END, NOTI.TIMER]); store.save();
    setTimeout(() => toast('앱을 종료해서 운동 타이머를 멈췄어요. 타이머를 탭하면 다시 시작해요'), 800);
  }
  if (first.length) setTimeout(() => modal({ title: '모험 일지', body: h('div', {}, first.map((m) => h('p', {}, m))) }), 400);
  // 새 주가 시작되면 지난주 리포트를 한 번 보여줌
  const wkNow = weekOf(dayKey());
  if (s().lastReportWeek == null) s().lastReportWeek = wkNow;
  else if (s().lastReportWeek < wkNow) {
    s().lastReportWeek = wkNow; store.save();
    setTimeout(() => modal({ title: '📊 지난주 리포트', wide: true, body: reportView(wkNow - 1) }), first.length ? 1200 : 600);
  }
  syncHealth().then((r) => { if (r?.hearts) toast(`💗 +${r.hearts} (헬스 커넥트 유산소)`, 'good'); updateHud(); });
  // 💎 잔액은 서버 기준으로 맞춤 (밀린 지급도 이때 보냄)
  onGemsChange(() => updateHud());
  refreshGems().then(() => updateHud()).catch(() => {});
  return { destroy };
}
