// 카카오 장소 검색 대리 호출: 카카오 REST 키를 앱에 넣지 않고 서버(Secrets)에만 둠.
// 로그인한 사용자(게스트 포함)만 부를 수 있음 (Supabase가 JWT 검사, Verify JWT 켬).
// 필요한 Secret: KAKAO_REST_KEY
const KEY = Deno.env.get('KAKAO_REST_KEY') ?? '';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!KEY) return json({ error: 'no key' }, 500);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const query = String(b.query ?? '').trim().slice(0, 50);
  if (!query) return json({ error: 'query' }, 400);
  const p = new URLSearchParams({ query, size: '15' });
  const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? String(n) : null; };
  const x = num(b.x, 124, 132), y = num(b.y, 33, 39.5); // 한국 범위만
  if (x && y) { p.set('x', x); p.set('y', y); }
  const radius = num(b.radius, 1, 20000); if (radius && x && y) p.set('radius', radius);
  if (b.sort === 'distance' || b.sort === 'accuracy') p.set('sort', String(b.sort));
  const r = await fetch(`https://dapi.kakao.com/v2/local/search/keyword.json?${p}`, { headers: { Authorization: `KakaoAK ${KEY}` } });
  if (!r.ok) return json({ error: `kakao ${r.status}` }, 502);
  const js = await r.json();
  // 앱에 필요한 칸만 돌려줌
  const documents = (js.documents ?? []).map((d: Record<string, string>) => ({
    place_name: d.place_name, road_address_name: d.road_address_name, address_name: d.address_name, x: d.x, y: d.y, distance: d.distance,
  }));
  return json({ documents });
});
