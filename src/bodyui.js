// 몸 정보 / 몸 목표 / 식단 입력 폼 (온보딩과 앱 안에서 같이 사용)
import { h, clear, stepper } from './ui.js';
import { BODY, bodyEval } from './data.js';
import { dayKey, now } from './store.js';

const round1 = (v) => Math.round(v * 10) / 10;

// b: { sex, age, height, weight, muscle?, fatPct?, fatKg? } 를 직접 수정
export function bodyInfoForm(b, { withSexAge = true } = {}) {
  const box = h('div', {});
  const result = h('div', { class: 'body-eval' });
  const opt = { on: b.muscle != null || b.fatPct != null || b.fatKg != null, fatUnit: b.fatKg != null ? 'kg' : 'pct' };
  const showEval = () => {
    clear(result);
    const e = bodyEval(b);
    if (!e) return;
    result.append(
      h('div', {}, `BMI ${e.bmi} · ${e.bmiClass}`, e.fatPct != null ? ` · 체지방률 ${e.fatPct}%` : ''),
      h('div', { class: e.obese ? 'red' : 'gold' }, e.obese ? `⚠ ${e.basis} 기준 비만 → 캐릭터에 '비만' 상태이상` : `✔ ${e.basis} 기준 비만 아님`),
      h('div', { class: 'small muted' }, e.basis === 'BMI' ? '골격근·체지방을 넣으면 근육량까지 반영해 더 정확하게 판정해요.' : '체지방률 기준 남 25% · 여 30% 이상을 비만으로 봐요 (참고용).'),
    );
  };
  const paint = () => {
    clear(box);
    if (withSexAge) {
      box.append(
        h('label', {}, '성별'),
        h('div', { class: 'chips' }, [['m', '남'], ['f', '여']].map(([v, l]) => h('button', { class: `chip ${b.sex === v ? 'on' : ''}`, onclick: () => { b.sex = v; paint(); } }, l))),
        h('label', {}, '나이'), stepper({ value: b.age, step: 1, min: 10, unit: '세', onchange: (v) => { b.age = v; } }),
      );
    }
    box.append(
      h('label', {}, '키'), stepper({ value: b.height, step: 1, min: 100, unit: 'cm', onchange: (v) => { b.height = v; showEval(); } }),
      h('label', {}, '몸무게'), stepper({ value: b.weight, step: 0.1, min: 20, unit: 'kg', onchange: (v) => { b.weight = v; if (opt.fatUnit === 'kg') {} showEval(); } }),
      h('label', {}, '인바디 수치 (선택)'),
      h('div', { class: 'chips' }, [[false, '안 넣을래요'], [true, '넣을래요']].map(([v, l]) => h('button', {
        class: `chip ${opt.on === v ? 'on' : ''}`, onclick: () => {
          opt.on = v;
          if (!v) { delete b.muscle; delete b.fatPct; delete b.fatKg; }
          else { b.muscle ??= round1(b.weight * (b.sex === 'f' ? 0.38 : 0.44)); if (b.fatPct == null && b.fatKg == null) b.fatPct = b.sex === 'f' ? 28 : 20; }
          paint();
        },
      }, l))),
    );
    if (opt.on) {
      box.append(
        h('label', {}, '골격근량'), stepper({ value: b.muscle, step: 0.1, min: 5, unit: 'kg', onchange: (v) => { b.muscle = v; showEval(); } }),
        h('label', {}, '체지방'),
        h('div', { class: 'chips' }, [['pct', '체지방률(%)'], ['kg', '체지방량(kg)']].map(([v, l]) => h('button', {
          class: `chip ${opt.fatUnit === v ? 'on' : ''}`, onclick: () => {
            if (opt.fatUnit === v) return;
            opt.fatUnit = v;
            if (v === 'kg') { b.fatKg = round1(((b.fatPct ?? 20) / 100) * b.weight); delete b.fatPct; }
            else { b.fatPct = round1(((b.fatKg ?? b.weight * 0.2) / b.weight) * 100); delete b.fatKg; }
            paint();
          },
        }, l))),
        opt.fatUnit === 'pct'
          ? stepper({ value: b.fatPct, step: 0.1, min: 3, unit: '%', onchange: (v) => { b.fatPct = v; showEval(); } })
          : stepper({ value: b.fatKg, step: 0.1, min: 1, unit: 'kg', onchange: (v) => { b.fatKg = v; showEval(); } }),
      );
    }
    box.append(result);
    showEval();
  };
  paint();
  return box;
}

// g: { weight:{target,dueDay}, muscle?, fat? }, diet: { on, meals:{b,l,d} }
export function bodyGoalForm(b, g, diet) {
  const box = h('div', {});
  let weeks = g._weeks || 12;
  const due = (w) => dayKey(now() + w * 7 * 86400000);
  const paint = () => {
    clear(box);
    g.weight = g.weight || { target: round1(b.weight * 0.95) };
    g.weight.dueDay = due(weeks);
    box.append(
      h('label', {}, `목표 몸무게 (지금 ${b.weight}kg)`),
      stepper({ value: g.weight.target, step: 0.5, min: 20, unit: 'kg', onchange: (v) => { g.weight.target = v; } }),
      h('label', {}, '목표일'),
      h('div', { class: 'chips' }, BODY.goalWeeks.map((w) => h('button', { class: `chip ${weeks === w ? 'on' : ''}`, onclick: () => { weeks = w; g._weeks = w; paint(); } }, `${w}주`))),
      h('p', { class: 'small muted' }, `${due(weeks)}까지 · 목표일이 지나도 못 이루면 '비만' 상태이상`),
    );
    if (b.muscle != null) {
      g.muscle = g.muscle || { target: round1(b.muscle + 1.5) };
      box.append(h('label', {}, `목표 골격근량 (지금 ${b.muscle}kg)`),
        stepper({ value: g.muscle.target, step: 0.1, min: 5, unit: 'kg', onchange: (v) => { g.muscle.target = v; } }));
    }
    if (b.fatPct != null || b.fatKg != null) {
      const kg = b.fatKg != null;
      const cur = kg ? b.fatKg : b.fatPct;
      g.fat = g.fat || { target: round1(cur * 0.85), unit: kg ? 'kg' : 'pct' };
      box.append(h('label', {}, `목표 체지방${kg ? '량' : '률'} (지금 ${cur}${kg ? 'kg' : '%'})`),
        stepper({ value: g.fat.target, step: 0.1, min: 1, unit: kg ? 'kg' : '%', onchange: (v) => { g.fat.target = v; } }));
    }
    for (const k of ['muscle', 'fat']) if (g[k]) g[k].dueDay = due(weeks);
    if (diet) {
      box.append(
        h('label', {}, '식단 관리'),
        h('div', { class: 'chips' }, [[false, '안 할래요'], [true, '할래요']].map(([v, l]) => h('button', { class: `chip ${diet.on === v ? 'on' : ''}`, onclick: () => { diet.on = v; paint(); } }, l))),
      );
      if (diet.on) box.append(dietForm(diet), h('p', { class: 'small muted' }, `목표일까지 매일 저녁 8시에 "오늘의 식단은 잘 지켰나요?" 알림으로 검사해요. 못 지키거나 답하지 않으면 '비만' 상태이상.`));
    }
  };
  paint();
  return box;
}

export function dietForm(diet) {
  diet.meals = diet.meals || { b: '', l: '', d: '' };
  const row = (k, label, ph) => h('div', { class: 'metric' }, h('label', {}, label),
    h('input', { class: 'input', value: diet.meals[k], placeholder: ph, maxlength: 40, oninput: (e) => { diet.meals[k] = e.target.value; } }));
  return h('div', {}, row('b', '아침', '예: 그릭요거트 + 바나나'), row('l', '점심', '예: 닭가슴살 샐러드'), row('d', '저녁', '예: 현미밥 반 공기 + 생선'));
}
