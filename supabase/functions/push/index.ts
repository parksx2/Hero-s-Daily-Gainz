// 용사는 오늘도 득근 중 — 푸시 알림 보내기 (Supabase Edge Function, 이름: push)
// Database Webhook이 부름: raid_members INSERT(초대) / raids UPDATE(시작) / friendships INSERT·UPDATE(친구 요청·수락)
// 필요한 Secrets: FCM_SERVICE_ACCOUNT (Firebase 서비스 계정 JSON 전체), HOOK_SECRET (웹훅 헤더 x-hook-secret 과 같은 값)
import { createClient } from 'npm:@supabase/supabase-js@2';

const SA = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') ?? '{}');
const HOOK = Deno.env.get('HOOK_SECRET') ?? '';
// 길이·내용 비교에 걸리는 시간이 같게 (추측 공격 방지)
function safeEq(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const RAID_NAMES: Record<string, string> = { raid30: '거대 해골', raid60: '폭군 티라노', raid90: '외눈 거인 키클롭스', raid120: '고대 황룡' };

// 구글 OAuth 토큰 (서비스 계정 JWT → access token), 50분 캐시
let cached: { token: string; exp: number } | null = null;
const b64url = (b: ArrayBuffer | string) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function accessToken() {
  if (cached && cached.exp > Date.now()) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: SA.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const pem = SA.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${head}.${claim}.${b64url(sig)}` });
  const j = await r.json();
  if (!j.access_token) throw new Error(`google token: ${JSON.stringify(j)}`);
  cached = { token: j.access_token, exp: Date.now() + 50 * 60000 };
  return j.access_token;
}

async function sendTo(userIds: string[], title: string, body: string, data: Record<string, string>) {
  if (!userIds.length) return 0;
  const { data: rows } = await sb.from('push_tokens').select('token').in('user_id', userIds);
  if (!rows?.length) return 0;
  const at = await accessToken();
  let sent = 0;
  for (const { token } of rows) {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${SA.project_id}/messages:send`, {
      method: 'POST', headers: { authorization: `Bearer ${at}`, 'content-type': 'application/json' },
      body: JSON.stringify({ message: { token, notification: { title, body }, data, android: { priority: 'high', notification: { channel_id: 'fq_push' } } } }),
    });
    if (r.ok) sent++;
    else if (r.status === 404 || r.status === 400) await sb.from('push_tokens').delete().eq('token', token); // 지워진 앱·잘못된 토큰
  }
  return sent;
}
const nick = async (id: string) => (await sb.from('profiles').select('nickname').eq('user_id', id).maybeSingle()).data?.nickname || '친구';

Deno.serve(async (req) => {
  // 웹훅 비밀값이 없거나 틀리면 거절 (비밀값 미설정 상태로 열려 있지 않게)
  if (!HOOK || !safeEq(req.headers.get('x-hook-secret') ?? '', HOOK)) return new Response('forbidden', { status: 401 });
  const { table, type, record, old_record } = await req.json();
  let sent = 0;
  try {
    if (table === 'raid_members' && type === 'INSERT' && record.status === 'invited') {
      const { data: r } = await sb.from('raids').select('*').eq('id', record.raid_id).single();
      if (r) sent = await sendTo([record.user_id], '✉ 레이드 초대장', `${await nick(r.host)}님이 「${RAID_NAMES[r.boss] || '레이드 보스'}」(${r.minutes}분 · ${r.need}명) 토벌에 초대했어요`, { kind: 'raid', raid: r.id });
    }
    // 초대 링크로 참가 → 방장에게 알림 (방장 자신의 행은 제외)
    if (table === 'raid_members' && type === 'INSERT' && record.status === 'accepted') {
      const { data: r } = await sb.from('raids').select('*').eq('id', record.raid_id).single();
      if (r && r.host !== record.user_id) sent = await sendTo([r.host], '⚔ 레이드 합류', `${await nick(record.user_id)}님이 초대 링크로 「${RAID_NAMES[r.boss] || '레이드 보스'}」에 합류했어요`, { kind: 'raid', raid: r.id });
    }
    // 초대받은 사람이 수락/거절 → 방장에게 (웹훅에 raid_members UPDATE 필요. 전투 중 진행 기록 갱신 같은 다른 UPDATE는 바로 무시)
    if (table === 'raid_members' && type === 'UPDATE' && old_record?.status === 'invited' && ['accepted', 'declined'].includes(record.status)) {
      const { data: r } = await sb.from('raids').select('*').eq('id', record.raid_id).single();
      if (r && r.status === 'recruit' && r.host !== record.user_id) {
        const boss = RAID_NAMES[r.boss] || '레이드 보스';
        if (record.status === 'accepted') {
          const { data: ms } = await sb.from('raid_members').select('status').eq('raid_id', r.id);
          const n = (ms || []).filter((m) => ['accepted', 'in'].includes(m.status)).length;
          sent = n >= r.need
            ? await sendTo([r.host], '⚔ 인원이 다 모였어요!', `${await nick(record.user_id)}님까지 ${n}명 모였어요. 「${boss}」 토벌을 시작하세요!`, { kind: 'raid', raid: r.id })
            : await sendTo([r.host], '✅ 레이드 참가', `${await nick(record.user_id)}님이 「${boss}」 토벌에 참가해요 (${n}/${r.need})`, { kind: 'raid', raid: r.id });
        } else {
          sent = await sendTo([r.host], '레이드 초대 거절', `${await nick(record.user_id)}님은 이번 「${boss}」 토벌에 참가하지 못해요. 다른 용사를 초대해 보세요`, { kind: 'raid', raid: r.id });
        }
      }
    }
    if (table === 'raids' && type === 'UPDATE' && record.status === 'active' && old_record?.status !== 'active') {
      const { data: ms } = await sb.from('raid_members').select('user_id, status').eq('raid_id', record.id);
      const ids = (ms || []).filter((m) => m.status === 'accepted' && m.user_id !== record.host).map((m) => m.user_id);
      sent = await sendTo(ids, '⚔ 레이드 시작!', `${await nick(record.host)}님이 「${RAID_NAMES[record.boss] || '레이드 보스'}」 토벌을 시작했어요. 지금 입장하세요!`, { kind: 'raid', raid: record.id });
    }
    if (table === 'friendships' && type === 'INSERT' && record.status !== 'accepted') { // 링크 참가로 바로 친구가 된 경우는 위 합류 알림으로 충분
      sent = await sendTo([record.addressee], '👥 친구 요청', `${await nick(record.requester)}님이 친구 요청을 보냈어요`, { kind: 'friend' });
    }
    if (table === 'friendships' && type === 'UPDATE' && record.status === 'accepted' && old_record?.status !== 'accepted') {
      sent = await sendTo([record.requester], '👥 친구가 됐어요', `${await nick(record.addressee)}님이 친구 요청을 수락했어요`, { kind: 'friend' });
    }
  } catch (e) { return new Response(JSON.stringify({ error: String(e) }), { status: 500 }); }
  return new Response(JSON.stringify({ ok: true, sent }), { headers: { 'content-type': 'application/json' } });
});
