// 화면에 'null'·'false' 글자가 찍히지 않게: 조건부로 빠진 요소(null/false/undefined)는 append에서 무시
{
  const orig = Element.prototype.append;
  Element.prototype.append = function (...nodes) { return orig.apply(this, nodes.filter((n) => n != null && n !== false)); };
}
import { sfx } from './audio.js';
// 작은 DOM 도우미 + 모달/토스트
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

// 모달: actions = [{label, value, kind}] → Promise<value>
// 나중에 연 창이 항상 위에 오도록
let zTop = 50;
export const nextZ = () => ++zTop;

// 버튼 순서: 확인(주요) → 그 밖의 선택 → 취소·닫기·나중에 (한국 앱에서 익숙한 '확인 · 취소' 순서)
const NEG = /^(취소|닫기|나중에|다음에|아니요|계속 싸우기|건너뛰기)$/;
function orderActions(list) {
  const rank = (a) => (a.kind === 'primary' || a.kind === 'danger' ? 0 : (a.value == null || NEG.test(a.label)) ? 2 : 1);
  return [...list].map((a, i) => [a, i]).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map(([a]) => a);
}
// ── 키보드 대응: 안드로이드가 키보드만큼 화면을 줄여도 레이아웃은 그대로 두고, 입력칸이 가려지면 창만 위로 올림 ──
let fullH = window.innerHeight;
const setFullH = () => document.documentElement.style.setProperty('--fullh', `${fullH}px`);
setFullH();
const baseH = () => Math.max(fullH, window.innerHeight);
function panForKeyboard() {
  const el = document.activeElement;
  const vh = Math.min(window.innerHeight, window.visualViewport?.height || window.innerHeight);
  if (vh > fullH * 0.85 && window.innerHeight !== fullH) { fullH = window.innerHeight; setFullH(); } // 키보드 없을 때 높이 기억 (회전 등)
  document.querySelectorAll('.modal-wrap').forEach((w) => {
    if (!(el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && w.contains(el)) || vh > fullH * 0.85) { w.style.transform = ''; return; }
    w.style.transform = '';
    const over = el.getBoundingClientRect().bottom + 14 - vh;
    if (over > 0) w.style.transform = `translateY(${-Math.round(over)}px)`;
  });
}
if (typeof window !== 'undefined') {
  const later = () => setTimeout(panForKeyboard, 60);
  window.visualViewport?.addEventListener('resize', later);
  window.addEventListener('resize', later);
  document.addEventListener('focusin', later);
  document.addEventListener('focusout', () => setTimeout(panForKeyboard, 120));
}
export function modal({ title, body, actions = [{ label: '확인', value: true, kind: 'primary' }], icon, dismissable = true, wide = false, cls = '' }) {
  return new Promise((resolve) => {
    const close = (v) => { root.remove(); resolve(v); };
    const box = h('div', { class: `modal px-box ${wide ? 'wide' : ''} ${cls}` },
      title && h('div', { class: 'modal-title' }, icon || null, h('span', {}, title)),
      h('div', { class: 'modal-body' }, typeof body === 'string' ? h('p', { html: body }) : body),
      h('div', { class: 'modal-actions' }, orderActions(actions).map((a) =>
        h('button', { class: `btn ${a.kind || ''}`, onclick: () => close(a.value) }, a.label))),
    );
    const root = h('div', { class: 'modal-wrap', onclick: (e) => { if (dismissable && e.target === root) close(undefined); } }, box);
    root.style.zIndex = nextZ();
    // 키보드가 올라와 화면이 줄어도 창 크기·위치는 그대로 (입력칸만 보이게 위로 밀어 올림 → panForKeyboard)
    root.style.height = `${baseH()}px`; root.style.bottom = 'auto';
    document.body.append(root);
  });
}

let toastBox;
// 화면 전체를 덮는 '처리 중' 표시: 그동안 다른 버튼을 못 누름. 반환 함수로 닫음
export function busy(text = '처리 중…') {
  const root = h('div', { class: 'busy-wrap' }, h('div', { class: 'busy-box px-box' }, h('div', { class: 'busy-bar' }, h('i')), h('p', {}, text)));
  root.style.zIndex = nextZ();
  document.body.append(root);
  return () => root.remove();
}
export function toast(text, kind = '') {
  if (!toastBox) { toastBox = h('div', { class: 'toasts' }); document.body.append(toastBox); }
  const t = h('div', { class: `toast px-box ${kind}` }, text);
  if (kind === 'good') sfx('good'); else if (kind === 'bad') sfx('bad');
  toastBox.append(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2600);
}

// 양심 버튼 확인창
export function honorConfirm(what, reward) {
  return modal({
    title: '양심 버튼',
    body: h('div', {},
      h('p', { class: 'warn-text' }, '실제로 해냈을 때만 눌러주세요.'),
      h('p', {}, h('b', {}, what)),
      h('p', { class: 'muted' }, '이 버튼은 오직 당신의 양심으로 작동해요. 거짓으로 누르면 캐릭터는 강해지지만 당신의 몸은 그대로예요.'),
      reward && h('p', { class: 'reward' }, reward),
    ),
    actions: [
      { label: '아직이에요', value: false },
      { label: '정말 해냈어요', value: true, kind: 'primary' },
    ],
  });
}

// 숫자 스테퍼
export function stepper({ value, step, min = 0, unit, onchange }) {
  let v = value;
  const out = h('input', {
    class: 'step-val', type: 'number', inputmode: 'decimal', step, value: v,
    onchange: (e) => { const n = parseFloat(e.target.value); if (!isNaN(n)) set(n); else out.value = v; },
  });
  const set = (n) => {
    v = Math.max(min, Math.round(n / step) * step);
    v = Math.round(v * 100) / 100;
    out.value = v;
    onchange?.(v);
  };
  return h('div', { class: 'stepper' },
    h('button', { class: 'btn sm', onclick: () => set(v - step) }, '−'),
    out,
    h('span', { class: 'unit' }, unit),
    h('button', { class: 'btn sm', onclick: () => set(v + step) }, '+'),
  );
}

export function fmtDays(ms) {
  const d = Math.ceil(ms / 86400000);
  return `${d}일`;
}
