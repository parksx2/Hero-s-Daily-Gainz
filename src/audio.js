// 소리: 배경음악(파일) + 도트 효과음(코드로 합성) + 설정
import fieldUrl from './assets/music/field.ogg?url';
import dungeonUrl from './assets/music/dungeon.ogg?url';
import desertUrl from './assets/music/desert.ogg?url';
import caveUrl from './assets/music/cave.ogg?url';
import snowUrl from './assets/music/snow.ogg?url';
import iceUrl from './assets/music/ice.ogg?url';
import swampUrl from './assets/music/swamp.ogg?url';
import lavaUrl from './assets/music/lava.ogg?url';
import voidUrl from './assets/music/void.ogg?url';
import bossUrl from './assets/music/boss.ogg?url';
// 맵마다 다른 곡 (Ninja Adventure, CC0) + 보스 사냥 중 전용 곡
export const TRACKS = { field: fieldUrl, dungeon: dungeonUrl, desert: desertUrl, cave: caveUrl, snow: snowUrl, ice: iceUrl, swamp: swampUrl, lava: lavaUrl, void: voidUrl, boss: bossUrl };

import dotAlertUrl from './assets/sfx/dot_alert.wav?url';

// 볼륨 3단계
export const VOLS = [[0.3, '작게'], [0.6, '보통'], [0.9, '크게']];
const snapVol = (v) => VOLS.reduce((a, [x]) => (Math.abs(x - v) < Math.abs(a - v) ? x : a), 0.6);

const KEY = 'fitquest.sound';
export const sound = (() => {
  let s = { bgm: true, bgmVol: 0.5, sfx: true, sfxVol: 0.7, noti: 'pixel' };
  try { s = { ...s, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
  s.bgmVol = snapVol(s.bgmVol); s.sfxVol = snapVol(s.sfxVol);
  s.noti = s.sfx ? 'pixel' : 'silent'; // 알림음은 효과음 설정을 따름 (따로 고르는 칸 없앰)
  return s;
})();
export function saveSound() { try { localStorage.setItem(KEY, JSON.stringify(sound)); } catch {} applyBgm(); }

// ── 배경음악 ──────────────────────────────────────────────
// <audio> 태그로 틀면 안드로이드가 '음악 재생'으로 보고 다른 앱(멜론·유튜브뮤직 등) 음악을 멈춤.
// Web Audio로 틀면 오디오 포커스를 가져가지 않아서 다른 앱 음악 위에 겹쳐서 나옴.
// (메모리를 아끼려고 배경음악은 22kHz 전용 오디오로, 지금 곡 하나만 풀어둠)
let curTrack = null, unlocked = false, hidden = false;
let startTrack = null, startWall = 0; // 곡이 처음 시작된 시각 (벽시계)
let bgmCtx = null, bgmGain = null, bgmSrc = null, bgmBuf = null, bgmBufTrack = null, playingTrack = null, loadToken = 0;
export function playBgm(track) {
  curTrack = track;
  applyBgm();
}
async function applyBgm() {
  const want = sound.bgm && unlocked && !hidden && curTrack && TRACKS[curTrack] ? curTrack : null;
  if (!bgmCtx) return;
  if (!want) {
    try { bgmSrc?.stop(); } catch {}
    bgmSrc = null; playingTrack = null;
    try { await bgmCtx.suspend(); } catch {}
    return;
  }
  bgmGain.gain.value = sound.bgmVol;
  try { if (bgmCtx.state !== 'running') await bgmCtx.resume(); } catch {}
  if (playingTrack === want && bgmSrc) return;
  const token = ++loadToken;
  if (bgmBufTrack !== want) {
    try {
      const data = await (await fetch(TRACKS[want])).arrayBuffer();
      const buf = await bgmCtx.decodeAudioData(data);
      if (token !== loadToken) return;
      bgmBuf = buf; bgmBufTrack = want;
    } catch { return; }
  }
  if (token !== loadToken) return;
  try { bgmSrc?.stop(); } catch {}
  bgmSrc = bgmCtx.createBufferSource();
  bgmSrc.buffer = bgmBuf; bgmSrc.loop = true;
  bgmSrc.connect(bgmGain);
  // 다른 앱에 갔다 와도 곡은 계속 흘러간 것처럼: 같은 곡이면 지난 시간만큼 뒤에서 이어 틂
  if (startTrack !== want) { startTrack = want; startWall = Date.now(); }
  const offset = ((Date.now() - startWall) / 1000) % (bgmBuf.duration || 1);
  bgmSrc.start(0, offset);
  playingTrack = want;
}
document.addEventListener('visibilitychange', () => { hidden = document.hidden; applyBgm(); if (!hidden) ctx?.resume?.().catch(() => {}); });

// 첫 터치에서 소리 잠금 해제 (브라우저 정책)
let ctx = null, master = null;
function unlock() {
  if (unlocked) return;
  unlocked = true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain(); master.connect(ctx.destination);
    try { bgmCtx = new AC({ sampleRate: 22050 }); } catch { bgmCtx = new AC(); }
    bgmGain = bgmCtx.createGain(); bgmGain.connect(bgmCtx.destination);
  } catch {}
  applyBgm();
}
['pointerdown', 'touchstart', 'keydown'].forEach((e) => window.addEventListener(e, unlock, { once: false, passive: true }));

// ── 효과음 합성 도우미 ───────────────────────────────────────
function tone({ type = 'square', f = 440, f2 = null, t = 0, dur = 0.1, vol = 0.3, slide = 'exp' }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  const t0 = ctx.currentTime + t;
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) slide === 'lin' ? o.frequency.linearRampToValueAtTime(f2, t0 + dur) : o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
let noiseBuf = null;
function noise({ t = 0, dur = 0.1, vol = 0.3, hp = 800, lp = 8000 }) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    // 8비트 느낌: 샘플을 계단식으로
    for (let i = 0, v = 0; i < d.length; i++) { if (i % 4 === 0) v = Math.random() * 2 - 1; d[i] = v; }
  }
  const src = ctx.createBufferSource(), g = ctx.createGain();
  const h = ctx.createBiquadFilter(), l = ctx.createBiquadFilter();
  h.type = 'highpass'; h.frequency.value = hp; l.type = 'lowpass'; l.frequency.value = lp;
  const t0 = ctx.currentTime + t;
  src.buffer = noiseBuf;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(h).connect(l).connect(g).connect(master);
  src.start(t0); src.stop(t0 + dur + 0.02);
}

// 직업별 공격·스킬 + 공용 효과음
const SFX = {
  // 전사: 묵직한 베기 / 회전베기
  warrior_atk: () => { noise({ dur: 0.08, vol: 0.25, hp: 600, lp: 3000 }); tone({ f: 220, f2: 90, dur: 0.1, vol: 0.18 }); },
  warrior_skill: () => { noise({ dur: 0.35, vol: 0.25, hp: 300, lp: 2500 }); [196, 262, 330, 392].forEach((f, i) => tone({ f, t: i * 0.06, dur: 0.08, vol: 0.18 })); },
  // 궁수: 시위 소리 / 삼연사
  archer_atk: () => { tone({ type: 'triangle', f: 1400, f2: 500, dur: 0.07, vol: 0.25 }); noise({ dur: 0.04, vol: 0.12, hp: 3000 }); },
  archer_skill: () => { [0, 0.09, 0.18].forEach((t) => tone({ type: 'triangle', f: 1600, f2: 600, t, dur: 0.07, vol: 0.22 })); tone({ f: 880, f2: 1320, t: 0.27, dur: 0.1, vol: 0.12 }); },
  // 마법사: 마법 구체 / 화염 폭발
  mage_atk: () => { tone({ type: 'sine', f: 500, f2: 1500, dur: 0.12, vol: 0.22 }); tone({ type: 'square', f: 1000, f2: 2000, dur: 0.06, vol: 0.05 }); },
  mage_skill: () => { tone({ type: 'sine', f: 300, f2: 1200, dur: 0.25, vol: 0.2 }); noise({ t: 0.22, dur: 0.45, vol: 0.35, hp: 60, lp: 1200 }); tone({ f: 110, f2: 40, t: 0.22, dur: 0.4, vol: 0.2 }); },
  // 도적: 짧은 찌르기 / 그림자 연격
  rogue_atk: () => { noise({ dur: 0.03, vol: 0.2, hp: 2500 }); tone({ f: 1800, f2: 900, dur: 0.04, vol: 0.12 }); },
  rogue_skill: () => { tone({ type: 'sine', f: 1200, f2: 200, dur: 0.15, vol: 0.15 }); [0.12, 0.23, 0.34, 0.45].forEach((t, i) => { noise({ t, dur: 0.03, vol: 0.2, hp: 2500 }); tone({ f: 1400 + i * 200, t, dur: 0.04, vol: 0.1 }); }); },
  // 공용
  hit: () => noise({ dur: 0.035, vol: 0.12, hp: 1500, lp: 6000 }),
  kill: () => { tone({ f: 660, f2: 220, dur: 0.12, vol: 0.14 }); noise({ dur: 0.08, vol: 0.1, hp: 400, lp: 2000 }); },
  coin: () => { tone({ f: 988, dur: 0.06, vol: 0.12 }); tone({ f: 1319, t: 0.06, dur: 0.12, vol: 0.12 }); },
  levelup: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, t: i * 0.08, dur: 0.12, vol: 0.18 })),
  mapchange: () => [392, 330, 262, 392, 523].forEach((f, i) => tone({ type: 'triangle', f, t: i * 0.1, dur: 0.12, vol: 0.2 })),
  timer_end: () => { tone({ f: 880, dur: 0.12, vol: 0.25 }); tone({ f: 880, t: 0.2, dur: 0.12, vol: 0.25 }); tone({ f: 1320, t: 0.4, dur: 0.32, vol: 0.25 }); }, // 삐삐빅
  tick: () => tone({ f: 1760, dur: 0.03, vol: 0.08 }),
  ui: () => tone({ f: 660, f2: 990, dur: 0.05, vol: 0.1 }),
  good: () => [784, 1047].forEach((f, i) => tone({ f, t: i * 0.08, dur: 0.1, vol: 0.15 })),
  bad: () => [330, 247].forEach((f, i) => tone({ f, t: i * 0.1, dur: 0.14, vol: 0.15 })),
};

// 너무 많은 소리가 겹치지 않게 제한
const lastAt = {};
export function sfx(name, { force = false } = {}) {
  if (!ctx || !master || hidden) return;
  if (!sound.sfx && !force) return;
  const now = performance.now();
  if (now - (lastAt[name] || 0) < (name === 'hit' ? 60 : 40)) return;
  lastAt[name] = now;
  master.gain.value = force && !sound.sfx ? 0.6 : sound.sfxVol;
  try { SFX[name]?.(); } catch {}
}
export const SFX_NAMES = Object.keys(SFX);

// 알림음 (도트 알림음 파일) — 이것도 Web Audio로 (다른 앱 음악을 멈추지 않게)
let dotBuf = null;
export async function previewDotAlert() {
  if (!ctx) return;
  try {
    if (ctx.state !== 'running') await ctx.resume();
    if (!dotBuf) dotBuf = await ctx.decodeAudioData(await (await fetch(dotAlertUrl)).arrayBuffer());
    const src = ctx.createBufferSource(), g = ctx.createGain();
    g.gain.value = 0.9; src.buffer = dotBuf; src.connect(g).connect(ctx.destination); src.start();
  } catch {}
}
