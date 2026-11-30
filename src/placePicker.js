// 운동 장소 등록 (무료 지도: Leaflet + OpenStreetMap)
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { h, clear, toast } from './ui.js';
import { getPosition, searchPlaces, nearbyPlaces } from './geo.js';
import { SPORTS } from './data.js';

const SEOUL = { lat: 37.5665, lng: 126.978 };
const pin = (cls = '') => L.divIcon({ className: `px-pin ${cls}`, html: '<i></i>', iconSize: [20, 24], iconAnchor: [10, 24] });

export function pickPlace(sportId, current) {
  const sport = SPORTS[sportId];
  return new Promise((resolve) => {
    let selected = current ? { ...current } : null;
    let center = current || SEOUL;

    const list = h('div', { class: 'pp-list' });
    const selBox = h('div', { class: 'pp-sel' });
    const input = h('input', { class: 'input', placeholder: `${sport.placeLabel} 이름 검색 (예: OO피트니스)` });
    const mapEl = h('div', { class: 'pp-map' });

    const root = h('div', { class: 'pp-wrap' },
      h('div', { class: 'pp-panel px-box' },
        h('div', { class: 'modal-title' }, `${sport.placeLabel} 등록`),
        h('div', { class: 'row' }, input, h('button', { class: 'btn sm', onclick: doSearch }, '검색')),
        mapEl,
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn sm', onclick: locate }, '📍 내 위치'),
          h('button', { class: 'btn sm', onclick: doNearby }, `주변 ${sport.placeLabel} 찾기`),
        ),
        h('p', { class: 'muted small' }, '지도를 눌러 위치를 직접 찍을 수도 있어요.'),
        list,
        selBox,
        h('div', { class: 'modal-actions' },
          h('button', { class: 'btn', onclick: () => done(null) }, '취소'),
          h('button', { class: 'btn primary', onclick: () => selected ? done(selected) : toast('장소를 먼저 선택해주세요') }, '이 장소로 등록'),
        ),
      ),
    );
    document.body.append(root);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });

    const map = L.map(mapEl, { zoomControl: true, attributionControl: true }).setView([center.lat, center.lng], current ? 16 : 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    let selMarker = null;
    let meMarker = null;

    function renderSel() {
      clear(selBox);
      if (!selected) return;
      selBox.append(h('div', { class: 'pp-chosen' }, '선택됨: ', h('b', {}, selected.name)));
      if (selMarker) selMarker.remove();
      selMarker = L.marker([selected.lat, selected.lng], { icon: pin('sel') }).addTo(map);
      L.circle([selected.lat, selected.lng], { radius: 150, color: '#f7c548', weight: 2, fillOpacity: 0.08 }).addTo(layer);
    }
    function choose(p) {
      selected = { name: p.name, lat: p.lat, lng: p.lng };
      map.setView([p.lat, p.lng], 16);
      renderSel();
    }
    function showResults(items) {
      clear(list); layer.clearLayers();
      if (!items.length) { list.append(h('p', { class: 'muted small' }, '결과가 없어요. 지도를 눌러 직접 찍어보세요.')); return; }
      for (const p of items.slice(0, 15)) {
        L.marker([p.lat, p.lng], { icon: pin() }).addTo(layer).on('click', () => choose(p));
        list.append(h('button', { class: 'pp-item', onclick: () => choose(p) },
          h('b', {}, p.name), p.dist != null ? h('span', { class: 'muted' }, ` · ${p.dist}m`) : null,
          p.addr ? h('div', { class: 'muted small' }, p.addr) : null));
      }
      const b = L.latLngBounds(items.slice(0, 15).map((p) => [p.lat, p.lng]));
      map.fitBounds(b.pad(0.2), { maxZoom: 16 });
    }
    async function locate() {
      try {
        const p = await getPosition();
        center = p;
        map.setView([p.lat, p.lng], 16);
        if (meMarker) meMarker.remove();
        meMarker = L.circleMarker([p.lat, p.lng], { radius: 7, color: '#5fa8ff', fillOpacity: 0.9 }).addTo(map);
      } catch (e) { toast(e.message); }
    }
    async function doSearch() {
      const q = input.value.trim();
      if (!q) return;
      clear(list).append(h('p', { class: 'muted small' }, '검색 중…'));
      try { showResults(await searchPlaces(q, map.getCenter() && { lat: map.getCenter().lat, lng: map.getCenter().lng })); }
      catch { clear(list).append(h('p', { class: 'muted small' }, '검색에 실패했어요. 잠시 후 다시 시도해주세요.')); }
    }
    async function doNearby() {
      const c = map.getCenter();
      clear(list).append(h('p', { class: 'muted small' }, '주변을 찾는 중…'));
      try { showResults(await nearbyPlaces({ lat: c.lat, lng: c.lng }, sport.osm)); }
      catch { clear(list).append(h('p', { class: 'muted small' }, '주변 검색에 실패했어요. 이름으로 검색해보세요.')); }
    }
    map.on('click', (e) => {
      const name = prompt(`이 위치의 ${sport.placeLabel} 이름을 적어주세요`, selected?.name || `내 ${sport.placeLabel}`);
      if (!name) return;
      choose({ name, lat: e.latlng.lat, lng: e.latlng.lng });
    });
    setTimeout(() => map.invalidateSize(), 50);
    if (selected) renderSel();

    function done(v) { map.remove(); root.remove(); resolve(v); }
  });
}
