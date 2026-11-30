// 메인 화면: 필드 + HUD + 하단 메뉴(미션/목표/캐릭터/설정)
import { h, clear, modal, toast, honorConfirm, stepper, fmtDays } from './ui.js';
import { icon, heroCanvas, anim } from './atlas.js';
import { createField } from './field.js';
import {
  SPORTS, CLASSES, TIER_AURA, JOB_LEVELS, REWARD, GOAL_XP, GOAL_LOCK_DAYS,
  REVIVE_COST, HP_MAX, HP_DECAY_PER_DAY, xpToNext, tierForLevel,
} from './data.js';
import {
  store, dailyTick, completeAttend, completeWorkout, clearGoal, setNewGoal, goalLocked,
  goalLockLeftMs, revive, advance, addXp, canAdvance, isDone, onKill, daysUntilDecay, grace, dayKey, now, pushLog,
} from './store.js';
import { getPosition, withinPlace } from './geo.js';
import { pickPlace } from './placePicker.js';
import { roundTo } from './onboarding.js';

export function runGame(root, onReset) {
  const s = () => store.s;
  clear(root);

  const canvas = h('canvas', { class: 'field' });
  const hud = h('div', { class: 'hud' });
  const topRight = h('div', { class: 'hud-right' });
  const center = h('div', { class: 'center-msg' });
  const sheet = h('div', { class: 'sheet px-box hidden' });
  const nav = h('nav', { class: 'bottom-nav' });
  root.append(h('div', { class: 'game' }, canvas, hud, topRight, center, sheet, nav));

  // 필드
  let dirty = false;
  const field = createField(canvas, {
    getState: () => ({ lv: s().lv, cls: s().cls, gender: s().gender, tier: s().tier, dead: s().dead, kills: s().stats.kills, stage: s().field.stage }),
    onKill: (boss) => {
      const r = onKill(boss);
      if (r) { dirty = true; afterXp(r); }
      return r;
    },
  });
  const saveTimer = setInterval(() => { if (dirty) { dirty = false; store.save(); } }, 3000);

  // ── HUD ─────────────────────────────────────────────
  const portrait = h('div', { class: 'portrait px-box' });
  const nameEl = h('div', { class: 'hud-name' });
  const hpFill = h('i'); const hpText = h('span');
  const xpFill = h('i'); const xpText = h('span');
  const advChip = h('button', { class: 'adv-chip hidden', onclick: () => openTab('char') }, '★ 전직 가능!');
  hud.append(
    portrait,
    h('div', { class: 'hud-info' },
      nameEl,
      h('div', { class: 'bar hp' }, hpFill, hpText),
      h('div', { class: 'bar xp' }, xpFill, xpText),
      advChip,
    ),
  );
  const goldEl = h('span');
  const stageEl = h('span');
  topRight.append(
    h('div', { class: 'pill px-box' }, icon('coin_anim_f0', 2), goldEl),
    h('div', { class: 'pill px-box small' }, stageEl),
  );

  let lastPortraitKey = '';
  function updateHud() {
    const st = s();
    const cls = CLASSES[st.cls];
    const key = `${st.cls}${st.gender}${st.tier}${st.dead}`;
    if (key !== lastPortraitKey) {
      lastPortraitKey = key;
      clear(portrait).append(heroCanvas({ body: `${cls.body}_${st.gender}`, weapon: cls.weapons[st.tier], aura: TIER_AURA[st.tier], scale: 2 }));
      portrait.classList.toggle('dead', st.dead);
    }
    nameEl.textContent = `Lv.${st.lv} ${st.nickname} · ${cls.titles[st.tier]}`;
    hpFill.style.width = `${(st.hp / HP_MAX) * 100}%`;
    hpText.textContent = `HP ${st.hp}/${HP_MAX}`;
    const need = xpToNext(st.lv);
    xpFill.style.width = `${(st.xp / need) * 100}%`;
    xpText.textContent = `EXP ${st.xp}/${need}`;
    goldEl.textContent = st.gold;
    stageEl.textContent = `던전 ${st.field.stage}층`;
    advChip.classList.toggle('hidden', !canAdvance());

    clear(center);
    if (st.dead) {
      center.append(h('div', { class: 'dead-box px-box' },
        h('b', { class: 'red' }, '캐릭터가 쓰러졌어요…'),
        h('p', { class: 'small' }, `운동을 오래 쉬면 체력이 줄어요. 쓰러진 동안엔 경험치를 얻을 수 없어요.`),
        h('button', { class: `btn ${st.gold >= REVIVE_COST ? 'primary' : ''}`, onclick: doRevive }, '부활 ', icon('coin_anim_f0', 2), ` ${REVIVE_COST}`),
        st.gold < REVIVE_COST && h('p', { class: 'small muted' }, '골드가 부족해요. 운동 미션을 하면 골드를 받을 수 있어요.'),
      ));
    }
  }
  const hudTimer = setInterval(updateHud, 300);

  function doRevive() {
    if (s().gold < REVIVE_COST) return toast('골드가 부족해요. 미션으로 골드를 모아주세요.');
    if (revive()) { toast('부활했어요! 다시 모험을 떠나요.', 'good'); updateHud(); refreshTab(); }
  }

  // 경험치 획득 후 처리 (레벨업/전직 알림)
  let advNotified = s().tier;
  function afterXp(r) {
    if (r?.levelUps) {
      toast(`레벨 업! Lv.${s().lv}`, 'good');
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

  // ── 하단 메뉴 ─────────────────────────────────────
  const TABS = [
    { id: 'field', label: '모험', icon: 'floor_stairs' },
    { id: 'mission', label: '미션', icon: 'chest_full_open_anim_f0' },
    { id: 'goal', label: '목표', icon: 'flask_big_red' },
    { id: 'char', label: '캐릭터', icon: null },
    { id: 'settings', label: '설정', icon: 'lever_left' },
  ];
  let tab = 'field';
  function paintNav() {
    clear(nav);
    for (const t of TABS) {
      const ic = t.id === 'char' ? icon(anim(`${CLASSES[s().cls].body}_${s().gender}`, 'idle')[0], 2) : icon(t.icon, 2);
      const badge = (t.id === 'mission' && pendingMissions() > 0) || (t.id === 'char' && canAdvance()) || (t.id === 'goal' && clearableGoals() > 0);
      nav.append(h('button', { class: `nav-btn ${tab === t.id ? 'on' : ''}`, onclick: () => openTab(t.id) },
        ic, h('span', {}, t.label), badge && h('i', { class: 'badge' })));
    }
  }
  function openTab(id) {
    tab = (tab === id && id !== 'field') ? 'field' : id;
    paintNav();
    refreshTab();
  }
  function refreshTab() {
    sheet.classList.toggle('hidden', tab === 'field');
    clear(sheet);
    if (tab === 'mission') sheet.append(missionTab());
    if (tab === 'goal') sheet.append(goalTab());
    if (tab === 'char') sheet.append(charTab());
    if (tab === 'settings') sheet.append(settingsTab());
    paintNav();
  }

  function pendingMissions() {
    let n = 0;
    for (const [id, sp] of Object.entries(s().sports)) {
      if (SPORTS[id].place && sp.place && !isDone(`${id}.attend`)) n++;
      if (!isDone(`${id}.workout`)) n++;
    }
    return n;
  }
  function clearableGoals() {
    let n = 0;
    for (const sp of Object.values(s().sports)) for (const m of Object.values(sp.metrics)) if (!goalLocked(m) && !m.clearedAt) n++;
    return n;
  }

  // ── 미션 탭 ───────────────────────────────────────
  function missionTab() {
    const st = s();
    const d = daysUntilDecay();
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '오늘의 미션'), h('span', { class: 'muted small' }, dayKey().slice(5).replace('-', '/'))),
      h('p', { class: `small ${d <= 1 ? 'red' : 'muted'}` },
        d > 0 ? `💡 ${d}일 안에 운동하지 않으면 매일 체력이 ${HP_DECAY_PER_DAY}씩 줄어요.` : `⚠ 운동 공백 중! 매일 체력이 ${HP_DECAY_PER_DAY}씩 줄고 있어요.`),
      st.dead && h('p', { class: 'small red' }, '쓰러진 상태에선 경험치 대신 골드만 받아요. 골드로 부활하세요!'),
      Object.entries(st.sports).map(([id, sp]) => {
        const S = SPORTS[id];
        const rows = [];
        if (S.place) {
          const done = isDone(`${id}.attend`);
          rows.push(missionRow({
            title: `${S.placeLabel} 출석`,
            sub: sp.place ? `📍 ${sp.place.name}` : '장소를 먼저 등록해주세요',
            reward: `+${REWARD.attend.xp}XP · +${REWARD.attend.gold}G`,
            done,
            btn: sp.place ? (done ? '완료' : '출석하기') : '장소 등록',
            onclick: sp.place ? () => doAttend(id) : async () => { const p = await pickPlace(id, null); if (p) { sp.place = p; store.save(); refreshTab(); } },
          }));
        }
        const done = isDone(`${id}.workout`);
        const lvTxt = S.metrics.map((m) => `${m.name.split('(')[0].trim()} ${sp.metrics[m.id].cur}${m.unit}`).join(' · ');
        rows.push(missionRow({
          title: S.workoutText,
          sub: lvTxt,
          reward: `+${REWARD.workout.xp}XP · +${REWARD.workout.gold}G`,
          done,
          btn: done ? '완료' : '완료하기',
          onclick: () => doWorkout(id, lvTxt),
        }));
        return h('div', { class: 'card px-box' }, h('div', { class: 'card-head' }, icon(S.icon, 2), h('b', {}, S.name), h('span', { class: 'muted small' }, `주 ${sp.freq}회`)), rows);
      }),
      h('p', { class: 'muted small center' }, '미션은 매일 자정에 초기화돼요.'),
    );
  }
  function missionRow({ title, sub, reward, done, btn, onclick }) {
    return h('div', { class: `mrow ${done ? 'done' : ''}` },
      h('div', { class: 'mtext' }, h('b', {}, title), h('div', { class: 'small muted' }, sub), h('div', { class: 'small gold' }, reward)),
      h('button', { class: `btn sm ${done ? '' : 'primary'}`, disabled: done, onclick }, btn),
    );
  }
  async function doAttend(id) {
    const sp = s().sports[id];
    try {
      toast('위치 확인 중…');
      let pos;
      if (s().dev.fakeLocation) pos = { lat: sp.place.lat, lng: sp.place.lng, acc: 5 };
      else pos = await getPosition();
      const r = withinPlace(pos, sp.place);
      if (!r.ok) {
        return modal({ title: '출석 실패', body: h('p', {}, `${sp.place.name}에서 약 `, h('b', {}, `${r.dist}m`), ` 떨어져 있어요.`, h('br'), `(${r.allow}m 안에서 출석할 수 있어요)`) });
      }
      const res = completeAttend(id);
      if (res) { toast(`출석 완료! +${res.gained}XP +${res.gold}G`, 'good'); afterXp(res); }
      refreshTab(); updateHud();
    } catch (e) { toast(e.message || '위치 확인 실패'); }
  }
  async function doWorkout(id, lvTxt) {
    const ok = await honorConfirm(`${SPORTS[id].workoutText} (${lvTxt})`, `보상: +${REWARD.workout.xp}XP · +${REWARD.workout.gold}G · 체력 +${REWARD.workout.hp}`);
    if (!ok) return;
    const res = completeWorkout(id);
    if (res) { toast(`운동 완료! +${res.gained}XP +${res.gold}G`, 'good'); afterXp(res); }
    refreshTab(); updateHud();
  }

  // ── 목표 탭 ───────────────────────────────────────
  function goalTab() {
    const st = s();
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '목표')),
      h('p', { class: 'small muted' }, `목표 달성 = 평소 운동의 ${REWARD.goalMultiplier}배(${GOAL_XP}XP) + ${REWARD.goalGold}G. 새로 정한 목표는 ${GOAL_LOCK_DAYS}일 동안 바꾸거나 달성할 수 없어요.`),
      Object.entries(st.sports).map(([id, sp]) => h('div', { class: 'card px-box' },
        h('div', { class: 'card-head' }, icon(SPORTS[id].icon, 2), h('b', {}, SPORTS[id].name)),
        SPORTS[id].metrics.map((meta) => {
          const m = sp.metrics[meta.id];
          const locked = goalLocked(m);
          const pct = Math.min(100, Math.round((m.cur / m.goal) * 100));
          let action;
          if (m.clearedAt) action = h('button', { class: 'btn sm', onclick: () => editGoal(id, meta) }, '새 목표 정하기');
          else if (locked) action = h('button', { class: 'btn sm', disabled: true }, `🔒 ${fmtDays(goalLockLeftMs(m))} 후`);
          else action = h('button', { class: 'btn sm primary', onclick: () => doGoal(id, meta) }, '목표 달성!');
          return h('div', { class: `goal ${m.clearedAt ? 'done' : ''}` },
            h('div', { class: 'goal-line' },
              h('b', {}, meta.name),
              h('span', {}, `${m.cur}${meta.unit} → `, h('b', { class: 'gold' }, `${m.goal}${meta.unit}`)),
            ),
            h('div', { class: 'bar goalbar' }, h('i', { style: { width: `${m.clearedAt ? 100 : pct}%` } }),
              h('span', {}, m.clearedAt ? '달성 완료 ✔' : `목표까지 +${Math.round((m.goal - m.cur) * 100) / 100}${meta.unit}`)),
            h('div', { class: 'goal-act' },
              h('span', { class: 'small muted' }, m.clearedAt ? '다음 목표를 정해보세요' : locked ? '아직은 도전 기간이에요' : `+${GOAL_XP}XP`),
              action,
              !m.clearedAt && !locked && h('button', { class: 'btn sm ghost', onclick: () => editGoal(id, meta) }, '변경'),
            ),
          );
        }),
      )),
    );
  }
  async function doGoal(id, meta) {
    const m = s().sports[id].metrics[meta.id];
    const ok = await honorConfirm(`${meta.name} ${m.goal}${meta.unit} 달성`, `보상: +${GOAL_XP}XP · +${REWARD.goalGold}G`);
    if (!ok) return;
    const res = clearGoal(id, meta.id);
    if (res) {
      toast(`목표 달성!! +${res.gained}XP`, 'good');
      afterXp(res);
      refreshTab(); updateHud();
      setTimeout(() => editGoal(id, meta), 600);
    }
  }
  async function editGoal(id, meta) {
    const m = s().sports[id].metrics[meta.id];
    let v = roundTo(m.cur * 1.15, meta.step, m.cur + meta.step);
    const ok = await modal({
      title: `${meta.name} 새 목표`,
      body: h('div', {},
        h('p', {}, `현재 ${m.cur}${meta.unit}`),
        stepper({ value: v, step: meta.step, min: m.cur + meta.step, unit: meta.unit, onchange: (x) => { v = x; } }),
        h('p', { class: 'small' }, '⚠ 설정 후 ', h('b', { class: 'gold' }, `${GOAL_LOCK_DAYS}일 동안`), ' 변경도, 달성 버튼도 잠겨요.'),
      ),
      actions: [{ label: '취소', value: false }, { label: '이 목표로 확정', value: true, kind: 'primary' }],
    });
    if (!ok) return;
    if (v <= m.cur) return toast('목표는 현재보다 높아야 해요');
    setNewGoal(id, meta.id, v);
    toast(`새 목표 ${v}${meta.unit} 설정!`);
    refreshTab();
  }

  // ── 캐릭터 탭 ─────────────────────────────────────
  function charTab() {
    const st = s();
    const c = CLASSES[st.cls];
    const next = st.tier < 3 ? JOB_LEVELS[st.tier + 1] : null;
    return h('div', { class: 'tab' },
      h('div', { class: 'char-top' },
        h('div', { class: 'char-hero px-box' }, heroCanvas({ body: `${c.body}_${st.gender}`, weapon: c.weapons[st.tier], aura: TIER_AURA[st.tier], scale: 4 })),
        h('div', {},
          h('h3', {}, st.nickname),
          h('p', {}, h('b', { class: 'gold' }, c.titles[st.tier]), ` · ${c.name}`),
          h('p', { class: 'small' }, `Lv.${st.lv} · 다음 레벨까지 ${xpToNext(st.lv) - st.xp}XP`),
          h('p', { class: 'small muted' }, next ? `다음 전직: Lv.${next}` : '최종 전직 완료!'),
        ),
      ),
      canAdvance() && h('button', {
        class: 'btn primary big glow', onclick: async () => {
          const to = c.titles[st.tier + 1];
          if (advance()) {
            await modal({ title: '★ 전직 완료 ★', body: h('div', { class: 'center' }, heroCanvas({ body: `${c.body}_${st.gender}`, weapon: c.weapons[st.tier], aura: TIER_AURA[st.tier], scale: 5 }), h('p', {}, h('b', { class: 'gold' }, to), '(이)가 되었어요!'), h('p', { class: 'small muted' }, '공격력이 강해지고 새 무기와 오라를 얻었어요.')) });
            lastPortraitKey = ''; updateHud(); refreshTab();
          }
        },
      }, `★ ${c.titles[st.tier + 1]}(으)로 전직하기`),
      h('label', {}, '전직 루트'),
      h('div', { class: 'tier-path' }, c.titles.map((t, k) => h('div', { class: `tier ${k <= st.tier ? 'got' : ''} ${k === st.tier ? 'cur' : ''}` },
        heroCanvas({ body: `${c.body}_${st.gender}`, weapon: c.weapons[k], aura: TIER_AURA[k], scale: 2 }),
        h('b', {}, t), h('span', { class: 'small muted' }, k <= st.tier ? '획득' : `Lv.${JOB_LEVELS[k]}`)))),
      h('label', {}, '기록'),
      h('div', { class: 'stats' },
        stat('운동 완료', st.stats.workouts), stat('출석', st.stats.attends), stat('목표 달성', st.stats.goalsCleared), stat('처치', st.stats.kills)),
      h('label', {}, '최근 활동'),
      h('div', { class: 'log' }, st.log.slice(0, 8).map((l) => h('div', { class: 'small' }, h('span', { class: 'muted' }, dayKey(l.t).slice(5).replace('-', '/') + ' '), l.text)),
        !st.log.length && h('p', { class: 'small muted' }, '아직 기록이 없어요.')),
    );
  }
  const stat = (k, v) => h('div', { class: 'stat px-box' }, h('b', {}, v), h('span', { class: 'small muted' }, k));

  // ── 설정 탭 ───────────────────────────────────────
  let devOpen = false;
  function settingsTab() {
    const st = s();
    return h('div', { class: 'tab' },
      h('div', { class: 'tab-head' }, h('h3', {}, '설정')),
      h('label', {}, '닉네임'),
      h('div', { class: 'row' }, h('input', { class: 'input', value: st.nickname, maxlength: 10, onchange: (e) => { const v = e.target.value.trim(); if (v) { st.nickname = v; store.save(); updateHud(); } } })),
      h('label', {}, '내 운동'),
      Object.entries(st.sports).map(([id, sp]) => h('div', { class: 'card px-box' },
        h('div', { class: 'card-head' }, icon(SPORTS[id].icon, 2), h('b', {}, SPORTS[id].name)),
        h('div', { class: 'small' }, '주간 횟수'),
        freqEdit(sp),
        SPORTS[id].place && h('div', { class: 'row space' },
          h('span', { class: 'small' }, sp.place ? `📍 ${sp.place.name}` : '장소 미등록'),
          h('button', { class: 'btn sm', onclick: async () => { const p = await pickPlace(id, sp.place); if (p) { sp.place = p; store.save(); refreshTab(); } } }, sp.place ? '장소 변경' : '장소 등록')),
      )),
      addSportButton(),
      h('div', { class: 'card px-box small' },
        h('b', {}, '체력 규칙'),
        h('p', {}, `주 ${Math.min(7, Object.values(st.sports).reduce((a, x) => a + x.freq, 0))}회 운동 기준, ${grace()}일 넘게 운동 기록이 없으면 하루마다 체력 -${HP_DECAY_PER_DAY}. 체력이 0이 되면 쓰러지고, ${REVIVE_COST}G로 부활할 수 있어요.`),
        h('p', {}, `회복: 출석 +${REWARD.attend.hp}, 운동 완료 +${REWARD.workout.hp}, 목표 달성 +${REWARD.goalHp}`),
      ),
      h('button', { class: 'btn ghost', onclick: () => { devOpen = !devOpen; refreshTab(); } }, devOpen ? '▼ 테스트 도구 닫기' : '▶ 테스트 도구 (개발용)'),
      devOpen && devTools(),
      h('div', { class: 'card px-box small muted' },
        h('b', {}, '크레딧'),
        h('p', {}, '그래픽: 16x16 DungeonTileset II by 0x72 (CC0)'),
        h('p', {}, '글꼴: Galmuri by Lee Minseo (SIL OFL 1.1)'),
        h('p', {}, '지도: © OpenStreetMap contributors · Leaflet'),
      ),
    );
  }
  function freqEdit(sp) {
    const box = h('div', { class: 'chips' });
    const paint = () => { clear(box); for (let n = 1; n <= 7; n++) box.append(h('button', { class: `chip ${sp.freq === n ? 'on' : ''}`, onclick: () => { sp.freq = n; store.save(); paint(); } }, `${n}`)); };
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
        S.metrics.map((m) => h('div', { class: 'metric' },
          h('label', {}, `${m.name} 현재`), stepper({ value: m.def, step: m.step, unit: m.unit, onchange: (v) => { cfg.metrics[m.id].cur = v; } }),
          h('label', {}, '목표'), stepper({ value: cfg.metrics[m.id].goal, step: m.step, unit: m.unit, onchange: (v) => { cfg.metrics[m.id].goal = v; } }))),
        h('p', { class: 'small' }, '⚠ 목표는 ', h('b', { class: 'gold' }, `${GOAL_LOCK_DAYS}일 동안`), ' 변경·달성할 수 없어요.'),
      ),
      actions: [{ label: '취소', value: false }, { label: '추가', value: true, kind: 'primary' }],
    });
    if (!ok) return;
    for (const m of S.metrics) { const x = cfg.metrics[m.id]; if (x.goal <= x.cur) x.goal = x.cur + m.step; }
    const t = now();
    const metrics = {};
    for (const [mid, x] of Object.entries(cfg.metrics)) metrics[mid] = { cur: x.cur, goal: x.goal, goalSetAt: t, clearedAt: null };
    s().sports[id] = { freq: cfg.freq, metrics, place: null };
    pushLog(`${S.name} 추가`);
    store.save();
    refreshTab();
  }
  function devTools() {
    const st = s();
    const act = (label, fn) => h('button', { class: 'btn sm', onclick: () => { fn(); store.save(); updateHud(); refreshTab(); } }, label);
    return h('div', { class: 'card px-box' },
      h('p', { class: 'small muted' }, `가상 날짜: +${st.dev.dayOffset}일 (${dayKey()})`),
      h('div', { class: 'row wrap' },
        act('하루 지나기', () => { st.dev.dayOffset += 1; dailyTick().forEach((m) => toast(m)); }),
        act('7일 지나기', () => { st.dev.dayOffset += 7; dailyTick().forEach((m) => toast(m)); }),
        act('EXP +300', () => { afterXp(addXp(300)); }),
        act('골드 +100', () => { st.gold += 100; }),
        act(st.dev.fakeLocation ? '가짜 위치 끄기' : '가짜 위치 켜기', () => { st.dev.fakeLocation = !st.dev.fakeLocation; }),
      ),
      h('p', { class: 'small muted' }, '가짜 위치: 출석할 때 GPS 대신 등록한 장소 좌표를 사용해요.'),
      h('button', {
        class: 'btn danger', onclick: async () => {
          const ok = await modal({ title: '데이터 초기화', body: '캐릭터와 모든 기록이 지워져요. 정말 초기화할까요?', actions: [{ label: '취소', value: false }, { label: '초기화', value: true, kind: 'danger' }] });
          if (ok) { destroy(); store.reset(); onReset(); }
        },
      }, '데이터 초기화'),
    );
  }

  // ── 일일 체크 ─────────────────────────────────────
  function tick() { dailyTick().forEach((m) => toast(m, 'bad')); updateHud(); if (tab !== 'field') refreshTab(); else paintNav(); }
  const tickTimer = setInterval(tick, 60000);
  const onVis = () => { if (!document.hidden) tick(); };
  document.addEventListener('visibilitychange', onVis);

  function destroy() {
    field.destroy(); clearInterval(saveTimer); clearInterval(hudTimer); clearInterval(tickTimer);
    document.removeEventListener('visibilitychange', onVis);
  }

  paintNav();
  updateHud();
  const first = dailyTick();
  if (first.length) setTimeout(() => modal({ title: '모험 일지', body: h('div', {}, first.map((m) => h('p', {}, m))) }), 400);
  return { destroy };
}
