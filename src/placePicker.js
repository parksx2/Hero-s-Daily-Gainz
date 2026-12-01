// 운동 장소 등록. 카카오 JS 키가 있으면 카카오 지도, 없으면 OpenStreetMap(Leaflet)
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { h, clear, toast, modal, nextZ } from './ui.js';
import { getPosition, searchPlaces, nearbyPlaces, placeProvider } from './geo.js';
import { SPORTS, ATTEND_RADIUS_M } from './data.js';
import { getKeys } from './config.js';
import { dbg } from './debuglog.js';

const SEOUL = { lat: 37.5665, lng: 126.978 };

// ── 지도 어댑터 ───────────────────────────────────────────
function leafletMap(el, center, zoom) {
  const map = L.map(el).setView([center.lat, center.lng], zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  const pin = (cls = '') => L.divIcon({ className: `px-pin ${cls}`, html: '<i></i>', iconSize: [20, 24], iconAnchor: [10, 24] });
  const layer = L.layerGroup().addTo(map);
  let sel = [];
  return {
    setView: (p, z = 16) => map.setView([p.lat, p.lng], z),
    center: () => { const c = map.getCenter(); return { lat: c.lat, lng: c.lng }; },
    clearResults: () => layer.clearLayers(),
    addResult: (p, onClick) => L.marker([p.lat, p.lng], { icon: pin() }).addTo(layer).on('click', onClick),
    fit: (ps) => map.fitBounds(L.latLngBounds(ps.map((p) => [p.lat, p.lng])).pad(0.2), { maxZoom: 16 }),
    setSelected: (p) => {
      sel.forEach((x) => x.remove());
      sel = [L.marker([p.lat, p.lng], { icon: pin('sel') }).addTo(map),
        L.circle([p.lat, p.lng], { radius: ATTEND_RADIUS_M, color: '#f7c548', weight: 2, fillOpacity: 0.1 }).addTo(map)];
    },
    setMe: (p) => L.circleMarker([p.lat, p.lng], { radius: 7, color: '#5fa8ff', fillOpacity: 0.9 }).addTo(layer),
    onClick: (fn) => map.on('click', (e) => fn({ lat: e.latlng.lat, lng: e.latlng.lng })),
    resize: () => map.invalidateSize(),
    destroy: () => map.remove(),
  };
}

let kakaoLoading = null;
function loadKakao(key) {
  if (window.kakao?.maps?.LatLng) return Promise.resolve();
  if (!kakaoLoading) {
    kakaoLoading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
      s.onload = () => window.kakao.maps.load(res);
      s.onerror = () => { kakaoLoading = null; rej(new Error('카카오 지도 로드 실패')); };
      document.head.append(s);
      setTimeout(() => { if (!window.kakao?.maps?.LatLng) { kakaoLoading = null; rej(new Error('카카오 지도 응답 없음 (키/도메인 확인)')); } }, 8000);
    });
  }
  return kakaoLoading;
}

function kakaoMapAdapter(el, center, zoom) {
  const K = window.kakao.maps;
  const level = Math.max(1, Math.min(14, 19 - zoom));
  const map = new K.Map(el, { center: new K.LatLng(center.lat, center.lng), level });
  let results = [], sel = [], me = null;
  const marker = (p, color) => new K.CustomOverlay({
    position: new K.LatLng(p.lat, p.lng), yAnchor: 1,
    content: `<div class="px-pin ${color}"><i></i></div>`,
  });
  const api = {
    setView: (p, z = 16) => { map.setCenter(new K.LatLng(p.lat, p.lng)); map.setLevel(Math.max(1, 19 - z)); },
    center: () => { const c = map.getCenter(); return { lat: c.getLat(), lng: c.getLng() }; },
    clearResults: () => { results.forEach((m) => m.setMap(null)); results = []; },
    addResult: (p, onClick) => {
      const el2 = document.createElement('div'); el2.className = 'px-pin'; el2.innerHTML = '<i></i>'; el2.onclick = onClick;
      const o = new K.CustomOverlay({ position: new K.LatLng(p.lat, p.lng), yAnchor: 1, content: el2, clickable: true });
      o.setMap(map); results.push(o);
    },
    fit: (ps) => { const b = new K.LatLngBounds(); ps.forEach((p) => b.extend(new K.LatLng(p.lat, p.lng))); map.setBounds(b); },
    setSelected: (p) => {
      sel.forEach((x) => x.setMap(null));
      const m = marker(p, 'sel'); m.setMap(map);
      const c = new K.Circle({ center: new K.LatLng(p.lat, p.lng), radius: ATTEND_RADIUS_M, strokeWeight: 2, strokeColor: '#f7c548', fillColor: '#f7c548', fillOpacity: 0.1 });
      c.setMap(map); sel = [m, c];
    },
    setMe: (p) => { me?.setMap(null); me = new K.Circle({ center: new K.LatLng(p.lat, p.lng), radius: 6, strokeWeight: 2, strokeColor: '#ffffff', fillColor: '#5fa8ff', fillOpacity: 1 }); me.setMap(map); },
    onClick: (fn) => K.event.addListener(map, 'click', (e) => fn({ lat: e.latLng.getLat(), lng: e.latLng.getLng() })),
    resize: () => map.relayout(),
    destroy: () => {},
  };
  // 카카오 지도 안쪽 오류(예: 같은 장소를 다시 고를 때 'insertBefore')가 화면 오류로 번지지 않게 막음
  for (const k of Object.keys(api)) {
    const f = api[k];
    api[k] = (...a) => { try { return f(...a); } catch (e) { dbg('map', `${k}: ${e.message}`); return k === 'center' ? { ...center } : undefined; } };
  }
  return api;
}

async function createMap(el, center, zoom) {
  const { kakaoJsKey } = getKeys();
  if (kakaoJsKey) {
    try { await loadKakao(kakaoJsKey); return { map: kakaoMapAdapter(el, center, zoom), name: '카카오맵' }; }
    catch (e) { dbg('map', e.message); toast('카카오 지도를 못 불러와서 기본 지도로 보여줄게요'); }
  }
  return { map: leafletMap(el, center, zoom), name: 'OpenStreetMap' };
}

// 간단한 이름 입력 모달 (prompt 대체)
async function askName(def) {
  let v = def;
  const ok = await modal({
    title: '장소 이름',
    body: h('input', { class: 'input', value: def, maxlength: 30, oninput: (e) => { v = e.target.value; } }),
    actions: [{ label: '취소', value: false }, { label: '확인', value: true, kind: 'primary' }],
  });
  return ok && v.trim() ? v.trim() : null;
}

export function pickPlace(sportId, current) {
  const sport = SPORTS[sportId];
  return new Promise(async (resolve) => {
    let selected = current ? { ...current } : null;
    let closed = false;
    const list = h('div', { class: 'pp-list' });
    const selBox = h('div', { class: 'pp-sel' });
    const status = h('p', { class: 'muted small' });
    const input = h('input', { class: 'input', placeholder: `${sport.placeLabel} 이름 검색 (예: OO피트니스)` });
    const mapEl = h('div', { class: 'pp-map' });
    const locBtn = h('button', { class: 'btn sm', onclick: () => locate() }, '📍 내 위치');
    let locating = null; // 위치를 잡는 중이면 다시 눌러도 새로 시작하지 않음
    const root = h('div', { class: 'pp-wrap' },
      h('div', { class: 'pp-panel px-box' },
        h('div', { class: 'modal-title' }, `${sport.placeLabel} 등록`),
        h('div', { class: 'row' }, input, h('button', { class: 'btn sm', onclick: doSearch }, '검색')),
        mapEl,
        h('div', { class: 'row wrap' },
          locBtn,
          h('button', { class: 'btn sm', onclick: doNearby }, `주변 ${sport.placeLabel}`),
        ),
        status,
        list, selBox,
        h('div', { class: 'modal-actions' },
          h('button', { class: 'btn', onclick: () => done(null) }, '취소'),
          h('button', { class: 'btn primary', onclick: () => selected ? done(selected) : toast('장소를 먼저 선택해주세요') }, '이 장소로 등록'),
        ),
      ),
    );
    root.style.zIndex = nextZ();
    document.body.append(root);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });

    const { map, name: mapName } = await createMap(mapEl, current || SEOUL, current ? 16 : 13);
    status.textContent = `지도: ${mapName} · 검색: ${placeProvider() === 'kakao' ? '카카오' : 'OpenStreetMap'} · 지도를 눌러 직접 찍을 수도 있어요.`;
    setTimeout(() => map.resize(), 60);

    function renderSel() {
      clear(selBox);
      if (!selected) return;
      selBox.append(h('div', { class: 'pp-chosen' }, '선택됨: ', h('b', {}, selected.name), h('span', { class: 'muted small' }, ` (반경 ${ATTEND_RADIUS_M}m 안에서 출석)`)));
      map.setSelected(selected);
    }
    function choose(p) { selected = { name: p.name, lat: p.lat, lng: p.lng }; map.setView(p, 17); renderSel(); }
    function showResults(items) {
      clear(list); map.clearResults();
      if (!items.length) { list.append(h('p', { class: 'muted small' }, '결과가 없어요. 지도를 눌러 직접 찍어보세요.')); return; }
      for (const p of items.slice(0, 15)) {
        map.addResult(p, () => choose(p));
        list.append(h('button', { class: 'pp-item', onclick: () => choose(p) },
          h('b', {}, p.name), p.dist != null ? h('span', { class: 'muted' }, ` · ${p.dist}m`) : null,
          p.addr ? h('div', { class: 'muted small' }, p.addr) : null));
      }
      map.fit(items.slice(0, 15));
    }
    function locate() {
      if (locating) { toast('위치를 잡는 중이에요. 잠시만 기다려 주세요'); return locating; }
      locBtn.disabled = true; locBtn.textContent = '📍 찾는 중…';
      status.textContent = '위치 잡는 중… (GPS가 잡힐 때까지 몇 초 걸릴 수 있어요)';
      locating = (async () => {
        try {
          const p = await getPosition({ onProgress: (b) => { if (!closed) status.textContent = `위치 잡는 중… 정확도 ±${Math.round(b.acc)}m`; } });
          if (closed) return p; // 위치를 잡는 동안 창을 닫았으면(이미 등록함) 지도는 건드리지 않음
          status.textContent = `내 위치 정확도 ±${Math.round(p.acc)}m`;
          map.setView(p, 17); map.setMe(p);
          return p;
        } catch (e) {
          dbg('gps', `내 위치 실패: ${e.message}`);
          if (closed) return;
          // 우리가 만든 안내 문구(한글)만 그대로 보여주고, 그 밖의 기술 오류는 쉬운 말로
          const msg = /[가-힣]/.test(e.message || '') ? e.message : '위치를 잡지 못했어요. 잠시 후 다시 눌러주세요.';
          toast(msg); status.textContent = msg;
        } finally {
          locating = null;
          if (!closed) { locBtn.disabled = false; locBtn.textContent = '📍 내 위치'; }
        }
      })();
      return locating;
    }
    async function doSearch() {
      const q = input.value.trim();
      if (!q) return;
      clear(list).append(h('p', { class: 'muted small' }, '검색 중…'));
      try { const r = await searchPlaces(q, map.center()); if (!closed) showResults(r); }
      catch (e) { dbg('search', e.message); clear(list).append(h('p', { class: 'muted small' }, '검색에 실패했어요. 잠시 후 다시 시도해주세요.')); }
    }
    async function doNearby() {
      clear(list).append(h('p', { class: 'muted small' }, '주변을 찾는 중…'));
      try { const r = await nearbyPlaces(map.center(), sport); if (!closed) showResults(r); }
      catch (e) { dbg('search', e.message); clear(list).append(h('p', { class: 'muted small' }, '주변 검색에 실패했어요. 이름으로 검색해보세요.')); }
    }
    map.onClick(async (p) => {
      const name = await askName(selected?.name || `내 ${sport.placeLabel}`);
      if (name) choose({ name, ...p });
    });
    if (selected) renderSel();

    function done(v) { closed = true; map.destroy(); root.remove(); resolve(v); }
  });
}
