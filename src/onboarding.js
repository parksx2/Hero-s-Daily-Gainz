import { nickError, cleanNick, NICK_MIN, NICK_MAX } from './nickname.js';
// 최초 실행: 운동 선택 → 개인 설정 → 목표 → 장소 → 캐릭터
import { h, clear, modal, stepper, toast } from './ui.js';
import { icon, heroCanvas, anim, sportIcon } from './atlas.js';
import { SPORTS, CLASSES, TIER_AURA, JOB_LEVELS, GOAL_LOCK_DAYS, GOAL_XP, REWARD } from './data.js';
import { createSave } from './store.js';
import { pickPlace } from './placePicker.js';
import { bodyInfoForm, bodyGoalForm } from './bodyui.js';
import { dayKey } from './store.js';
import { chooseLogin } from './cloudui.js';

export function runOnboarding(root, onDone) {
  const ob = { picked: [], sports: {}, cls: 'warrior', gender: 'm', nickname: '', body: { sex: 'm', age: 30, height: 172, weight: 72 }, bodyGoals: {}, diet: { on: false, meals: { b: '', l: '', d: '' }, log: {} } };
  const steps = [title, chooseSports, setupSports, setupBody, setupGoals, setupPlaces, chooseHero];
  let i = 0;

  function go(n) { i = n; render(); }
  // 클라우드 기록 대신 '새로 시작'을 고르면 바로 캐릭터 만들기로
  window.addEventListener('hdg-newstart', () => { if (i === 0) go(1); });
  function render() {
    clear(root);
    const total = steps.length - 1;
    root.append(h('div', { class: 'ob' },
      i > 0 && h('div', { class: 'ob-top' },
        h('button', { class: 'btn sm ghost', onclick: () => go(i - 1) }, '◀ 이전'),
        h('div', { class: 'ob-prog' }, Array.from({ length: total }, (_, k) => h('i', { class: k < i ? 'on' : '' }))),
      ),
      steps[i](),
    ));
    root.scrollTop = 0;
  }

  // 0. 타이틀
  function title() {
    const heroes = h('div', { class: 'title-heroes' },
      Object.values(CLASSES).map((c, k) => heroCanvas({ body: `${c.body}_m`, weapon: c.weapons[0], scale: 3, frame: k })));
    return h('div', { class: 'ob-title' },
      h('div', { class: 'logo' }, h('span', { class: 'l0' }, '용사는 오늘도'), h('span', { class: 'l1' }, '득근 중'), h('span', { class: 'l2' }, "HERO'S DAILY GAINZ")),
      h('p', { class: 'muted' }, '운동하면 캐릭터가 자란다.'),
      heroes,
      h('button', { class: 'btn primary big', onclick: () => go(1) }, '모험 시작'),
      h('button', { class: 'btn ghost', style: { marginTop: '10px' }, onclick: () => chooseLogin() }, '☁ 계정으로 이어하기'),
    );
  }

  // 1. 운동 선택
  function chooseSports() {
    const grid = h('div', { class: 'sport-grid' });
    const paint = () => {
      clear(grid);
      for (const [id, s] of Object.entries(SPORTS)) {
        const on = ob.picked.includes(id);
        grid.append(h('button', {
          class: `sport-card px-box ${on ? 'on' : ''}`,
          onclick: () => { ob.picked = on ? ob.picked.filter((x) => x !== id) : [...ob.picked, id]; paint(); },
        }, h('div', { class: 'sp-ic' }, icon(s.icon, 3)), h('b', {}, s.name), h('span', { class: 'check' }, on ? '✔' : '')));
      }
    };
    paint();
    return h('div', { class: 'ob-step' },
      h('h2', {}, '지금 하고 있는 운동은?'),
      h('p', { class: 'muted' }, '여러 개 골라도 돼요. 나중에 설정에서 추가할 수 있어요.'),
      grid,
      h('button', {
        class: 'btn primary big', onclick: () => {
          if (!ob.picked.length) return toast('운동을 하나 이상 골라주세요');
          for (const id of ob.picked) {
            if (!ob.sports[id]) {
              const metrics = {};
              for (const m of SPORTS[id].metrics) metrics[m.id] = { cur: m.def, goal: roundTo(m.def * 1.25, m.step, m.def + m.step) };
              ob.sports[id] = { freq: 3, metrics, place: null };
            }
          }
          for (const id of Object.keys(ob.sports)) if (!ob.picked.includes(id)) delete ob.sports[id];
          go(2);
        },
      }, '다음'),
    );
  }

  // 2. 개인 설정: 주 몇 회 + 현재 운동량
  function setupSports() {
    ob.restDays ||= [];
    const restBox = h('div', { class: 'card px-box' });
    // 휴식일: 아무 운동도 안 하는 요일. 최대 (7 - 가장 자주 하는 운동의 주 횟수)일
    const paintRest = () => {
      const maxF = Math.max(1, ...ob.picked.map((id) => ob.sports[id].freq || 0));
      const max = Math.max(0, Math.min(6, 7 - maxF));
      if (ob.restDays.length > max) ob.restDays = ob.restDays.slice(0, max);
      clear(restBox);
      const WD = ['일', '월', '화', '수', '목', '금', '토'];
      restBox.append(
        h('div', { class: 'card-head' }, h('b', {}, '💤 휴식일 (선택)')),
        h('p', { class: 'small muted' }, max ? `아무 운동도 안 하는 날을 골라주세요. 이날은 쉬어도 체력이 줄지 않아요. (최대 ${max}일 · 나중에 미션 탭에서 바꿀 수 있어요)` : '주 7회 하는 운동이 있어서 휴식일을 정할 수 없어요.'),
        max ? h('div', { class: 'chips' }, [1, 2, 3, 4, 5, 6, 0].map((i) => h('button', {
          class: `chip ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''} ${ob.restDays.includes(i) ? 'on' : ''}`, onclick: () => {
            if (ob.restDays.includes(i)) ob.restDays = ob.restDays.filter((x) => x !== i);
            else if (ob.restDays.length >= max) return toast(`휴식일은 최대 ${max}일이에요`, 'bad');
            else ob.restDays = [...ob.restDays, i].sort();
            paintRest();
          },
        }, WD[i]))) : null);
    };
    paintRest();
    return h('div', { class: 'ob-step' },
      h('h2', {}, '일주일에 몇 번 하나요?'),
      h('p', { class: 'muted' }, '운동마다 주 몇 회 하는지만 골라주세요. 목표(무게·거리 등)는 운동 기록이 쌓이면 추천해 드려요.'),
      ob.picked.map((id) => {
        const s = SPORTS[id], cfg = ob.sports[id];
        return h('div', { class: 'card px-box' },
          h('div', { class: 'card-head' }, sportIcon(s.icon), h('b', {}, s.name)),
          freqChips(cfg, () => paintRest()),
        );
      }),
      restBox,
      h('button', {
        class: 'btn primary big', onclick: () => {
          // 목표가 현재보다 작으면 자동 보정
          for (const id of ob.picked) for (const m of SPORTS[id].metrics) {
            const x = ob.sports[id].metrics[m.id];
            if (x.goal <= x.cur) x.goal = roundTo(x.cur * 1.25, m.step, x.cur + m.step);
          }
          go(3);
        },
      }, '다음'),
    );
  }

  function freqChips(cfg, onChange) {
    const box = h('div', { class: 'chips' });
    const paint = () => {
      clear(box);
      for (let n = 1; n <= 7; n++) {
        box.append(h('button', { class: `chip ${cfg.freq === n ? 'on' : ''}`, onclick: () => { cfg.freq = n; paint(); onChange?.(); } }, `${n}회`));
      }
    };
    paint();
    return box;
  }

  // 3. 내 몸 정보
  function setupBody() {
    return h('div', { class: 'ob-step' },
      h('h2', {}, '내 몸 정보'),
      h('p', { class: 'muted' }, '키·몸무게로 비만 여부를 판단해 캐릭터 상태에 반영해요. 이 정보는 이 폰에만 저장돼요.'),
      h('div', { class: 'card px-box' }, bodyInfoForm(ob.body)),
      h('button', { class: 'btn primary big', onclick: () => { ob.gender = ob.body.sex; go(4); } }, '다음'),
    );
  }

  // 4. 몸 목표 (선택) — 운동 목표는 기록이 쌓인 뒤 목표 탭에서 추천
  function bodyBox() {
    const box = h('div', {});
    const paint = () => {
      clear(box);
      box.append(h('div', { class: 'chips' }, [[false, '나중에 정할게요'], [true, '지금 정하기']].map(([v, l]) => h('button', { class: `chip ${!!ob.bodyOn === v ? 'on' : ''}`, onclick: () => { ob.bodyOn = v; paint(); } }, l))));
      if (ob.bodyOn) box.append(h('div', { class: 'card px-box' }, h('div', { class: 'card-head' }, icon('flask_big_green', 2), h('b', {}, '몸 목표')), bodyGoalForm(ob.body, ob.bodyGoals, ob.diet)));
    };
    paint();
    return box;
  }
  function setupGoals() {
    return h('div', { class: 'ob-step' },
      h('h2', {}, '몸 목표 (선택)'),
      h('p', { class: 'muted' }, `목표 몸무게를 정하고 달성하면 ${GOAL_XP}XP를 받아요. 나중에 목표 탭에서 정해도 돼요.`),
      bodyBox(),
      h('button', {
        class: 'btn primary big', onclick: async () => {
          if (!ob.bodyOn) { ob.bodyGoals = {}; ob.diet.on = false; go(ob.picked.some((id) => SPORTS[id].place) ? 5 : 6); return; }
          if (ob.diet.on && !Object.values(ob.diet.meals).some((x) => x.trim())) return toast('식단을 한 끼 이상 적어주세요');
          const ok = await modal({
            title: '⚠ 잠깐!',
            body: h('div', {},
              h('p', {}, `한 번 설정한 목표는 `, h('b', { class: 'gold' }, `${GOAL_LOCK_DAYS}일 동안 변경할 수 없어요.`)),
              h('p', {}, '목표는 하루아침에 달성할 수 없으니, 그동안 목표 달성 버튼도 잠겨 있어요.'),
              h('p', { class: 'muted' }, '정말 이 목표로 시작할까요?'),
            ),
            actions: [{ label: '다시 볼게요', value: false }, { label: '이 목표로 확정', value: true, kind: 'primary' }],
          });
          if (ok) go(ob.picked.some((id) => SPORTS[id].place) ? 5 : 6);
        },
      }, '다음'),
    );
  }

  // 5. 장소 등록 (GPS 출석용)
  function setupPlaces() {
    const box = h('div', {});
    const paint = () => {
      clear(box);
      for (const id of ob.picked.filter((x) => SPORTS[x].place)) {
        const s = SPORTS[id], cfg = ob.sports[id];
        box.append(h('div', { class: 'card px-box' },
          h('div', { class: 'card-head' }, sportIcon(s.icon), h('b', {}, `${s.name} · ${s.placeLabel}`)),
          cfg.place ? h('p', {}, '📍 ', h('b', {}, cfg.place.name)) : h('p', { class: 'muted' }, '아직 등록 안 함'),
          h('button', { class: 'btn', onclick: async () => { const p = await pickPlace(id, cfg.place); if (p) { cfg.place = p; paint(); } } },
            cfg.place ? '장소 바꾸기' : `${s.placeLabel} 등록`),
        ));
      }
    };
    paint();
    return h('div', { class: 'ob-step' },
      h('h2', {}, '운동 장소 등록'),
      h('p', { class: 'muted' }, `등록한 장소 근처에서 "출석"을 누르면 GPS로 확인해 +${REWARD.attend.xp}XP를 줘요. 나중에 등록해도 돼요.`),
      box,
      h('button', { class: 'btn primary big', onclick: () => go(6) }, '다음'),
    );
  }

  // 6. 캐릭터 선택
  function chooseHero() {
    const grid = h('div', { class: 'class-grid' });
    const path = h('div', { class: 'tier-path' });
    const genderBox = h('div', { class: 'chips' });
    const paint = () => {
      clear(grid);
      for (const [id, c] of Object.entries(CLASSES)) {
        grid.append(h('button', { class: `class-card px-box ${ob.cls === id ? 'on' : ''}`, onclick: () => { ob.cls = id; paint(); } },
          heroCanvas({ body: `${c.body}_${ob.gender}`, weapon: c.weapons[0], scale: 3 }),
          h('b', {}, c.name), h('span', { class: 'small muted' }, c.desc)));
      }
      clear(genderBox);
      [['m', '남'], ['f', '여']].forEach(([g, label]) => genderBox.append(
        h('button', { class: `chip ${ob.gender === g ? 'on' : ''}`, onclick: () => { ob.gender = g; paint(); } }, label)));
      clear(path);
      const c = CLASSES[ob.cls];
      c.titles.forEach((t, k) => path.append(h('div', { class: 'tier' },
        heroCanvas({ body: `${c.body}_${ob.gender}`, weapon: c.weapons[k], tier: k, cls: ob.cls, scale: 2 }),
        h('b', {}, t), h('span', { class: 'small muted' }, `Lv.${JOB_LEVELS[k]}`))));
    };
    paint();
    const nickMsg = h('p', { class: 'small muted' }, `한글·영어·숫자 ${NICK_MIN}~${NICK_MAX}자 · ⚠ 한 번 정하면 바꿀 수 없어요`);
    const name = h('input', { class: 'input', maxlength: NICK_MAX, placeholder: `닉네임 (${NICK_MIN}~${NICK_MAX}자)`, value: ob.nickname, oninput: (e) => {
      ob.nickname = e.target.value;
      const err = ob.nickname.trim() ? nickError(ob.nickname) : null;
      nickMsg.textContent = err || `한글·영어·숫자 ${NICK_MIN}~${NICK_MAX}자 · ⚠ 한 번 정하면 바꿀 수 없어요`;
      nickMsg.className = `small ${err ? 'red' : 'muted'}`;
    } });
    return h('div', { class: 'ob-step' },
      h('h2', {}, '직업 선택'),
      grid,
      h('label', {}, '성별'), genderBox,
      h('label', {}, '전직 루트'), path,
      h('label', {}, '닉네임'), name, nickMsg,
      h('button', {
        class: 'btn primary big', onclick: () => {
          const nick = cleanNick(ob.nickname);
          const err = nickError(nick);
          if (err) return toast(err, 'bad');
          const t = Date.now();
          const goals = {};
          for (const [k, g] of Object.entries(ob.bodyGoals)) {
            if (k.startsWith('_') || !g) continue;
            const cur = k === 'weight' ? ob.body.weight : k === 'muscle' ? ob.body.muscle : (g.unit === 'kg' ? ob.body.fatKg : ob.body.fatPct);
            if (cur == null) continue;
            goals[k] = { target: g.target, unit: g.unit, dueDay: g.dueDay, dir: g.target > cur ? 'up' : 'down', goalSetAt: t, clearedAt: null, start: cur };
          }
          const diet = { ...ob.diet, since: t, until: goals.weight?.dueDay || null };
          createSave({ nickname: nick, cls: ob.cls, gender: ob.gender, sports: ob.sports, body: ob.body, bodyGoals: goals, diet, restDays: ob.restDays || [] });
          onDone();
        },
      }, '캐릭터 생성'),
    );
  }

  render();
}

export function roundTo(v, step, min) {
  const r = Math.round(Math.round(v / step) * step * 100) / 100;
  return Math.max(r, min);
}
export { anim };
