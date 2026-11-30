// 위치(GPS) + 무료 지도 데이터(OpenStreetMap: Nominatim / Overpass)
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { ATTEND_RADIUS_M } from './data.js';

export async function getPosition() {
  if (Capacitor.isNativePlatform()) {
    const perm = await Geolocation.checkPermissions().catch(() => null);
    if (!perm || perm.location !== 'granted') await Geolocation.requestPermissions();
    const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
    return { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy };
  }
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('이 기기에서는 위치를 쓸 수 없어요.'));
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      (e) => rej(new Error(e.code === 1 ? '위치 권한이 거부됐어요. 설정에서 허용해주세요.' : '위치를 가져오지 못했어요.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}

export function distanceM(a, b) {
  const R = 6371000, toR = (d) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// 출석 판정: 반경 + GPS 오차(최대 100m)까지 허용
export function withinPlace(pos, place) {
  const d = distanceM(pos, place);
  const allow = ATTEND_RADIUS_M + Math.min(pos.acc || 0, 100);
  return { ok: d <= allow, dist: Math.round(d), allow: Math.round(allow) };
}

// 이름으로 장소 검색 (Nominatim)
export async function searchPlaces(q, near) {
  const params = new URLSearchParams({ q, format: 'json', limit: '10', countrycodes: 'kr', 'accept-language': 'ko' });
  if (near) {
    const d = 0.15;
    params.set('viewbox', `${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`);
  }
  const r = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
  if (!r.ok) throw new Error('검색 실패');
  const js = await r.json();
  return js.map((x) => ({ name: x.name || x.display_name.split(',')[0], addr: x.display_name, lat: +x.lat, lng: +x.lon }));
}

// 주변 운동 장소 찾기 (Overpass)
export async function nearbyPlaces(center, osmTags, radius = 2500) {
  const parts = osmTags.map((t) => {
    const [k, v] = t.split('=');
    return `nwr["${k}"="${v}"](around:${radius},${center.lat},${center.lng});`;
  }).join('');
  const q = `[out:json][timeout:20];(${parts});out center 40;`;
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  if (!r.ok) throw new Error('주변 검색 실패');
  const js = await r.json();
  return js.elements
    .map((e) => ({
      name: e.tags?.name || '(이름 없음)',
      addr: [e.tags?.['addr:city'], e.tags?.['addr:street'], e.tags?.['addr:housenumber']].filter(Boolean).join(' '),
      lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon,
    }))
    .filter((p) => p.lat)
    .map((p) => ({ ...p, dist: Math.round(distanceM(center, p)) }))
    .sort((a, b) => a.dist - b.dist);
}
