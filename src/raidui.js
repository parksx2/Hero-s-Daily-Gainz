// 친구 · 레이드 화면과 진행
// - '파티' 탭: 내 친구 코드, 친구 추가(코드 검색)·요청 수락, 레이드 만들기·초대·수락·시작·입장
// - 레이드 진행: 참가자 운동 시간이 보스 HP를 깎고, 들어가 있는 동안 보스가 내 체력을 깎음 (인원이 적을수록 빨리)
//   시간이 끝났을 때 보스 HP가 0이면 토벌 성공. 혼자서는 데미지가 모자라 실패하기 쉽고, 버티지 못하면 쓰러짐
import { h, clear, modal, toast } from './ui.js';
import { store, pushLog, usePotion, addXp, dayKey } from './store.js';
import { RAIDS, RAID_MAX, raidById, raidHp, raidDrainPerMin, raidReward, raidItemFor, RAID_MVP_BONUS, SHOP, CLASSES, HP_MAX } from './data.js';
import { getUser, sb, signInGuest } from './cloud.js';
import { chooseLogin } from './cloudui.js';
import { cachedProfile, ensureProfile, findByCode, listFriends, requestFriend, acceptFriend, removeFriend, createRaid, myRaids, raidState, setMyRaid, setRaid, startRaid, raidInviteInfo, joinRaidByLink, inviteToRaid, raidHistory } from './social.js';
import { shareKakao, shareOther, copyLink } from './share.js';
import { App } from '@capacitor/app';
import { INVITE_HOST } from './config.js';
import { setFlag, addHearts } from './progress.js';
import { vib } from './haptic.js';

const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const nameOf = (m) => m?.profile?.nickname || '용사';
// 참가자 칩: [아이콘, 색 클래스, 글자]
const MEM_ST = { invited: ['⏳', 'wait', '대기'], accepted: ['✅', 'ok', '참가'], declined: ['✕', 'no', '거절'], in: ['⚔', 'fight', '전투 중'], left: ['↩', 'wait', '퇴장'], dead: ['💀', 'no', '쓰러짐'], done: ['🏁', 'ok', '완료'] };
const ST_KO = { invited: '초대받음', accepted: '참가 예정', declined: '거절', in: '전투 중', left: '퇴장', dead: '쓰러짐', done: '완료' };

export function createRaidUI(ctx) {
  const { bossFace, afterXp, updateHud, refreshTab, getTab, sfx, field } = ctx;
  const s = () => store.s;
  let cache = { raids: [], friends: null, at: 0 };
  let busy = false;

  // ── 파티 탭 ──
  function partyTab() {
    const root = h('div', {}, h('h3', {}, '👥 파티 · 레이드'));
    const box = h('div', { class: 'party-box' });
    root.append(box);
    const paint = (me, fr, raids) => { clear(box); box.append(myCodeCard(me), friendCard(fr), raidCard(raids, fr)); };
    // 지난번에 받아둔 내용이 있으면 바로 그려서 창이 기다리지 않게 하고, 새 내용은 뒤에서 받아 바꿔요
    const me0 = cachedProfile();
    if (me0 && cache.friends) paint(me0, cache.friends, cache.raids);
    else box.append(h('div', { class: 'card px-box' }, h('p', { class: 'small muted' }, '불러오는 중…')));
    (async () => {
      const u = await getUser();
      if (!u) {
        clear(box);
        box.append(h('div', { class: 'card px-box' },
          h('p', {}, '친구·레이드는 친구 코드가 있어야 해요. 카카오·구글로 로그인하거나, 게스트로 바로 시작할 수 있어요.'),
          h('p', { class: 'small muted' }, '게스트는 앱을 지우면 친구 목록이 사라져요. 오래 쓸 거면 카카오·구글 로그인을 추천해요 (기록 백업도 돼요).'),
          h('div', { class: 'row wrap' },
            h('button', { class: 'btn primary', onclick: () => chooseLogin() }, '카카오·구글 로그인'),
            h('button', { class: 'btn', onclick: async (e) => {
              e.currentTarget.disabled = true;
              try { await signInGuest(); root.replaceWith(partyTab()); } catch (er) { e.currentTarget.disabled = false; toast(/anonymous|disabled/i.test(er.message) ? '게스트 로그인이 아직 꺼져 있어요 (Supabase 설정)' : `게스트로 시작하지 못했어요: ${er.message}`, 'bad'); }
            } }, '게스트로 바로 시작'))));
        return;
      }
      try {
        const [me, fr, raids] = await prefetch();
        if (!root.isConnected && box.childElementCount) return; // 이미 닫힌 탭
        paint(me, fr, raids);
      } catch (e) {
        if (cache.friends && me0) return; // 예전 내용이라도 보여주고 있으면 조용히
        clear(box);
        box.append(h('div', { class: 'card px-box' }, h('p', { class: 'red small' }, `불러오지 못했어요: ${e.message}`),
          /relation|does not exist|schema cache/i.test(e.message) ? h('p', { class: 'small muted' }, 'Supabase에 친구·레이드 표(social.sql)가 아직 없어요.') : null));
      }
    })();
    return root;
  }
  let inflight = null;
  function prefetch() {
    if (inflight) return inflight;
    inflight = Promise.all([ensureProfile(), listFriends(), myRaids()])
      .then(([me, fr, raids]) => { cache = { raids, friends: fr, at: Date.now() }; watchParty(raids); return [me, fr, raids]; })
      .finally(() => { inflight = null; });
    return inflight;
  }
  function myCodeCard(me) {
    return h('div', { class: 'card px-box' },
      h('div', { class: 'card-head' }, h('b', {}, '내 친구 코드')),
      h('div', { class: 'row space' }, h('b', { class: 'gold friend-code' }, me?.code || '-'),
        h('button', { class: 'btn sm', onclick: async () => { try { await navigator.clipboard.writeText(me.code); toast('복사했어요', 'good'); } catch { toast(me.code); } } }, '복사')),
      h('p', { class: 'small muted' }, '친구에게 이 코드를 알려주면 서로 추가할 수 있어요.'));
  }
  function friendCard(fr) {
    const input = h('input', { class: 'input', placeholder: '친구 코드 (예: HDG7K3Q2A)', maxlength: 12 });
    const prof = (p) => `${p.nickname} · Lv.${p.lv}${p.cls ? ` ${CLASSES[p.cls]?.titles?.[p.tier] || ''}` : ''}`;
    return h('div', { class: 'card px-box' },
      h('div', { class: 'card-head' }, h('b', {}, `친구 (${fr.friends.length})`)),
      h('div', { class: 'row' }, input, h('button', { class: 'btn sm primary', onclick: async () => {
        try {
          const p = await findByCode(input.value);
          if (!p) return toast('그 코드의 용사를 찾지 못했어요', 'bad');
          const ok = await modal({ title: '친구 추가', body: h('p', {}, h('b', {}, p.nickname), ` · Lv.${p.lv} 에게 친구 요청을 보낼까요?`), actions: [{ label: '취소', value: false }, { label: '요청', value: true, kind: 'primary' }] });
          if (!ok) return;
          const r = await requestFriend(p.user_id);
          toast(r === 'accepted' ? `${p.nickname}님과 친구가 됐어요!` : '친구 요청을 보냈어요', 'good');
          refreshTab();
        } catch (e) { toast(e.message, 'bad'); }
      } }, '추가')),
      fr.incoming.length ? h('div', {}, h('label', {}, '받은 요청'), ...fr.incoming.map((p) => h('div', { class: 'row space friend-row' }, h('span', { class: 'small' }, prof(p)),
        h('span', {}, h('button', { class: 'btn sm primary', onclick: async () => { await acceptFriend(p.user_id); toast('친구가 됐어요!', 'good'); refreshTab(); } }, '수락'),
          h('button', { class: 'btn sm', onclick: async () => { await removeFriend(p.user_id); refreshTab(); } }, '거절'))))) : null,
      fr.outgoing.length ? h('div', {}, h('label', {}, '보낸 요청'), ...fr.outgoing.map((p) => h('div', { class: 'row space friend-row' }, h('span', { class: 'small muted' }, `${prof(p)} · 기다리는 중`),
        h('button', { class: 'btn sm', onclick: async () => { await removeFriend(p.user_id); refreshTab(); } }, '취소')))) : null,
      fr.friends.length ? h('div', {}, h('label', {}, '친구 목록'), ...fr.friends.map((p) => h('div', { class: 'row space friend-row' }, h('span', { class: 'small' }, prof(p)),
        h('button', { class: 'btn sm ghost', onclick: async () => {
          const ok = await modal({ title: '친구 삭제', body: h('p', {}, `${p.nickname}님을 친구 목록에서 지울까요?`), actions: [{ label: '취소', value: false }, { label: '삭제', value: true, kind: 'danger' }] });
          if (ok) { await removeFriend(p.user_id); refreshTab(); }
        } }, '✕')))) : h('p', { class: 'small muted' }, '아직 친구가 없어요.'));
  }
  function raidCard(raids, fr) {
    return h('div', { class: 'card px-box' },
      h('div', { class: 'card-head' }, h('b', {}, '⚔ 레이드'), busyRaid(raids) ? null : h('button', { class: 'btn sm primary', onclick: () => openCreate(fr) }, '레이드 만들기')),
      busyRaid(raids) ? h('p', { class: 'small gold' }, '레이드는 한 번에 하나만 할 수 있어요. 지금 레이드가 끝나면 새로 만들 수 있어요.') : null,
      h('p', { class: 'small muted' }, '함께할 용사님들을 초대해서 강력한 보스를 무찔러 보세요! 인원이 모자라면 실패할 수도 있어요. 시간이 길수록 보스가 강해지고 더 많은 용사가 필요해요 (최대 4명).'),
      ...(() => {
        // 진행 중(모집·전투)인 것만. 끝난 것·거절한 것은 '토벌 이력'에서
        const now = Date.now();
        const live = raids.filter((r) => r.myStatus !== 'declined' && (r.status === 'recruit' || (r.status === 'active' && new Date(r.start_at).getTime() + r.minutes * 60000 > now)));
        return live.length ? live.map((r) => raidRow(r, fr)) : [h('p', { class: 'small muted' }, '진행 중인 레이드가 없어요.')];
      })(),
      h('button', { class: 'btn sm', onclick: () => openHistory() }, '📜 토벌 이력 보기'));
  }
  async function openHistory() {
    const body = h('div', {}, h('p', { class: 'small muted' }, '불러오는 중…'));
    const p = modal({ title: '📜 토벌 이력', wide: true, body, actions: [{ label: '닫기', value: true }] });
    try {
      const list = await raidHistory();
      clear(body);
      if (!list.length) body.append(h('p', { class: 'small muted' }, '아직 끝난 레이드가 없어요.'));
      const RES = { won: ['토벌 성공', 'gold'], lost: ['토벌 실패', 'red'], canceled: ['취소됨', 'muted'], active: ['시간 종료', 'muted'] };
      for (const r of list) {
        const def = raidById(r.boss) || RAIDS[0];
        const [label, cls] = RES[r.status] || ['종료', 'muted'];
        const when = new Date(r.start_at || r.created_at);
        const party = r.members.filter((m) => ['in', 'done', 'dead', 'left', 'accepted'].includes(m.status)).map(nameOf).join(', ');
        body.append(h('div', { class: 'raid-row px-box row' },
          h('div', { class: 'boss-face sm' }, bossFace(def.boss, 1)),
          h('div', { class: 'grow' },
            h('b', {}, def.name), ' ', h('span', { class: `small ${cls}` }, label),
            h('p', { class: 'small muted' }, `${when.getMonth() + 1}/${when.getDate()} · ${r.minutes}분 · ${party || '-'}`),
            r.my?.credited_ms ? h('p', { class: 'small' }, `내 전투 ${Math.floor(r.my.credited_ms / 60000)}분`) : null)));
      }
    } catch (e) { clear(body).append(h('p', { class: 'small red' }, `불러오지 못했어요: ${e.message}`)); }
    await p;
  }
  function raidRow(r, fr0) {
    const def = raidById(r.boss) || RAIDS[0];
    const host = r.host === r.me;
    const joined = r.members.filter((m) => ['accepted', 'in', 'left', 'dead', 'done'].includes(m.status)).length;
    const active = r.status === 'active';
    const end = active ? new Date(r.start_at).getTime() + r.minutes * 60000 : 0;
    const acts = [];
    if (r.myStatus === 'invited') acts.push(h('button', { class: 'btn sm primary', onclick: () => respond(r, true) }, '수락'), h('button', { class: 'btn sm', onclick: () => respond(r, false) }, '거절'));
    if (host && r.status === 'recruit') {
      acts.push(h('button', { class: `btn sm primary ${joined >= r.need ? 'pulse' : ''}`, onclick: () => hostStart(r, def, joined) }, joined >= r.need ? '⚔ 토벌 시작!' : '토벌 시작'),
        h('button', { class: 'btn sm', onclick: async () => { await setRaid(r.id, { status: 'canceled' }); toast('레이드를 취소했어요'); refreshTab(); } }, '취소'));
    }
    if (active && ['accepted', 'in', 'left'].includes(r.myStatus) && s().raid?.id !== r.id && Date.now() < end) acts.push(h('button', { class: 'btn sm primary', onclick: () => enterRaid(r) }, r.myStatus === 'left' ? '재입장' : '입장'));
    if (s().raid?.id === r.id) acts.push(h('span', { class: 'small gold' }, '전투 중 (모험 화면)'));
    const ended = active && Date.now() >= end;
    if (!ended && ['recruit', 'active'].includes(r.status) && (host || ['accepted', 'in', 'left'].includes(r.myStatus)) && joined < RAID_MAX)
      acts.push(h('button', { class: 'btn sm', onclick: () => inviteSheet(r, fr0) }, '✉ 용사 초대'));
    return h('div', { class: 'raid-row px-box' },
      h('div', { class: 'row' }, h('div', { class: 'boss-face sm' }, bossFace(def.boss, 1)),
        h('div', { class: 'grow' },
          h('b', {}, `${def.name}`), h('p', { class: 'small' }, `${r.minutes}분 · 필요 ${r.need}명 · `, active && Date.now() >= end ? '끝났어요' : active ? h('span', {}, '진행 중 (남은 ', h('span', { class: 'raid-left', 'data-end': String(end) }, mmss(end - Date.now())), ')') : `모집 중 (${joined}/${r.need})`),
          h('div', { class: 'mem-chips' }, r.members.map((m) => { const [ic, cl, tx] = MEM_ST[m.status] || ['', '', m.status];
            return h('span', { class: `mem-chip ${cl}` }, `${nameOf(m)}${m.user_id === r.host ? '👑' : ''}${m.user_id === r.me ? '(나)' : ''} `, h('b', {}, `${ic} ${tx}`)); })))),
      acts.length ? h('div', { class: 'row wrap' }, acts) : null);
  }

  // 파티 탭의 남은 시간만 1초마다 고쳐 씀 (탭 전체를 다시 그리지 않음)
  setInterval(() => {
    const els = document.querySelectorAll('.raid-left[data-end]');
    let ended = false;
    for (const el of els) { const ms = Number(el.dataset.end) - Date.now(); const txt = mmss(Math.max(0, ms)); if (el.textContent !== txt) el.textContent = txt; if (ms <= 0 && !el.dataset.done) { el.dataset.done = '1'; ended = true; } }
    if (ended && ctx.getTab?.() === 'party') ctx.refreshTab();
  }, 1000);

  // 한 번에 레이드 하나만: 내가 방장이거나 참가 중인(끝나지 않은) 레이드
  function busyRaid(raids, exceptId) {
    return (raids || []).find((r) => {
      if (r.id === exceptId || !['recruit', 'active'].includes(r.status)) return false;
      if (r.status === 'active' && Date.now() >= new Date(r.start_at).getTime() + r.minutes * 60000) return false;
      return r.host === r.me || ['accepted', 'in', 'left'].includes(r.myStatus);
    });
  }
  async function busyCheck(exceptId) {
    let raids = cache.raids;
    try { raids = await myRaids(); cache.raids = raids; watchParty(raids); } catch {}
    const b = busyRaid(raids, exceptId);
    if (b) toast(`이미 참가 중인 레이드가 있어요 (${(raidById(b.boss) || RAIDS[0]).name}). 끝나거나 나간 뒤에 할 수 있어요`, 'bad');
    return !!b;
  }
  // ── 용사 초대: ① 앱 친구 ② 카카오톡 ③ 다른 앱·링크 ──
  async function inviteSheet(r, fr, fresh = false) {
    const def = raidById(r.boss) || RAIDS[0];
    const host = r.host === r.me;
    const hostName = host ? cachedProfile()?.nickname : nameOf(r.members.find((m) => m.user_id === r.host));
    const inRaid = new Set(r.members.filter((m) => m.status !== 'declined').map((m) => m.user_id));
    const room = RAID_MAX - r.members.filter((m) => ['accepted', 'in', 'left', 'dead', 'done', 'invited'].includes(m.status)).length;
    const pick = new Set();
    const body = h('div', {});
    const noLink = !r.invite_token;
    const run = async (fn, okMsg) => {
      if (noLink) return toast('서버에 초대 링크 기능(invite.sql)이 아직 없어요', 'bad');
      try { await fn(r, def.name, hostName); if (okMsg) toast(okMsg, 'good'); } catch (e) { if (!/cancel/i.test(e?.message || '')) toast(e.message || String(e), 'bad'); }
    };
    const paint = () => {
      clear(body);
      const cand = (fr?.friends || []).filter((p) => !inRaid.has(p.user_id));
      body.append(...[
        fresh ? h('p', { class: 'small gold' }, '레이드를 만들었어요! 함께할 용사를 더 불러보세요.') : null,
        h('p', { class: 'small' }, `${def.name} · ${r.minutes}분 · ${r.need}명 필요 · 남은 자리 ${Math.max(0, room)}명`),
        host && h('div', { class: 'inv-sec px-box' },
          h('b', {}, '👥 앱 친구 초대'), h('p', { class: 'small muted' }, '앱 알림으로 초대장이 가요.'),
          cand.length ? h('div', { class: 'chips' }, cand.map((p) => h('button', { class: `chip ${pick.has(p.user_id) ? 'on' : ''}`, onclick: () => {
            if (pick.has(p.user_id)) pick.delete(p.user_id); else if (pick.size >= room) return toast(`최대 ${RAID_MAX}명이에요`); else pick.add(p.user_id);
            paint();
          } }, `${p.nickname} Lv.${p.lv}`))) : h('p', { class: 'small muted' }, '초대할 수 있는 앱 친구가 없어요.'),
          pick.size ? h('button', { class: 'btn sm primary', onclick: async () => {
            try { await inviteToRaid(r.id, [...pick]); toast(`${pick.size}명에게 초대장을 보냈어요`, 'good'); for (const id of pick) inRaid.add(id); pick.clear(); paint(); refreshTab(); }
            catch (e) { toast(e.message, 'bad'); }
          } }, `${pick.size}명 초대하기`) : null),
        h('div', { class: 'inv-sec px-box' },
          h('b', {}, '💬 카카오톡으로 초대'), h('p', { class: 'small muted' }, '카톡 친구나 단톡방을 골라 초대장을 보내요. 받은 사람은 앱 친구가 아니어도, 구글·게스트 계정이어도 눌러서 바로 참가해요.'),
          h('button', { class: 'btn kakao-btn', onclick: () => run(shareKakao) }, '카카오톡으로 보내기')),
        h('div', { class: 'inv-sec px-box' },
          h('b', {}, '🔗 다른 앱 · 링크'), h('p', { class: 'small muted' }, '문자, 인스타 DM 등으로 초대 링크를 보내요.'),
          h('div', { class: 'row' },
            h('button', { class: 'btn sm', onclick: () => run(shareOther) }, '다른 앱으로 공유'),
            h('button', { class: 'btn sm', onclick: () => run(copyLink, '초대 링크를 복사했어요') }, '링크 복사'))),
        noLink ? h('p', { class: 'small red' }, '카톡·링크 초대는 서버에 invite.sql을 실행한 뒤 새로 만든 레이드부터 쓸 수 있어요.') : null,
        h('p', { class: 'small muted' }, '링크로 들어온 용사는 레이드에 참가하면서 방장과 자동으로 친구가 돼요.')].filter(Boolean));
    };
    paint();
    await modal({ title: '✉ 용사 초대', body, wide: true, actions: [{ label: '닫기', value: true }] });
  }

  // ── 초대 링크로 앱이 열렸을 때: herosdailygainz://raid?r=…&t=… ──
  const PENDING = 'fitquest.pendingInvite';
  const seenLinks = new Set();
  function onInviteUrl(url) {
    // herosdailygainz://raid?… (초대 페이지에서) 또는 https://초대주소/raid?… (앱 링크로 바로)
    if (!url || !(url.startsWith('herosdailygainz://raid') || (INVITE_HOST && url.startsWith(`https://${INVITE_HOST}/raid`)))) return;
    if (seenLinks.has(url)) return; seenLinks.add(url);
    try {
      const q = new URL(url.replace('herosdailygainz://', 'https://x/')).searchParams;
      const inv = { r: q.get('r'), t: q.get('t') };
      if (!inv.r || !inv.t) return;
      localStorage.setItem(PENDING, JSON.stringify(inv));
      handlePendingInvite(true);
    } catch {}
  }
  let inviteBusy = false;
  async function handlePendingInvite(fromLink = false) {
    let inv; try { inv = JSON.parse(localStorage.getItem(PENDING) || 'null'); } catch {}
    if (!inv || inviteBusy) return;
    inviteBusy = true;
    try {
      const u = await getUser();
      if (!u) {
        if (fromLink) {
          toast('레이드에 참가하려면 먼저 계정을 연결해 주세요. 연결하면 초대창이 다시 떠요');
          chooseLogin({ guest: true });
        }
        return;
      }
      const info = await raidInviteInfo(inv.r, inv.t).catch((e) => { throw new Error(/function|schema cache/i.test(e.message) ? '서버에 초대 링크 기능이 아직 없어요' : e.message); });
      localStorage.removeItem(PENDING);
      if (!info) return toast('초대 링크가 올바르지 않거나 레이드가 없어졌어요', 'bad');
      const def = raidById(info.boss) || RAIDS[0];
      const end = info.start_at ? new Date(info.start_at).getTime() + info.minutes * 60000 : 0;
      if (!['recruit', 'active'].includes(info.status) || (end && Date.now() >= end)) return toast('이미 끝난 레이드예요', 'bad');
      if (info.host === u.id) { ctx.openParty?.(); return toast('내가 만든 레이드예요'); }
      const yes = await modal({ title: '✉ 레이드 초대장', icon: h('div', { class: 'boss-face sm' }, bossFace(def.boss, 1)), body: h('div', {},
        h('p', {}, h('b', {}, `${info.host_name || '용사'}`), '님이 함께할 용사를 찾고 있어요!'),
        h('p', {}, h('b', { class: 'gold' }, def.name), ` · ${info.minutes}분 · ${info.need}명 필요 · 지금 ${info.count}명`),
        h('p', { class: 'small muted' }, info.status === 'active' ? '이미 토벌이 시작됐어요. 참가하면 바로 입장할 수 있어요.' : '참가하면 방장이 시작할 때 입장할 수 있어요. 방장과 자동으로 친구가 돼요.')),
        actions: [{ label: '다음에', value: false }, { label: '참가하기', value: true, kind: 'primary' }] });
      if (!yes) return;
      if (await busyCheck(inv.r)) return;
      await ensureProfile().catch(() => {});
      await joinRaidByLink(inv.r, inv.t);
      toast(`${def.name} 레이드에 참가했어요!`, 'good');
      cache = { ...cache, friends: null };
      ctx.openParty?.();
      if (info.status === 'active') { const st = await raidState(inv.r); if (st) await enterRaid({ ...st, me: u.id }); }
    } catch (e) { toast(e.message || String(e), 'bad'); }
    finally { inviteBusy = false; }
  }
  App.addListener('appUrlOpen', ({ url }) => onInviteUrl(url)).catch?.(() => {});
  App.getLaunchUrl?.().then((r) => onInviteUrl(r?.url)).catch(() => {});
  sb?.auth?.onAuthStateChange?.((ev) => { if (ev === 'SIGNED_IN') setTimeout(() => handlePendingInvite(), 800); });
  setTimeout(() => handlePendingInvite(), 3000);

  // ── 레이드 만들기: 보스(시간) 고르고 친구 초대 ──
  async function openCreate(fr) {
    if (await busyCheck()) return;
    if (!fr?.friends.length) {
      const go = await modal({ title: '레이드 만들기', body: '레이드는 함께할 용사님을 초대해서 무찌르는 보스예요. 아직 친구가 없어서 혼자 도전하게 되는데, 혼자서는 실패할 수도 있어요.', actions: [{ label: '닫기', value: false }, { label: '그래도 만들기', value: true }] });
      if (!go) return;
    }
    let pick = RAIDS[0];
    const inv = new Set();
    const body = h('div', {});
    const paint = () => {
      clear(body);
      const rw = raidReward(pick);
      body.append(
        h('label', {}, '레이드 보스 (시간이 길수록 강해요)'),
        h('div', { class: 'raid-pick' }, RAIDS.map((r) => h('button', { class: `raid-opt px-box ${pick.id === r.id ? 'on' : ''}`, onclick: () => { pick = r; paint(); } },
          h('div', { class: 'boss-face sm' }, bossFace(r.boss, 1)), h('b', {}, r.name), h('span', { class: 'small' }, `${r.min}분 · ${r.need}명 필요`)))),
        h('p', { class: 'small' }, pick.desc),
        h('p', { class: 'small gold' }, `토벌하면 각자 +${rw.xp}XP · +${rw.gold}G · 💗+${rw.hearts}`),
        h('label', {}, `앱 친구 초대 (나 포함 최대 ${RAID_MAX}명 · ${inv.size + 1}/${pick.need}명)`),
        h('p', { class: 'small muted' }, '앱 친구가 아니어도 괜찮아요. 만든 다음에 카카오톡이나 링크로 초대할 수 있어요.'),
        fr?.friends.length ? h('div', { class: 'chips' }, fr.friends.map((p) => h('button', { class: `chip ${inv.has(p.user_id) ? 'on' : ''}`, onclick: () => {
          if (inv.has(p.user_id)) inv.delete(p.user_id); else if (inv.size + 1 >= RAID_MAX) return toast(`최대 ${RAID_MAX}명이에요`); else inv.add(p.user_id);
          paint();
        } }, `${p.nickname} Lv.${p.lv}`))) : h('p', { class: 'small muted' }, '초대할 친구가 없어요.'),
        inv.size + 1 < pick.need ? h('p', { class: 'small red' }, `⚠ 용사 ${pick.need}명이 함께하면 좋아요. 인원이 모자라면 실패할 수도 있어요.`) : null);
    };
    paint();
    const ok = await modal({ title: '⚔ 레이드 만들기', body, wide: true, actions: [{ label: '취소', value: false }, { label: '레이드 만들기', value: true, kind: 'primary' }] });
    if (!ok) return;
    let r;
    try { r = await createRaid(pick, [...inv]); toast(inv.size ? '초대장을 보냈어요! 친구가 수락하면 토벌을 시작하세요' : '레이드를 만들었어요', 'good'); refreshTab(); }
    catch (e) { toast(`레이드를 만들지 못했어요: ${e.message}`, 'bad'); return; }
    // 카톡·링크로도 더 부를 수 있게 바로 초대 창
    if (inv.size + 1 < RAID_MAX) inviteSheet({ ...r, members: [{ user_id: r.host, status: 'accepted' }, ...[...inv].map((id) => ({ user_id: id, status: 'invited' }))], me: r.host, myStatus: 'accepted' }, fr, true);
  }
  async function respond(r, yes) {
    if (yes && await busyCheck(r.id)) return;
    try { await setMyRaid(r.id, { status: yes ? 'accepted' : 'declined' }); toast(yes ? '참가하기로 했어요! 방장이 시작하면 입장하세요' : '거절했어요'); }
    catch (e) { toast(e.message, 'bad'); }
    refreshTab();
  }
  async function hostStart(r, def, joined) {
    const ok = await modal({ title: '토벌 시작', body: h('div', {},
      h('p', {}, `${def.name} · ${r.minutes}분`),
      h('p', { class: joined < r.need ? 'red' : '' }, `참가 ${joined}/${r.need}명${joined < r.need ? ' — 인원이 모자라 실패할 수도 있어요' : ''}`),
      h('p', { class: 'small muted' }, '시작하면 모두에게 입장 버튼이 생겨요. 시작 시각부터 시간이 흘러요.')),
      actions: [{ label: '취소', value: false }, { label: '시작', value: true, kind: 'primary' }] });
    if (!ok) return;
    try { await startRaid(r.id); const st = await raidState(r.id); if (st) await enterRaid({ ...st, me: (await getUser()).id }); }
    catch (e) { toast(e.message, 'bad'); }
  }

  // ── 입장 (경고) ──
  let entering = false;
  async function enterRaid(r) {
    if (entering) return;
    entering = true;
    try { await enterRaidInner(r); } finally { entering = false; }
  }
  async function enterRaidInner(r) {
    const st = s();
    if (st.boss) return toast('보스 사냥 중에는 레이드에 들어갈 수 없어요. 먼저 정산하세요', 'bad');
    if (st.dead) return toast('쓰러진 상태예요. 먼저 부활하세요', 'bad');
    if (st.raid && st.raid.id !== r.id) return toast('이미 다른 레이드에 들어가 있어요', 'bad');
    const def = raidById(r.boss) || RAIDS[0];
    const inCount = r.members.filter((m) => ['accepted', 'in'].includes(m.status)).length;
    const drain = raidDrainPerMin({ min: r.minutes, need: r.need }, Math.max(1, inCount));
    const surviveMin = Math.floor(st.hp / drain);
    const ok = await modal({ title: '⚠ 레이드 입장', body: h('div', {},
      h('p', {}, h('b', {}, `${def.name}`), ` · ${r.minutes}분 · ${r.need}명 필요`),
      h('p', { class: 'red' }, '들어가 있는 동안 레이드 보스가 계속 공격해서 체력이 줄어요. 인원이 모자라면 버티지 못하고 쓰러질 수 있어요.'),
      h('p', { class: 'small' }, `지금 인원(${inCount}명) 기준 1분에 체력 ${drain.toFixed(1)}씩 · 지금 체력(${st.hp})이면 약 ${surviveMin}분 버텨요${surviveMin < r.minutes ? ' → 끝까지 못 버텨요!' : ''}`),
      h('p', { class: 'small muted' }, '쓰러지면 부활 비용이 들고, 부활하지 않으면 하루마다 레벨이 떨어져요. 물약으로 버틸 수 있고, 언제든 퇴장했다가 끝나기 전에 다시 들어올 수 있어요 (끝날 때 안에 있어야 보상을 받아요).')),
      actions: [{ label: '취소', value: false }, { label: '입장', value: true, kind: 'danger' }] });
    if (!ok) return;
    const t = Date.now();
    const startAt = new Date(r.start_at).getTime();
    const me = (await getUser())?.id;
    const prev = r.members.find((m) => m.user_id === me)?.credited_ms || 0; // 재입장: 전에 싸운 시간은 그대로
    st.raid = { meId: me, id: r.id, boss: r.boss, min: r.minutes, need: r.need, startAt, joinedAt: Math.max(t, startAt), lastT: Math.max(t, startAt), status: 'in', creditedMs: prev, hpAcc: 0, inCount: Math.max(1, inCount), members: r.members, host: r.host };
    store.save();
    try { await setMyRaid(r.id, { status: 'in' }); } catch {}
    toast(`${def.name} 레이드 입장! 끝까지 버텨요`, 'good');
    sfx?.('levelup');
    ctx.openField?.();
    paintPanel(); syncRaid(true);
  }

  // ── 진행 ──
  const panel = h('div', { class: 'raid-panel px-box hidden' });
  function paintPanel() {
    watchRaid();
    const R = s().raid;
    panel.classList.toggle('hidden', !R || !!R.finished);
    if (!R || R.finished) return;
    const def = raidById(R.boss) || RAIDS[0];
    const end = R.startAt + R.min * 60000;
    const hp = raidHp(R);
    const dmg = teamDamageMin(R);
    const left = Math.max(0, 1 - dmg / hp);
    const drain = raidDrainPerMin(R, R.inCount);
    const pot = SHOP.filter((it) => it.kind === 'potion' && (s().inv.potions[it.id] || 0) > 0);
    clear(panel).append(
      h('div', { class: 'row space' }, h('b', { class: 'red' }, `⚔ 레이드 · ${def.name}`), h('span', { class: 'small' }, '남은 ', h('span', { class: 'raid-left', 'data-end': String(end) }, mmss(end - Date.now())))),
      h('div', { class: 'raid-hp' }, h('div', { class: 'fill', style: { width: `${left * 100}%` } }), h('span', {}, `보스 HP ${Math.ceil(left * 100)}%`)),
      h('p', { class: 'small' }, R.members.map((m) => `${nameOf(m)} ${ST_KO[m.status] || ''} ${Math.floor(memberMs(R, m) / 60000)}분`).join(' · ')),
      h('p', { class: `small ${drain * 5 > s().hp ? 'red' : 'muted'}` }, `내 체력 ${s().hp}/${HP_MAX} · 1분에 -${drain.toFixed(1)} (전투 중 ${R.inCount}/${R.need}명)`),
      h('div', { class: 'row wrap' },
        ...pot.map((it) => h('button', { class: 'btn sm', onclick: () => { const r = usePotion(it.id); toast(r.ok ? `체력 +${r.healed}` : r.msg, r.ok ? 'good' : 'bad'); updateHud(); paintPanel(); } }, `${it.name} (${s().inv.potions[it.id]})`)),
        h('button', { class: 'btn sm', onclick: leaveRaid }, '퇴장')));
  }
  // 멤버별 넣은 시간: 나는 로컬 값, 다른 사람은 마지막 보고값 + 전투 중이면 그 뒤로 흐른 시간
  function memberMs(R, m) {
    const end = R.startAt + R.min * 60000;
    if (m.user_id === R.meId) return R.creditedMs;
    let v = Number(m.credited_ms) || 0;
    if (m.status === 'in') v += Math.max(0, Math.min(Date.now(), end) - new Date(m.updated_at).getTime());
    return Math.min(v, R.min * 60000);
  }
  const teamDamageMin = (R) => R.members.reduce((a, m) => a + memberMs(R, m), 0) / 60000;

  function tick() {
    const R = s().raid;
    if (!R || R.finished) return;
    const t = Date.now();
    const end = R.startAt + R.min * 60000;
    const now = Math.min(t, end);
    if (R.status === 'in' && now > R.lastT) {
      const dt = now - R.lastT;
      // 체력 감소 (쓰러지는 순간까지만 시간 인정)
      const drain = raidDrainPerMin(R, R.inCount) * (dt / 60000);
      const hp0 = s().hp + R.hpAcc;
      if (hp0 - drain <= 0) {
        const alive = (hp0 / drain) * dt;
        R.creditedMs += alive; R.hpAcc = 0; s().hp = 0; s().dead = true; R.status = 'dead';
        pushLog(`레이드에서 쓰러졌어요 (${Math.floor(R.creditedMs / 60000)}분 버팀)`);
        setFlag('raid_dead'); if (R.inCount <= 1) setFlag('raid_solo');
        toast('💀 레이드 보스의 공격에 쓰러졌어요…', 'bad');
        syncRaid(true);
      } else {
        const v = hp0 - drain; s().hp = Math.floor(v); R.hpAcc = v - Math.floor(v);
        R.creditedMs += dt;
      }
      R.lastT = now;
      store.save();
    }
    // 보스 HP가 0이 되면 시간이 남아 있어도 바로 토벌 성공 (그때 전투 중인 사람이 보상)
    const slain = teamDamageMin(R) >= raidHp(R);
    if (slain && t < end) { if (t - slainTry > 10000) { slainTry = t; finish(true); } else paintPanel(); }
    else if (t >= end || R.members.length && R.members.every((m) => ['left', 'dead', 'declined', 'invited', 'done'].includes(m.user_id === R.meId ? R.status : m.status))) finish();
    else paintPanel();
    updateHud();
  }
  // 서버와 맞추기: 내 시간·상태 올리고, 다른 사람 상태 받아오기
  let lastSync = 0;
  async function syncRaid(force) {
    const R = s().raid;
    if (!R || R.finished || busy) return;
    if (!force && Date.now() - lastSync < 9000) return;
    lastSync = Date.now(); busy = true;
    try {
      const u = await getUser(); if (u) R.meId = u.id;
      await setMyRaid(R.id, { status: R.status, credited_ms: Math.round(R.creditedMs) });
      const st = await raidState(R.id);
      if (st) {
        R.members = st.members;
        R.inCount = Math.max(1, st.members.filter((m) => (m.user_id === R.meId ? R.status : m.status) === 'in').length);
        if (st.status === 'canceled') { toast('방장이 레이드를 취소했어요'); s().raid = null; }
      }
      store.save();
    } catch (e) { /* 네트워크 문제면 다음에 */ }
    busy = false;
    paintPanel();
  }
  async function leaveRaid() {
    const R = s().raid; if (!R) return;
    const ok = await modal({ title: '레이드 퇴장', body: '퇴장하면 더 이상 공격받지 않아요. 끝나기 전에 파티 탭에서 재입장할 수 있지만, 끝날 때 밖에 있으면 보상을 못 받아요. 나갈까요?', actions: [{ label: '계속 싸우기', value: false }, { label: '퇴장', value: true, kind: 'danger' }] });
    if (!ok) return;
    tick();
    R.status = 'left'; store.save();
    await syncRaid(true);
    s().raid = null; store.save();
    toast('레이드에서 나왔어요');
    paintPanel(); refreshTab();
  }
  let slainTry = 0;
  async function finish(bySlain = false, forceWin = false) {
    const R = s().raid; if (!R || R.finished) return;
    R.finished = true; store.save();
    await syncRaid(true).catch(() => {});
    const def = raidById(R.boss) || RAIDS[0];
    const st = await raidState(R.id).catch(() => null);
    if (st) R.members = st.members;
    const total = teamDamageMin({ ...R, finished: false });
    const win = forceWin || total >= raidHp(R);
    if (bySlain && !win && Date.now() < R.startAt + R.min * 60000) { R.finished = false; store.save(); paintPanel(); return; } // 서버 값으로 다시 보니 아직 → 계속 싸움
    const alive = R.status === 'in';
    const party = R.members.filter((m) => ['in', 'done', 'dead', 'left'].includes(m.user_id === R.meId ? R.status : m.status)).length;
    if (R.host === R.meId) setRaid(R.id, { status: win ? 'won' : 'lost' }).catch(() => {});
    setMyRaid(R.id, { status: alive ? 'done' : R.status, credited_ms: Math.round(R.creditedMs) }).catch(() => {});
    s().raid = null; store.save(); paintPanel();
    // MVP: 가장 오래 버틴 사람 (쓰러진 사람도 후보)
    const scores = R.members.map((m) => ({ m, ms: memberMs({ ...R, finished: false }, m) })).sort((a, b) => b.ms - a.ms);
    const mvp = scores[0]?.ms > 0 ? scores[0].m : null;
    const iAmMvp = mvp && mvp.user_id === R.meId;
    if (win && alive) {
      const rw = raidReward(R);
      const gold = rw.gold + (iAmMvp ? Math.round(rw.gold * RAID_MVP_BONUS) : 0);
      const xr = addXp(rw.xp); s().gold += gold; addHearts(rw.hearts, `레이드 ${def.name}`);
      s().stats.raidClears = (s().stats.raidClears || 0) + 1;
      if (iAmMvp) s().stats.raidMvp = (s().stats.raidMvp || 0) + 1;
      if (party >= 4) setFlag('raid4');
      if (R.min >= 120) setFlag('raid120');
      // 레이드 도감 + 첫 토벌 전용 오라
      s().dex.raids ||= {};
      const rec = s().dex.raids[def.id];
      const firstClear = !rec;
      const names = R.members.filter((m) => m.user_id !== R.meId && ['in', 'done', 'dead', 'left'].includes(m.status)).map(nameOf);
      if (rec) { rec.kills += 1; rec.party = names; } else s().dex.raids[def.id] = { kills: 1, first: dayKey(), party: names };
      const item = firstClear ? raidItemFor(def.id) : null;
      if (item && !s().inv.owned.includes(item.id)) { s().inv.owned.push(item.id); pushLog(`레이드 첫 토벌 보상 '${item.name}' 획득!`); }
      store.save();
      afterXp?.({ ...xr, gold });
      field?.celebrate?.(`레이드 토벌! ${def.name}`, 3, { purge: true });
      sfx?.('levelup');
      await modal({ title: '🏆 레이드 토벌 성공!', body: h('div', {}, h('div', { class: 'boss-face' }, bossFace(def.boss, 3)),
        h('p', {}, `${def.name}을(를) ${party}명이 함께 쓰러뜨렸어요!`),
        mvp && h('p', { class: 'gold' }, `⭐ MVP: ${nameOf(mvp)} (${Math.floor(scores[0].ms / 60000)}분)${iAmMvp ? ` · 골드 +${Math.round(RAID_MVP_BONUS * 100)}%` : ''}`),
        h('p', { class: 'gold' }, `+${rw.xp}XP · +${gold}G · 💗+${rw.hearts}`),
        item && h('p', { class: 'gold' }, `🎁 첫 토벌 보상: ${item.name} (상점 → 오라에서 장착)`)) });
    } else {
      await modal({ title: win ? '레이드는 성공했지만…' : '☠ 레이드 실패', body: h('div', {},
        h('p', {}, win ? '파티가 보스를 쓰러뜨렸지만, 끝까지 버티지 못해 보상을 못 받았어요.' : `${def.name}을(를) 쓰러뜨리지 못했어요. (데미지 ${Math.round((total / raidHp(R)) * 100)}%)`),
        h('p', { class: 'small muted' }, win ? '다음엔 물약을 챙기거나 더 많은 친구와 함께해요.' : `이 보스는 ${R.need}명이 ${R.min}분을 버텨야 쓰러져요.`)) });
    }
    updateHud(); if (getTab?.() === 'party') refreshTab();
  }

  // ── 실시간: 파티원 상태가 바뀌면 바로 반영 (Supabase Realtime). 안 되면 10초마다 맞추는 걸로 버팀 ──
  let raidCh = null, meCh = null, chRaidId = null, partyCh = null, partyKey = '';
  function watchRaid() {
    const R = s().raid;
    const id = R && !R.finished ? R.id : null;
    if (id === chRaidId) return;
    if (raidCh) { sb.removeChannel(raidCh); raidCh = null; }
    chRaidId = id;
    if (!id) return;
    raidCh = sb.channel(`raid-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'raid_members', filter: `raid_id=eq.${id}` }, (p) => {
        const R2 = s().raid; if (!R2 || R2.id !== id || !p.new?.user_id) return;
        const i = R2.members.findIndex((m) => m.user_id === p.new.user_id);
        if (i >= 0) R2.members[i] = { ...R2.members[i], ...p.new }; else R2.members.push(p.new);
        R2.inCount = Math.max(1, R2.members.filter((m) => (m.user_id === R2.meId ? R2.status : m.status) === 'in').length);
        paintPanel();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'raids', filter: `id=eq.${id}` }, (p) => {
        if (p.new?.status === 'canceled' && s().raid?.id === id) { toast('방장이 레이드를 취소했어요'); s().raid = null; store.save(); paintPanel(); }
        if (p.new?.status === 'won' && s().raid?.id === id && !s().raid.finished) finish(true, true); // 다른 파티원 쪽에서 먼저 쓰러뜨림
      })
      .subscribe();
  }
  // ── 내가 방장이거나 참가하기로 한 '모집 중' 레이드: 다른 사람의 수락·거절·참가를 실시간으로 ──
  function watchParty(raids) {
    const ids = (raids || []).filter((r) => r.status === 'recruit' && (r.host === r.me || r.myStatus === 'accepted')).map((r) => r.id).sort();
    const key = ids.join(',');
    if (key === partyKey) return;
    if (partyCh) { sb.removeChannel(partyCh); partyCh = null; }
    partyKey = key;
    if (!ids.length) return;
    partyCh = sb.channel(`party-${ids[0].slice(0, 8)}-${ids.length}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'raid_members', filter: `raid_id=in.(${ids.join(',')})` }, (p) => {
        const row = p.new; if (!row?.user_id) return;
        const r0 = cache.raids.find((r) => r.id === row.raid_id); if (!r0 || row.user_id === r0.me) return;
        const before = r0.members.find((m) => m.user_id === row.user_id)?.status;
        if (before === row.status) return; // 상태가 그대로면(진행 기록 갱신 등) 무시
        clearTimeout(partyDiffT); partyDiffT = setTimeout(partyDiff, 400); // 이름까지 받아오려고 한 번 새로 읽고 비교
      })
      .subscribe();
  }
  let partyDiffT = 0;
  async function partyDiff() {
    const old = cache.raids;
    let raids; try { raids = await myRaids(); } catch { return; }
    cache.raids = raids;
    for (const r of raids) {
      const o = old.find((x) => x.id === r.id); if (!o || r.status !== 'recruit') continue;
      const def = raidById(r.boss) || RAIDS[0];
      const joined = r.members.filter((m) => ['accepted', 'in'].includes(m.status)).length;
      for (const m of r.members) {
        if (m.user_id === r.me) continue;
        const was = o.members.find((x) => x.user_id === m.user_id)?.status;
        if (was === m.status) continue;
        if (m.status === 'accepted') {
          const full = joined >= r.need;
          toast(full && r.host === r.me ? `✅ ${nameOf(m)}님 참가! 인원이 다 모였어요 (${joined}/${r.need}) · 토벌을 시작하세요` : `✅ ${nameOf(m)}님이 「${def.name}」에 참가해요 (${joined}/${r.need})`, 'good');
          vib(full ? 'success' : 'medium');
        } else if (m.status === 'declined') {
          toast(`${nameOf(m)}님은 이번엔 참가하지 못해요`); vib('light');
        }
      }
    }
    watchParty(raids);
    if (getTab?.() === 'party') refreshTab();
  }
  // 나한테 온 초대·시작 신호 (내 raid_members 줄이 생기거나 바뀌면)
  async function watchMe() {
    const u = await getUser().catch(() => null);
    if (!u || meCh) return;
    meCh = sb.channel(`me-${u.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'raid_members', filter: `user_id=eq.${u.id}` }, (p) => { if (s().raid && p.new?.raid_id === s().raid.id) return; setTimeout(poll, 500); if (getTab?.() === 'party') refreshTab(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships', filter: `addressee=eq.${u.id}` }, (p) => {
        if (p.eventType === 'INSERT') toast('👥 새 친구 요청이 왔어요 (파티 탭)', 'good');
        if (getTab?.() === 'party') refreshTab();
      })
      .subscribe();
  }

  // ── 초대·시작 알림 (앱을 보고 있을 때 1분마다) ──
  async function poll() {
    if (document.hidden) return;
    const u = await getUser().catch(() => null); if (!u) return;
    let raids;
    try { [, , raids] = await prefetch(); } catch { try { raids = await myRaids(); cache.raids = raids; watchParty(raids); } catch { return; } }
    const seen = (s().raidSeen ||= {});
    for (const r of raids) {
      const def = raidById(r.boss) || RAIDS[0];
      const host = r.members.find((m) => m.user_id === r.host);
      if (r.myStatus === 'invited' && !seen[`i${r.id}`]) {
        seen[`i${r.id}`] = 1; store.save();
        const rw = raidReward(r);
        const v = await modal({ title: '✉ 레이드 초대장', body: h('div', {},
          h('div', { class: 'boss-face' }, bossFace(def.boss, 2)),
          h('p', {}, `${nameOf(host)}님이 레이드에 초대했어요!`),
          h('p', {}, h('b', {}, def.name), ` · ${r.minutes}분 · ${r.need}명 필요`),
          h('p', { class: 'small muted' }, def.desc),
          h('p', { class: 'small gold' }, `토벌하면 +${rw.xp}XP · +${rw.gold}G · 💗+${rw.hearts}`)),
          actions: [{ label: '나중에', value: null }, { label: '거절', value: false }, { label: '수락', value: true, kind: 'primary' }] });
        if (v === true || v === false) await respond(r, v);
      }
      // 시작 알림은 초대받은 사람에게만 (방장은 시작 누르면서 바로 입장 창이 떠요)
      if (r.status === 'active' && r.myStatus === 'accepted' && r.host !== r.me && !s().raid && !entering && !seen[`a${r.id}`]) {
        seen[`a${r.id}`] = 1; store.save();
        const go = await modal({ title: '⚔ 레이드가 시작됐어요!', body: h('p', {}, `${nameOf(host)}님이 ${def.name} 토벌을 시작했어요. 입장할까요?`), actions: [{ label: '나중에', value: false }, { label: '입장', value: true, kind: 'primary' }] });
        if (go) enterRaid(r);
      }
    }
  }

  const timers = [setInterval(tick, 2000), setInterval(() => syncRaid(false), 10000), setInterval(poll, 60000)];
  setTimeout(() => { tick(); syncRaid(true); poll(); watchMe(); }, 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); syncRaid(true); poll(); watchMe(); } });
  paintPanel();
  return { partyTab, panel, destroy: () => timers.forEach(clearInterval), inRaid: () => !!s().raid && !s().raid.finished, enterRaid };
}
