// 친구 · 레이드 DB 접근 (Supabase). 화면은 raidui.js
import { sb, getUser } from './cloud.js';
import { store } from './store.js';

const must = ({ data, error }) => { if (error) throw error; return data; };
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 0·O·1·I 뺌
const newCode = () => 'HDG' + [...crypto.getRandomValues(new Uint8Array(6))].map((x) => CODE_CHARS[x % CODE_CHARS.length]).join('');

// ── 프로필 (친구 코드) ──
let myProfile = null;
export const cachedProfile = () => myProfile;
export async function ensureProfile() {
  const u = await getUser(); if (!u) return null;
  const s = store.s || {};
  const info = { nickname: s.nickname || '용사', lv: s.lv || 1, cls: s.cls || null, tier: s.tier || 0, updated_at: new Date().toISOString() };
  let p = must(await sb.from('profiles').select('*').eq('user_id', u.id).maybeSingle());
  if (!p) {
    for (let i = 0; i < 5 && !p; i++) {
      const { data, error } = await sb.from('profiles').insert({ user_id: u.id, code: newCode(), ...info }).select().single();
      if (!error) p = data; else if (error.code !== '23505') throw error; // 코드가 겹치면 다시
    }
  } else if (p.nickname !== info.nickname || p.lv !== info.lv || p.tier !== info.tier || p.cls !== info.cls) {
    p = must(await sb.from('profiles').update(info).eq('user_id', u.id).select().single());
  }
  // 닉네임은 서버가 한 번 정해지면 고정(supabase/nickname.sql) → 서버 쪽 이름을 따름
  if (p?.nickname && p.nickname !== '용사' && store.s && p.nickname !== store.s.nickname) { store.s.nickname = p.nickname; store.save(); }
  myProfile = p;
  return p;
}
export async function findByCode(code) {
  const c = String(code || '').trim().toUpperCase().replace(/\s/g, '');
  if (!c) return null;
  const code2 = c.startsWith('HDG') ? c : `HDG${c}`;
  // 프로필 목록은 친구·파티원만 보이므로 코드 검색은 서버 함수로 (security.sql)
  const { data, error } = await sb.rpc('find_profile_by_code', { p_code: code2 });
  if (!error) return data?.[0] || null;
  if (!/find_profile_by_code/.test(error.message || '')) throw error;
  return must(await sb.from('profiles').select('user_id, code, nickname, lv, cls, tier').eq('code', code2).maybeSingle()); // SQL 실행 전
}
async function profilesOf(ids) {
  if (!ids.length) return {};
  const list = must(await sb.from('profiles').select('user_id, code, nickname, lv, cls, tier').in('user_id', ids));
  return Object.fromEntries(list.map((p) => [p.user_id, p]));
}

// ── 친구 ──
// 반환: { friends: [profile], incoming: [profile], outgoing: [profile] }
export async function listFriends() {
  const u = await getUser(); if (!u) return { friends: [], incoming: [], outgoing: [] };
  const rows = must(await sb.from('friendships').select('*').or(`requester.eq.${u.id},addressee.eq.${u.id}`));
  const other = (r) => (r.requester === u.id ? r.addressee : r.requester);
  const prof = await profilesOf([...new Set(rows.map(other))]);
  const pick = (f) => rows.filter(f).map((r) => prof[other(r)] || { user_id: other(r), nickname: '(알 수 없음)', lv: 1 });
  const out = {
    friends: pick((r) => r.status === 'accepted'),
    incoming: pick((r) => r.status === 'pending' && r.addressee === u.id),
    outgoing: pick((r) => r.status === 'pending' && r.requester === u.id),
  };
  if (store.s) { store.s.stats.friends = Math.max(store.s.stats.friends || 0, out.friends.length); }
  return out;
}
export async function requestFriend(userId) {
  const u = await getUser();
  if (userId === u.id) throw new Error('나 자신은 친구로 추가할 수 없어요');
  // 상대가 먼저 보낸 요청이 있으면 바로 수락
  const back = must(await sb.from('friendships').select('*').eq('requester', userId).eq('addressee', u.id).maybeSingle());
  if (back) { must(await sb.from('friendships').update({ status: 'accepted' }).eq('requester', userId).eq('addressee', u.id)); return 'accepted'; }
  const { error } = await sb.from('friendships').insert({ requester: u.id, addressee: userId });
  if (error && error.code !== '23505') throw error;
  return 'sent';
}
export async function acceptFriend(userId) {
  const u = await getUser();
  must(await sb.from('friendships').update({ status: 'accepted' }).eq('requester', userId).eq('addressee', u.id));
}
export async function removeFriend(userId) {
  const u = await getUser();
  must(await sb.from('friendships').delete().or(`and(requester.eq.${u.id},addressee.eq.${userId}),and(requester.eq.${userId},addressee.eq.${u.id})`));
}

// ── 레이드 ──
export async function createRaid(raid, inviteIds) {
  const u = await getUser();
  // id를 여기서 만들어 넣음: insert 후 바로 select하면 아직 멤버 행이 없어 읽기 정책(in_raid)에 막혀요
  const row = { id: crypto.randomUUID(), invite_token: crypto.randomUUID(), host: u.id, boss: raid.id, minutes: raid.min, need: raid.need, status: 'recruit' };
  let res = await sb.from('raids').insert(row);
  if (res.error && /invite_token/.test(res.error.message)) { delete row.invite_token; res = await sb.from('raids').insert(row); } // invite.sql 실행 전
  must(res);
  const r = { ...row, created_at: new Date().toISOString(), start_at: null };
  const rows = [{ raid_id: r.id, user_id: u.id, status: 'accepted' }, ...inviteIds.map((id) => ({ raid_id: r.id, user_id: id, status: 'invited' }))];
  must(await sb.from('raid_members').insert(rows));
  return r;
}
// 나와 관련된 모집 중·진행 중 레이드 + 참가자 (프로필 포함)
export async function myRaids() {
  const u = await getUser(); if (!u) return [];
  const mine = must(await sb.from('raid_members').select('raid_id, status').eq('user_id', u.id));
  const ids = mine.map((m) => m.raid_id);
  if (!ids.length) return [];
  const raids = must(await sb.from('raids').select('*').in('id', ids).in('status', ['recruit', 'active']).order('created_at', { ascending: false }));
  if (!raids.length) return [];
  const members = must(await sb.from('raid_members').select('*').in('raid_id', raids.map((r) => r.id)));
  const prof = await profilesOf([...new Set(members.map((m) => m.user_id))]);
  return raids.map((r) => ({
    ...r,
    me: u.id,
    myStatus: mine.find((m) => m.raid_id === r.id)?.status,
    members: members.filter((m) => m.raid_id === r.id).map((m) => ({ ...m, profile: prof[m.user_id] })),
  }));
}
export async function raidState(raidId) {
  const r = must(await sb.from('raids').select('*').eq('id', raidId).maybeSingle());
  if (!r) return null;
  const members = must(await sb.from('raid_members').select('*').eq('raid_id', raidId));
  const prof = await profilesOf(members.map((m) => m.user_id));
  return { ...r, members: members.map((m) => ({ ...m, profile: prof[m.user_id] })) };
}
export async function setMyRaid(raidId, patch) {
  const u = await getUser();
  must(await sb.from('raid_members').update({ ...patch, updated_at: new Date().toISOString() }).eq('raid_id', raidId).eq('user_id', u.id));
}
export async function setRaid(raidId, patch) { must(await sb.from('raids').update(patch).eq('id', raidId)); }
export async function startRaid(raidId) {
  must(await sb.from('raids').update({ status: 'active', start_at: new Date().toISOString() }).eq('id', raidId));
  // 참가자 줄을 한 번 건드려서, 앱을 켜둔 친구에게 '시작' 신호가 바로 가게 (실시간)
  await sb.from('raid_members').update({ updated_at: new Date().toISOString() }).eq('raid_id', raidId);
}

// ── 초대 링크 ──
export async function raidInviteInfo(raidId, token) {
  const { data, error } = await sb.rpc('raid_invite_info', { p_raid: raidId, p_token: token });
  if (error) throw new Error(error.message);
  return data;
}
export async function joinRaidByLink(raidId, token) {
  const { error } = await sb.rpc('join_raid_by_link', { p_raid: raidId, p_token: token });
  if (error) {
    const m = error.message || '';
    throw new Error(/busy/.test(m) ? '이미 참가 중인 레이드가 있어요. 끝나거나 나간 뒤에 참가할 수 있어요' : /full/.test(m) ? '레이드 인원이 꽉 찼어요 (최대 4명)' : /ended|closed/.test(m) ? '이미 끝난 레이드예요' : /invalid/.test(m) ? '초대 링크가 올바르지 않아요' : /function|does not exist|schema cache/i.test(m) ? '서버에 초대 링크 기능(invite.sql)이 아직 없어요' : m);
  }
}
// 방장이 이미 만든 레이드에 앱 친구를 더 초대
export async function inviteToRaid(raidId, ids) {
  if (!ids.length) return;
  must(await sb.from('raid_members').upsert(ids.map((id) => ({ raid_id: raidId, user_id: id, status: 'invited' })), { onConflict: 'raid_id,user_id', ignoreDuplicates: true }));
}

// 지난 레이드 (끝났거나 취소된 것) — 토벌 이력
export async function raidHistory(limit = 30) {
  const u = await getUser(); if (!u) return [];
  const mine = must(await sb.from('raid_members').select('raid_id, status, credited_ms').eq('user_id', u.id));
  const ids = mine.map((m) => m.raid_id);
  if (!ids.length) return [];
  const raids = must(await sb.from('raids').select('*').in('id', ids).order('created_at', { ascending: false }).limit(100));
  const now = Date.now();
  const past = raids.filter((r) => ['won', 'lost', 'canceled'].includes(r.status) || (r.status === 'active' && r.start_at && new Date(r.start_at).getTime() + r.minutes * 60000 < now)).slice(0, limit);
  if (!past.length) return [];
  const members = must(await sb.from('raid_members').select('*').in('raid_id', past.map((r) => r.id)));
  const prof = await profilesOf([...new Set(members.map((m) => m.user_id))]);
  return past.map((r) => ({ ...r, me: u.id, my: mine.find((m) => m.raid_id === r.id), members: members.filter((m) => m.raid_id === r.id).map((m) => ({ ...m, profile: prof[m.user_id] })) }));
}
