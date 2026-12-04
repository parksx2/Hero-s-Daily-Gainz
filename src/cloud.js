// 계정 연동 (Supabase): 카카오·구글 로그인 + 클라우드 백업/복원
// - 게임은 지금처럼 폰에 먼저 저장하고, 클라우드는 백업·다른 기기 동기화 용도
// - DB 접근은 이 파일에만 모아둠 (나중에 다른 서비스로 옮길 때 여기만 고치면 됨)
import { createClient } from '@supabase/supabase-js';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { store, SAVE_KEY } from './store.js';

// 공개용 키(publishable)라 앱에 들어가도 괜찮음. 데이터는 DB 보안 규칙(본인 것만)으로 보호
const URL_ = import.meta.env.VITE_SUPABASE_URL || 'https://saprlibvlalownqcxfpq.supabase.co';
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Yb7aIg9EmRlfkfOiun3O3w_lJXt2yew';
const REDIRECT = 'herosdailygainz://auth-callback';
// 구글 '웹 애플리케이션' OAuth 클라이언트 ID (공개값). 있으면 안드로이드 기본 구글 계정 선택 창으로 로그인
const GOOGLE_WEB_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID || '802257064858-oheo4taqde435nbhrga6f5st5pv3guec.apps.googleusercontent.com'; // 로그인 끝나고 앱으로 돌아오는 주소
const META_KEY = 'hdg.cloud';

const native = () => !!window.Capacitor?.isNativePlatform?.();
export const sb = createClient(URL_, KEY, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: !native(), storageKey: 'hdg.auth' },
});

// ── 동기화 상태 (이 기기 기준) ──
function meta() { try { return JSON.parse(localStorage.getItem(META_KEY) || '{}'); } catch { return {}; } }
function setMeta(m) { try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch {} }
export const lastSyncAt = () => meta().at || 0;
// 저장 데이터가 바뀌었는지 빠르게 비교용 (내용 해시)
function hashState(s) {
  const str = JSON.stringify(s || {});
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `${str.length}:${(h >>> 0).toString(36)}`;
}
function deviceName() {
  let id = localStorage.getItem('hdg.device');
  if (!id) { id = Math.random().toString(36).slice(2, 8); localStorage.setItem('hdg.device', id); }
  return `${native() ? 'Android' : 'Web'}-${id}`;
}

// 사냥처럼 계속 바뀌는 값은 빼고, '의미 있는 진행'만 비교 (충돌 판단용)
export function progressSig(s) {
  if (!s) return '';
  return [s.lv, s.tier, s.rebirths || 0, (s.workLog || []).length, Object.keys(s.days || {}).length,
    Object.keys(s.ach?.got || {}).length, (s.inv?.owned || []).length].join('|');
}
export function summarize(s) {
  if (!s) return null;
  return { nick: s.nickname, lv: s.lv, tier: s.tier, cls: s.cls, reb: s.rebirths || 0, sets: (s.workLog || []).length, days: Object.keys(s.days || {}).length, gold: s.gold, sig: progressSig(s) };
}
const isFresh = (s) => !s || ((s.workLog || []).length === 0 && (s.lv || 1) <= 2 && !(s.rebirths > 0));

// ── 로그인 ──
let authCbs = new Set();
export function onAuth(fn) { authCbs.add(fn); return () => authCbs.delete(fn); }
// 주의: 이 콜백 안에서 바로 supabase를 다시 부르면 내부 잠금에 걸려 최대 10초 멈춤 → 다음 틱으로 미룸
sb.auth.onAuthStateChange((ev, session) => { setTimeout(() => authCbs.forEach((fn) => { try { fn(ev, session); } catch {} }), 0); });

export async function getUser() {
  const { data } = await sb.auth.getSession();
  return data.session?.user || null;
}
export function userLabel(u) {
  if (!u) return '';
  const md = u.user_metadata || {};
  const prov = u.app_metadata?.provider === 'kakao' ? '카카오' : u.app_metadata?.provider === 'google' ? '구글' : (u.app_metadata?.provider || '');
  return `${prov} · ${md.name || md.full_name || md.nickname || md.preferred_username || u.email || '내 계정'}`;
}

let loginPending = false;
export const takeLoginPending = () => { const v = loginPending; loginPending = false; return v; };
// 안드로이드 기본 구글 로그인 (주소창 없는 계정 선택 창) → 받은 ID 토큰을 Supabase에 넘김
let slInit = null;
async function sha256hex(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function nativeGoogle() {
  if (!slInit) slInit = SocialLogin.initialize({ google: { webClientId: GOOGLE_WEB_ID, mode: 'online' } });
  await slInit;
  const raw = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
  let res;
  try { res = await SocialLogin.login({ provider: 'google', options: { nonce: await sha256hex(raw) } }); }
  catch (e) { loginPending = false; if (/cancel/i.test(e?.message || '')) return; throw e; }
  const idToken = res?.result?.idToken;
  if (!idToken) { loginPending = false; throw new Error('구글 토큰을 받지 못했어요'); }
  const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token: idToken, nonce: raw });
  if (error) { loginPending = false; throw error; }
}
export const nativeGoogleReady = () => native() && !!GOOGLE_WEB_ID;

export async function signIn(provider) {
  loginPending = true;
  if (provider === 'google' && nativeGoogleReady()) return nativeGoogle();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: native() ? REDIRECT : `${location.origin}${location.pathname}`,
      skipBrowserRedirect: native(),
      queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined,
    },
  });
  if (error) throw error;
  if (native()) await Browser.open({ url: data.url });
}
// 자동 백업: 앱을 내릴 때 + 앱을 보는 동안 5분마다
// 내용이 하나도 안 바뀌었으면 안 올림 / 레벨·세트 같은 진행이 바뀌었으면 바로 / 사냥 골드 같은 자잘한 변화는 minGap(기본 5분)마다
export async function pushIfNeeded({ minGap = 5 * 60000 } = {}) {
  const u = await getUser(); if (!u || !store.s) return null;
  const m = meta();
  if (m.uid === u.id) {
    if (m.hash && m.hash === hashState(store.s)) return null;
    if (progressSig(store.s) === m.sig && Date.now() - (m.at || 0) < minGap) return null;
  }
  return push();
}
// 게스트(익명) 계정: 카카오·구글 없이 바로 친구 코드를 받음. 앱을 지우면 다시 찾을 수 없음
export async function signInGuest() {
  loginPending = true;
  const { error } = await sb.auth.signInAnonymously();
  if (error) { loginPending = false; throw error; }
}
// 기기 구글 계정 선택 상태도 풀기 (다음 로그인 때 계정을 다시 고르게). 실패해도 로그아웃은 계속
async function googleLogout() { if (nativeGoogleReady() && slInit) { try { await SocialLogin.logout({ provider: 'google' }); } catch {} } }
export async function signOut() { try { await (await import('./push.js')).dropPushToken(); } catch {} await googleLogout(); setMeta({}); await sb.auth.signOut({ scope: 'local' }); }

// 브라우저에서 로그인 끝 → herosdailygainz://auth-callback?code=... 로 앱이 다시 열림
let pendingErr = null;
const handledUrls = new Set();
if (native()) {
  App.addListener('appUrlOpen', async ({ url }) => {
    if (!url || !url.startsWith(REDIRECT)) return;
    // 같은 주소가 두 번 들어오는 경우가 있어서(앱 재개 + 새 인텐트) 한 번만 처리
    if (handledUrls.has(url)) return;
    handledUrls.add(url);
    try { await Browser.close(); } catch {}
    let code = null, err = null;
    try {
      const u = new URL(url);
      const hash = new URLSearchParams((u.hash || '').replace(/^#/, ''));
      code = u.searchParams.get('code');
      err = u.searchParams.get('error_description') || hash.get('error_description') || u.searchParams.get('error');
    } catch { err = '로그인 주소를 읽지 못했어요'; }
    if (code) {
      const { error } = await sb.auth.exchangeCodeForSession(code);
      if (error) {
        // 이미 로그인된 상태면(먼저 들어온 쪽이 처리함) 오류로 보지 않음
        const { data } = await sb.auth.getSession();
        if (!data.session) err = /verifier/i.test(error.message) ? '로그인이 중간에 끊겼어요. 다시 시도해 주세요' : error.message;
      }
    }
    if (err) { pendingErr = err; authCbs.forEach((fn) => { try { fn('ERROR', null, err); } catch {} }); }
  });
  // 앱이 다시 보일 때 토큰 자동 갱신 재개
  App.addListener('appStateChange', ({ isActive }) => { if (isActive) sb.auth.startAutoRefresh(); else sb.auth.stopAutoRefresh(); });
}
export function takeAuthError() { const e = pendingErr; pendingErr = null; return e; }

// ── 클라우드 저장 ──
// saves: 계정당 한 줄 (게임 상태, 운동 기록은 뺀 가벼운 데이터)
// workouts: 운동 기록 한 세트 = 한 줄. 새로 생긴 것만 올리고, 지운 것만 지움 (이 기기가 마지막으로 맞춘 목록과 비교)
const LOG_KEY = 'hdg.logsync';
function logSync() { try { return JSON.parse(localStorage.getItem(LOG_KEY) || '{}'); } catch { return {}; } }
function setLogSync(uid, ts) { try { localStorage.setItem(LOG_KEY, JSON.stringify({ uid, ts })); } catch {} }
const stateOnly = (s) => { const { workLog, ...rest } = s; return { ...rest, logV: 2 }; }; // 운동 기록 뺀 상태
const row = (uid, e) => ({ user_id: uid, t: e.t, day: e.day, sport: e.sport, ex: e.ex, v: e.v || {} });
async function chunked(list, size, fn) { for (let i = 0; i < list.length; i += size) { const { error } = await fn(list.slice(i, i + size)); if (error) throw error; } }

// 운동 기록 맞추기. full=true면 클라우드 기록을 전부 지우고 이 폰 기록으로 다시 올림 (새로 시작·이 폰 유지)
async function syncLog(uid, { full = false } = {}) {
  const log = store.s.workLog || [];
  const prev = logSync();
  const known = !full && prev.uid === uid ? new Set(prev.ts || []) : null;
  if (!known) {
    if (full) { const { error } = await sb.from('workouts').delete().eq('user_id', uid); if (error) throw error; }
    await chunked(log, 500, (part) => sb.from('workouts').upsert(part.map((e) => row(uid, e)), { onConflict: 'user_id,t' }));
  } else {
    const now = new Set(log.map((e) => e.t));
    const added = log.filter((e) => !known.has(e.t));
    // 오래돼서 폰에서 잘려 나간 기록(3000세트 초과)은 지운 걸로 보지 않음 → 클라우드에 남겨둠
    const oldest = log.length ? log[log.length - 1].t : Infinity;
    const removed = [...known].filter((t) => !now.has(t) && t >= oldest);
    if (added.length) await chunked(added, 500, (part) => sb.from('workouts').upsert(part.map((e) => row(uid, e)), { onConflict: 'user_id,t' }));
    if (removed.length) await chunked(removed, 200, (part) => sb.from('workouts').delete().eq('user_id', uid).in('t', part));
  }
  setLogSync(uid, log.map((e) => e.t));
}
// 클라우드의 운동 기록 전부 (최근 3000세트)
async function fetchLog(uid) {
  const out = [];
  for (let i = 0; i < 3000; i += 1000) {
    const { data, error } = await sb.from('workouts').select('t, day, sport, ex, v').eq('user_id', uid).order('t', { ascending: false }).range(i, i + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function fetchRemote() {
  const u = await getUser(); if (!u) return null;
  const { data, error } = await sb.from('saves').select('data, rev, summary, device, updated_at').eq('user_id', u.id).maybeSingle();
  if (error) throw error;
  return data; // 없으면 null (운동 기록은 불러올 때 따로 받음)
}
export async function fetchRemoteSummary() {
  const u = await getUser(); if (!u) return null;
  const { data, error } = await sb.from('saves').select('rev, summary, device, updated_at').eq('user_id', u.id).maybeSingle();
  if (error) throw error;
  return data;
}
const remoteSig = (remote) => remote?.summary?.sig ?? progressSig(remote?.data);

// 올리기. force=true면 클라우드 rev와 상관없이 덮어씀 (사용자가 '이 폰 기록 유지'·'새로 시작'을 고른 경우)
// 반환: { ok } | { conflict, remote } | { skip }
let pushing = null;
export async function push({ force = false } = {}) {
  if (pushing) return pushing;
  pushing = (async () => {
    const u = await getUser(); if (!u || !store.s) return { skip: true };
    const m = meta();
    const body = { data: stateOnly(store.s), summary: summarize(store.s), device: deviceName(), updated_at: new Date().toISOString() };
    const known = m.uid === u.id ? (m.rev || 0) : 0;
    const done = async (rev, full) => {
      // 상태 줄은 이미 올라갔으니 rev부터 기록 (운동 기록 올리기가 실패해도 다음 백업 때 다시 시도, 충돌로 오해하지 않게)
      setMeta({ uid: u.id, rev, sig: progressSig(store.s), at: Date.now(), hash: null });
      if (full) setLogSync(null, []); // 전부 다시 올려야 함을 표시 (중간에 실패하면 다음에 처음부터)
      await syncLog(u.id, { full });
      setMeta({ uid: u.id, rev, sig: progressSig(store.s), at: Date.now(), hash: hashState(store.s) });
      return { ok: true };
    };
    if (force) {
      const r = await fetchRemoteSummary();
      if (!r) { const { error } = await sb.from('saves').insert({ user_id: u.id, rev: 1, ...body }); if (error) throw error; return done(1, true); }
      const rev = r.rev + 1;
      const { error } = await sb.from('saves').update({ rev, ...body }).eq('user_id', u.id);
      if (error) throw error;
      return done(rev, true);
    }
    if (!known) {
      const { error } = await sb.from('saves').insert({ user_id: u.id, rev: 1, ...body });
      if (error) {
        if (error.code === '23505') return { conflict: true, remote: await fetchRemote() }; // 이미 클라우드에 기록이 있음
        throw error;
      }
      return done(1, true);
    }
    // 내가 마지막으로 본 rev일 때만 덮어씀 → 그 사이 다른 폰이 올렸으면 충돌
    const { data, error } = await sb.from('saves').update({ rev: known + 1, ...body }).eq('user_id', u.id).eq('rev', known).select('rev');
    if (error) throw error;
    if (!data?.length) {
      const remote = await fetchRemote();
      if (!remote) { setMeta({}); return push(); } // 클라우드 기록이 지워졌으면 새로 올림
      return { conflict: true, remote };
    }
    return done(known + 1, false);
  })();
  try { return await pushing; } finally { pushing = null; }
}

// 클라우드 기록으로 바꾸기 → 앱을 다시 시작
export async function applyRemote(remote) {
  store.frozen = true; // 지금 게임 상태가 다시 저장돼서 불러온 기록을 덮어쓰지 않게
  const u = await getUser();
  const data = { ...remote.data };
  // 예전 방식(상태 안에 운동 기록)이면 그대로, 새 방식이면 workouts 표에서 받아옴
  if (data.logV === 2 && u) {
    try { data.workLog = await fetchLog(u.id); } catch (e) { store.frozen = false; throw e; }
  }
  data.workLog ||= [];
  delete data.logV;
  store.s = data;
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  if (u) setLogSync(u.id, remote.data.logV === 2 ? data.workLog.map((e) => e.t) : []); // 예전 방식이면 다음 백업 때 전부 올림
  setMeta({ uid: u?.id, rev: remote.rev, sig: remoteSig(remote), at: Date.now() });
  location.reload();
}

// 로그인 직후 / 앱 시작 때: 무엇을 해야 하는지 판단
// 반환: { action: 'none' | 'pushed' | 'loaded' | 'ask', remote }
export async function reconcile() {
  const u = await getUser(); if (!u) return { action: 'none' };
  const m = meta();
  const remote = await fetchRemote();
  const local = store.s;
  if (!remote) { if (local) { const r = await push(); return { action: r.ok ? 'pushed' : 'none' }; } return { action: 'none' }; }
  const known = m.uid === u.id ? (m.rev || 0) : 0;
  if (!local) return { action: 'ask', remote }; // 이 폰엔 기록 없음 → 불러오기 제안
  // 내용(진행)이 같으면 묻지 않고 맞춘 걸로 처리
  if (progressSig(local) === remoteSig(remote) && local.gold === remote.data?.gold) {
    setMeta({ uid: u.id, rev: remote.rev, sig: progressSig(local), at: Date.now() });
    return { action: 'none' };
  }
  if (known && remote.rev === known) { if (progressSig(local) !== m.sig) await push(); return { action: 'pushed' }; }
  // 클라우드가 더 새것(다른 폰에서 올림)이거나, 이 계정으로 처음 연결한 폰
  const localChanged = !known ? !isFresh(local) : progressSig(local) !== m.sig;
  if (!localChanged) return { action: 'load', remote };
  return { action: 'ask', remote };
}

export async function deleteAccount() {
  const { error } = await sb.rpc('delete_my_account');
  if (error) throw error;
  await googleLogout(); await sb.auth.signOut(); setMeta({}); try { localStorage.removeItem(LOG_KEY); } catch {}
}
