// 💎(유료 재화) 지갑: 진짜 잔액은 서버(Supabase wallets)에만 있음.
// 앱의 store.s.gems 는 화면 표시용 사본. 받기는 줄(queue)에 넣었다가 서버에 보내고(재시도 안전),
// 쓰기는 반드시 서버를 거쳐야 함 (오프라인·로그아웃 상태에선 💎 사용 불가).
import { sb, getUser, onAuth } from './cloud.js';
import { store } from './store.js';

let onChange = null;
export const onGemsChange = (fn) => { onChange = fn; };
const S = () => store.s;
// security.sql 을 아직 실행 안 한 서버면 예전처럼 폰 안에서만 처리 (테스트 중 깨지지 않게)
let serverReady = true;
const missingFn = (e) => /gem_(balance|grant|spend)|PGRST202|does not exist/i.test(`${e?.message || ''} ${e?.code || ''}`);
const setGems = (g) => { if (typeof g === 'number') { S().gems = g; store.save(); onChange?.(); } };

// 서버 잔액으로 맞추기 (앱 시작·로그인·복귀 때)
export async function refreshGems() {
  if (!(await getUser())) return null;
  await flushGems();
  const { data, error } = await sb.rpc('gem_balance');
  if (error) { if (missingFn(error)) serverReady = false; return null; }
  serverReady = true; setGems(data);
  return data;
}

// 💎 받기: 화면엔 바로 더하고, 서버에는 줄을 세워 보냄
export function grantGems(reason, ref, amount) {
  if (!amount) return;
  const st = S();
  st.gems = (st.gems || 0) + amount;
  (st.gemQ ||= []).push({ reason, ref: String(ref).slice(0, 80), amount });
  store.save(); onChange?.();
  flushGems();
}
let flushing = null;
export function flushGems() {
  if (flushing) return flushing;
  flushing = (async () => {
    try {
      const st = S(); if (!st.gemQ?.length) return;
      if (!(await getUser())) return;
      while (st.gemQ.length) {
        const q = st.gemQ[0];
        const { data, error } = await sb.rpc('gem_grant', { p_reason: q.reason, p_ref: q.ref, p_amount: q.amount });
        if (error) {
          if (missingFn(error)) { serverReady = false; st.gemQ = []; store.save(); return; } // 서버 준비 전: 폰 값 유지
          if (/limit|bad amount|bad reason|bad ref/.test(error.message || '')) { st.gemQ.shift(); store.save(); continue; } // 서버가 거절 → 버림
          return; // 네트워크 등: 다음에 다시
        }
        st.gemQ.shift(); setGems(data);
      }
    } finally { flushing = null; }
  })();
  return flushing;
}

// 💎 쓰기: 서버가 확인해야만 성공
export async function spendGems(reason, ref, amount) {
  const st = S();
  if (!amount) return { ok: true };
  if (!(await getUser())) return { ok: false, msg: '💎는 로그인(게스트 포함)한 상태에서만 쓸 수 있어요' };
  await flushGems();
  if (!serverReady) { // 서버 준비 전: 예전처럼 폰 안에서
    if ((st.gems || 0) < amount) return { ok: false, msg: `💎가 ${amount - (st.gems || 0)}개 부족해요` };
    st.gems -= amount; store.save(); onChange?.(); return { ok: true };
  }
  const { data, error } = await sb.rpc('gem_spend', { p_reason: reason, p_ref: String(ref).slice(0, 80), p_amount: amount });
  if (error) {
    if (missingFn(error)) { serverReady = false; return spendGems(reason, ref, amount); }
    if (/insufficient/.test(error.message || '')) { await refreshGems(); return { ok: false, msg: `💎가 부족해요 (보유 ${S().gems || 0}개)` }; }
    return { ok: false, msg: '연결이 불안정해요. 잠시 후 다시 시도해 주세요' };
  }
  setGems(data);
  return { ok: true };
}

// 로그인하면 바로 서버 잔액으로 맞춤
onAuth((ev) => { if (ev === 'SIGNED_IN') refreshGems().catch(() => {}); });

// 닉네임 변경권: 서버에서 💎 차감 + 닉네임 변경을 한 번에 (supabase/nickname.sql 의 change_nickname)
export async function changeNickname(nick, cost) {
  if (!(await getUser())) return { ok: false, msg: '로그인(게스트 포함)한 상태에서만 바꿀 수 있어요' };
  await flushGems();
  const { data, error } = await sb.rpc('change_nickname', { p_nick: nick });
  if (!error) { setGems(data); return { ok: true }; }
  const m = `${error.message || ''} ${error.code || ''}`;
  if (/insufficient/.test(m)) { await refreshGems(); return { ok: false, msg: `💎가 부족해요 (보유 ${S().gems || 0}개)` }; }
  if (/bad nickname/.test(m)) return { ok: false, msg: '쓸 수 없는 닉네임이에요' };
  if (/PGRST202|change_nickname|does not exist/i.test(m)) { // 서버 SQL 실행 전: 💎만 차감하고 폰에서 바꿈
    const r = await spendGems('shop', `nick_${Date.now()}`, cost);
    return r.ok ? { ok: true } : r;
  }
  return { ok: false, msg: '연결이 불안정해요. 잠시 후 다시 시도해 주세요' };
}
