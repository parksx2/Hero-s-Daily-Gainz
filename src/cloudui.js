// 계정 연동 화면 조각: 로그인 선택창, 기록 충돌(이 폰 vs 클라우드) 선택창
import { h, modal, toast } from './ui.js';
import { CLASSES } from './data.js';
import { store } from './store.js';
import { signIn, reconcile, applyRemote, push, summarize, onAuth, takeLoginPending, getUser } from './cloud.js';

export async function chooseLogin() {
  const p = await modal({
    title: '계정 연결',
    body: h('div', {},
      h('p', {}, '로그인하면 기록이 클라우드에 백업돼요. 폰을 바꾸거나 앱을 지워도 그대로 이어할 수 있어요.'),
      h('p', { class: 'small muted' }, '로그인 창이 브라우저로 열리고, 끝나면 앱으로 돌아와요.')),
    actions: [
      { label: '취소', value: null },
      { label: '구글', value: 'google' },
      { label: '카카오', value: 'kakao', kind: 'primary' },
    ],
  });
  if (!p) return;
  try { await signIn(p); } catch (e) { toast(`로그인을 시작하지 못했어요: ${e.message || e}`, 'bad'); }
}

const fmt = (iso) => { if (!iso) return '-'; const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function card(title, sm, when) {
  if (!sm) return h('div', { class: 'card px-box' }, h('b', {}, title), h('p', { class: 'small muted' }, '기록 없음'));
  return h('div', { class: 'card px-box' }, h('b', {}, title),
    h('p', { class: 'small' }, `${sm.nick || ''} · Lv.${sm.lv}${sm.reb ? ` ★${sm.reb}` : ''} ${CLASSES[sm.cls]?.titles?.[sm.tier] || ''}`),
    h('p', { class: 'small muted' }, `운동 ${sm.days || 0}일 · ${sm.sets || 0}세트 · ${sm.gold ?? 0}G`),
    when && h('p', { class: 'small muted' }, `저장: ${when}`));
}

// silent: 할 일이 없으면 조용히 끝냄 (앱 시작 때)
let busy = false;
export async function syncCloud({ silent = true } = {}) {
  if (busy) return; busy = true;
  try {
    const r = await reconcile();
    if (r.action === 'pushed' && !silent) toast('☁ 클라우드에 백업했어요', 'good');
    if (r.action === 'none' && !silent && !store.s) toast('클라우드에 저장된 기록이 없어요. 새로 시작해 주세요');
    if (r.action === 'load') { toast('☁ 다른 기기의 최신 기록을 불러와요'); setTimeout(() => applyRemote(r.remote), 600); return; }
    if (r.action === 'ask') await askConflict(r.remote);
  } catch (e) {
    if (!silent) toast(`클라우드 동기화 실패: ${e.message || e}`, 'bad');
  } finally { busy = false; }
}

export async function askConflict(remote) {
  const local = store.s;
  if (!local) {
    const ok = await modal({ title: '☁ 클라우드 기록 발견', dismissable: false,
      body: h('div', {}, card('클라우드', remote.summary || summarize(remote.data), fmt(remote.updated_at)), h('p', {}, '이 기록으로 이어할까요?')),
      actions: [{ label: '새로 시작', value: false }, { label: '불러오기', value: true, kind: 'primary' }] });
    if (ok) applyRemote(remote);
    return;
  }
  const v = await modal({ title: '☁ 어떤 기록을 쓸까요?', dismissable: false, wide: true,
    body: h('div', {},
      h('p', { class: 'small' }, '이 폰과 클라우드의 기록이 달라요. 고른 쪽으로 맞추고, 다른 쪽은 사라져요.'),
      card('📱 이 폰', summarize(local), null),
      card('☁ 클라우드', remote.summary || summarize(remote.data), `${fmt(remote.updated_at)} (${remote.device || ''})`)),
    actions: [{ label: '이 폰 기록 유지', value: 'local' }, { label: '클라우드 불러오기', value: 'remote', kind: 'primary' }] });
  if (v === 'remote') applyRemote(remote);
  else if (v === 'local') { await push({ force: true }); toast('☁ 이 폰 기록으로 클라우드를 덮어썼어요', 'good'); }
}

// 로그인 완료·실패 알림 (앱 전체에서 한 번만 등록)
let wired = false;
export function wireAuth(onChange) {
  if (wired) return; wired = true;
  onAuth(async (ev, session, err) => {
    if (ev === 'ERROR') { toast(`로그인 실패: ${err}`, 'bad'); return; }
    if (ev === 'SIGNED_IN' && takeLoginPending()) {
      const u = await getUser();
      toast(`로그인했어요${u?.email ? ` (${u.email})` : ''}`, 'good');
      onChange?.();
      await syncCloud({ silent: false });
    }
    if (ev === 'SIGNED_OUT') onChange?.();
  });
}
