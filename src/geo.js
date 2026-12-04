// 위치(GPS) + 장소 검색 (카카오 로컬 API, 없으면 OpenStreetMap)
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { ATTEND_RADIUS_M, GPS_TOLERANCE_M } from './data.js';
import { getKeys } from './config.js';
import { dbg } from './debuglog.js';

const native = () => Capacitor.isNativePlatform();

// 권한 상태: 'precise' | 'approx' | 'denied' | 'prompt' | 'unknown'
export async function locationPermission() {
  if (!native()) return 'unknown';
  try {
    const p = await Geolocation.checkPermissions();
    if (p.location === 'granted') return 'precise';
    if (p.coarseLocation === 'granted') return 'approx';
    if (p.location === 'denied') return 'denied';
    return 'prompt';
  } catch { return 'unknown'; }
}

async function ensurePermission() {
  if (!native()) return;
  let st = await locationPermission();
  if (st === 'prompt' || st === 'unknown') {
    await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] }).catch(() => {});
    st = await locationPermission();
  }
  if (st === 'denied') throw new Error('위치 권한이 거부됐어요. 폰 설정 > 앱 > 용사는 오늘도 득근 중 > 권한에서 위치를 "허용"으로 바꿔주세요.');
  if (st === 'approx') throw new Error('"대략적인 위치"만 허용돼 있어요. 폰 설정 > 앱 > 용사는 오늘도 득근 중 > 권한 > 위치에서 "정확한 위치 사용"을 켜주세요.');
}

// 가장 정확한 위치를 잡기 위해 몇 초간 여러 번 측정해서 제일 좋은 값을 씀
// onProgress(best) 로 진행 상황 전달
export async function getPosition({ maxMs = 12000, goodAcc = 20, onProgress } = {}) {
  const fake = window.__fqFakePos?.();
  if (fake) return fake;
  await ensurePermission();
  return new Promise((resolve, reject) => {
    let best = null, done = false, watchId = null;
    const finish = () => {
      if (done) return; done = true;
      clearTimeout(timer);
      if (watchId != null) {
        if (native()) Geolocation.clearWatch({ id: watchId }).catch(() => {});
        else navigator.geolocation.clearWatch(watchId);
      }
      if (best) { dbg('gps', `확정 ${best.lat.toFixed(5)},${best.lng.toFixed(5)} ±${Math.round(best.acc)}m`); resolve(best); }
      else reject(new Error('위치를 잡지 못했어요. GPS(위치 서비스)가 켜져 있는지, 실내라면 창가 쪽에서 다시 시도해주세요.'));
    };
    const onPos = (c) => {
      const p = { lat: c.latitude, lng: c.longitude, acc: c.accuracy ?? 999, t: Date.now() };
      if (!best || p.acc < best.acc) best = p;
      onProgress?.(best);
      if (best.acc <= goodAcc) finish();
    };
    const onErr = (e) => { dbg('gps', `오류 ${e?.message || e}`); };
    const timer = setTimeout(finish, maxMs);
    if (native()) {
      Geolocation.watchPosition({ enableHighAccuracy: true, timeout: maxMs, maximumAge: 0 }, (pos, err) => {
        if (err) return onErr(err);
        if (pos) onPos(pos.coords);
      }).then((id) => { watchId = id; if (done) Geolocation.clearWatch({ id }).catch(() => {}); });
    } else {
      if (!navigator.geolocation) { done = true; clearTimeout(timer); return reject(new Error('이 기기에서는 위치를 쓸 수 없어요.')); }
      watchId = navigator.geolocation.watchPosition((pos) => onPos(pos.coords), (e) => {
        onErr(e);
        if (e.code === 1) { done = true; clearTimeout(timer); reject(new Error('위치 권한이 거부됐어요.')); }
      }, { enableHighAccuracy: true, timeout: maxMs, maximumAge: 0 });
    }
  });
}

export function distanceM(a, b) {
  const R = 6371000, toR = (d) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// 장소 안인지 판정: 반경 50m + GPS 오차(최대 20m) 보정
export function withinPlace(pos, place) {
  const d = distanceM(pos, place);
  const allow = ATTEND_RADIUS_M + Math.min(pos.acc || 0, GPS_TOLERANCE_M);
  return { ok: d <= allow, dist: Math.round(d), allow: Math.round(allow), acc: Math.round(pos.acc || 0) };
}

// ── 장소 검색 ─────────────────────────────────────────────
async function getJson(url, headers = {}) {
  if (native()) {
    const r = await CapacitorHttp.get({ url, headers });
    if (r.status >= 400) throw new Error(`HTTP ${r.status}`);
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  }
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// 카카오 장소 검색은 서버 함수(places)를 거쳐서 → REST 키가 앱 안에 없음.
// (디버그 화면에 직접 넣은 키가 있으면 그걸로 바로 부름. 서버 함수가 없으면 OpenStreetMap으로)
let proxyOk = import.meta.env.VITE_PLACES_PROXY === '1';
export function placeProvider() { return getKeys().kakaoRestKey || proxyOk ? 'kakao' : 'osm'; }
async function kakaoSearch(params) {
  const { kakaoRestKey } = getKeys();
  if (kakaoRestKey) {
    const p = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])));
    p.set('size', '15');
    return (await getJson(`https://dapi.kakao.com/v2/local/search/keyword.json?${p}`, { Authorization: `KakaoAK ${kakaoRestKey}` })).documents;
  }
  if (!proxyOk) return null;
  try {
    const { sb } = await import('./cloud.js');
    const { data, error } = await sb.functions.invoke('places', { body: params });
    if (error || !data?.documents) throw error || new Error('no data');
    return data.documents;
  } catch (e) { dbg('geo', `장소 서버 함수 실패 → OpenStreetMap: ${e?.message || e}`); return null; }
}

function kakaoMap(d, center) {
  return {
    name: d.place_name, addr: d.road_address_name || d.address_name,
    lat: +d.y, lng: +d.x, dist: d.distance ? +d.distance : (center ? Math.round(distanceM(center, { lat: +d.y, lng: +d.x })) : null),
  };
}

// 이름으로 검색
export async function searchPlaces(q, near) {
  const docs = await kakaoSearch(near ? { query: q, x: near.lng, y: near.lat, sort: 'accuracy' } : { query: q });
  if (docs) return docs.map((d) => kakaoMap(d, near));
  const params = new URLSearchParams({ q, format: 'json', limit: '10', countrycodes: 'kr', 'accept-language': 'ko' });
  if (near) { const d = 0.15; params.set('viewbox', `${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`); }
  const js = await getJson(`https://nominatim.openstreetmap.org/search?${params}`);
  return js.map((x) => ({ name: x.name || x.display_name.split(',')[0], addr: x.display_name, lat: +x.lat, lng: +x.lon }));
}

// 주변 운동 장소
export async function nearbyPlaces(center, sport, radius = 2000) {
  const docs = await kakaoSearch({ query: sport.kakaoQuery || sport.placeLabel, x: center.lng, y: center.lat, radius, sort: 'distance' });
  if (docs) return docs.map((d) => kakaoMap(d, center));
  const parts = sport.osm.map((t) => { const [k, v] = t.split('='); return `nwr["${k}"="${v}"](around:${radius},${center.lat},${center.lng});`; }).join('');
  const q = `[out:json][timeout:20];(${parts});out center 40;`;
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  if (!r.ok) throw new Error('주변 검색 실패');
  const js = await r.json();
  return js.elements
    .map((e) => ({ name: e.tags?.name || '(이름 없음)', addr: [e.tags?.['addr:city'], e.tags?.['addr:street']].filter(Boolean).join(' '), lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon }))
    .filter((p) => p.lat)
    .map((p) => ({ ...p, dist: Math.round(distanceM(center, p)) }))
    .sort((a, b) => a.dist - b.dist);
}
