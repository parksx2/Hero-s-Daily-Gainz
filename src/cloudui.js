// 계정 연동 화면 조각: 로그인 선택창, 기록 충돌(이 폰 vs 클라우드) 선택창
import { h, modal, toast, nextZ } from './ui.js';
import { CLASSES } from './data.js';
import { store } from './store.js';
import { signIn, signInGuest, reconcile, applyRemote, push, summarize, onAuth, takeLoginPending, getUser } from './cloud.js';

const KAKAO_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#000" d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.88 5.32 4.71 6.74l-.97 3.56c-.08.3.26.54.52.37l4.25-2.82c.49.05.98.08 1.49.08 5.52 0 10-3.58 10-8S17.52 3 12 3z"/></svg>';
const GOOGLE_SVG = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

// 로그인 선택창: 카카오·구글 공식 모양 버튼 (가로로 긴 버튼) + 취소
export function chooseLogin({ guest = false } = {}) {
  return new Promise((resolve) => {
    const close = (v) => { root.remove(); resolve(v); };
    const go = async (p) => { close(p); try { await signIn(p); } catch (e) { toast(`로그인을 시작하지 못했어요: ${e.message || e}`, 'bad'); } };
    const box = h('div', { class: 'modal px-box' },
      h('div', { class: 'modal-title' }, h('span', {}, '계정 연결')),
      h('div', { class: 'modal-body' },
        h('p', {}, '로그인하면 기록이 클라우드에 백업돼요. 폰을 바꾸거나 앱을 지워도 그대로 이어할 수 있어요.'),
        h('p', { class: 'small muted' }, '로그인 창이 열리고, 끝나면 앱으로 돌아와요.')),
      h('div', { class: 'oauth-list' },
        h('button', { class: 'oauth-btn kakao', onclick: () => go('kakao') }, h('span', { class: 'oauth-ic', html: KAKAO_SVG }), h('span', {}, '카카오 로그인')),
        h('button', { class: 'oauth-btn google', onclick: () => go('google') }, h('span', { class: 'oauth-ic', html: GOOGLE_SVG }), h('span', {}, 'Google 계정으로 로그인')),
        guest ? h('button', { class: 'btn oauth-cancel', onclick: async () => {
          close('guest');
          try { await signInGuest(); } catch (e) { toast(/anonymous|disabled/i.test(e.message) ? '게스트 로그인이 아직 꺼져 있어요 (Supabase 설정)' : `게스트로 시작하지 못했어요: ${e.message}`, 'bad'); }
        } }, '게스트로 시작 (앱을 지우면 사라져요)') : null,
        h('button', { class: 'btn oauth-cancel', onclick: () => close(null) }, '취소')));
    const root = h('div', { class: 'modal-wrap', onclick: (e) => { if (e.target === root) close(null); } }, box);
    root.style.zIndex = nextZ();
    document.body.append(root);
  });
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
  } finally { busy = false; window.dispatchEvent(new Event('hdg-auth')); } // 설정 화면의 '마지막 백업' 갱신
}

export async function askConflict(remote) {
  const local = store.s;
  if (!local) {
    const ok = await modal({ title: '☁ 클라우드 기록 발견',
      body: h('div', {}, card('클라우드', remote.summary || summarize(remote.data), fmt(remote.updated_at)), h('p', {}, '이 기록으로 이어할까요?'),
        h('p', { class: 'small muted' }, '새로 시작하면 캐릭터를 다 만든 뒤 클라우드 기록이 새 기록으로 바뀌어요.')),
      actions: [{ label: '취소', value: null }, { label: '새로 시작', value: false }, { label: '불러오기', value: true, kind: 'primary' }] });
    if (ok === null || ok === undefined) return;
    if (ok) applyRemote(remote);
    else {
      // 새로 시작: 캐릭터 만들기로 넘어가고, 다 만들면 클라우드를 새 기록으로 덮어씀
      try { localStorage.setItem('hdg.forceNextPush', '1'); } catch {}
      window.dispatchEvent(new Event('hdg-newstart'));
    }
    return;
  }
  const v = await modal({ title: '☁ 어떤 기록을 쓸까요?', wide: true,
    body: h('div', {},
      h('p', { class: 'small' }, '이 폰과 클라우드의 기록이 달라요. 고른 쪽으로 맞추고, 다른 쪽은 사라져요.'),
      card('📱 이 폰', summarize(local), null),
      card('☁ 클라우드', remote.summary || summarize(remote.data), `${fmt(remote.updated_at)} (${remote.device || ''})`),
      h('p', { class: 'small muted' }, '취소하면 지금은 그대로 두고, 다음에 앱을 켤 때 다시 물어봐요. (그동안 백업은 멈춰요)')),
    actions: [{ label: '취소', value: null }, { label: '이 폰 유지', value: 'local' }, { label: '클라우드 불러오기', value: 'remote', kind: 'primary' }] });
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
      import('./push.js').then((m) => m.initPush()).catch(() => {});
      await syncCloud({ silent: false });
    }
    if (ev === 'SIGNED_OUT') onChange?.();
  });
}
