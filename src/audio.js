// 소리예요.
// 1) 배경음악: 녹음 파일 없이 Web Audio로 직접 합성하는 레트로 트로트풍 반주곡 (쿵짝 리듬 + 베이스 + 전자 오르간).
// 2) 효과음: San이 녹음한 파일을 sfx/manifest.json에 적으면 그 파일을 쓰고, 없으면 임시 합성음을 써요.

let ctx = null, master, bgmGain, sfxGain, noiseBuf;
const files = {};
let muted = false;
try { muted = localStorage.getItem('gw-muted') === '1'; } catch { /* 저장소를 못 써도 괜찮아요 */ }

export function audioReady() { return !!ctx; }
export async function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') await ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : .8; master.connect(ctx.destination);
  bgmGain = ctx.createGain(); bgmGain.gain.value = .42; bgmGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.gain.value = .9; sfxGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  loadManifest();
}
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('gw-muted', m ? '1' : '0'); } catch { /* 무시 */ }
  if (master) master.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .05);
}
export const isMuted = () => muted;

async function loadManifest() {
  try {
    const r = await fetch(new URL('../sfx/manifest.json', import.meta.url));
    if (!r.ok) return;
    const m = await r.json();
    for (const [name, file] of Object.entries(m)) {
      if (name.startsWith('_') || typeof file !== 'string') continue;
      fetch(new URL('../sfx/' + file, import.meta.url)).then(x => x.ok ? x.arrayBuffer() : null)
        .then(b => b && ctx.decodeAudioData(b)).then(buf => { if (buf) files[name] = buf; }).catch(() => {});
    }
  } catch { /* 녹음 파일이 없으면 합성음만 써요 */ }
}

// ── 합성 도구 ──
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function env(g, t, a, peak, dec, sus = 0) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(sus, .0001), t + a + dec);
}
function tone(dest, t, { freq, type = 'sine', dur = .2, vol = .3, attack = .005, slide = 0, slideTime = .1 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + slideTime);
  env(g, t, attack, vol, dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + attack + dur + .05);
}
function noise(dest, t, { dur = .15, vol = .3, type = 'bandpass', freq = 1500, q = 1, attack = .003, sweep = 0 }) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
  env(g, t, attack, vol, dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + attack + dur + .05);
}

// ── 효과음 ──
const SYNTH = {
  click: t => tone(sfxGain, t, { freq: 900, type: 'square', dur: .04, vol: .08 }),
  place: t => { noise(sfxGain, t, { dur: .08, vol: .25, freq: 400, q: .8 }); tone(sfxGain, t, { freq: 160, dur: .1, vol: .2, slide: .6 }); },
  rotate: t => tone(sfxGain, t, { freq: 620, type: 'triangle', dur: .06, vol: .12, slide: 1.3, slideTime: .05 }),
  remove: t => tone(sfxGain, t, { freq: 500, type: 'triangle', dur: .12, vol: .14, slide: .5 }),
  start: t => { [0, .08, .16].forEach((d, i) => tone(sfxGain, t + d, { freq: mtof(72 + i * 4), type: 'square', dur: .08, vol: .08 })); },
  rewind: t => tone(sfxGain, t, { freq: 900, type: 'sawtooth', dur: .25, vol: .07, slide: .3, slideTime: .25 }),
  chain: (t, n = 1) => tone(sfxGain, t, { freq: mtof(72 + Math.min(n, 10) * 2), type: 'square', dur: .09, vol: .07 }),
  fan: t => { tone(sfxGain, t, { freq: 90, type: 'sawtooth', dur: .6, vol: .05, slide: 1.8, slideTime: .5 }); noise(sfxGain, t, { dur: 1.2, vol: .12, type: 'lowpass', freq: 700, attack: .3 }); },
  release: t => noise(sfxGain, t, { dur: .35, vol: .3, freq: 1800, q: .6, sweep: .4 }),
  cover: t => noise(sfxGain, t, { dur: .2, vol: .25, type: 'lowpass', freq: 900 }),
  hop: t => tone(sfxGain, t, { freq: 300, type: 'sine', dur: .12, vol: .25, slide: 2.4, slideTime: .1 }),
  land: t => noise(sfxGain, t, { dur: .06, vol: .3, freq: 600, q: 1.5 }),
  thud: t => { tone(sfxGain, t, { freq: 120, dur: .18, vol: .35, slide: .6 }); noise(sfxGain, t, { dur: .1, vol: .2, freq: 300 }); },
  rattle: t => { for (let i = 0; i < 4; i++) tone(sfxGain, t + i * .07, { freq: 700 + i * 90, type: 'square', dur: .04, vol: .06 }); },
  break: t => { noise(sfxGain, t, { dur: .5, vol: .5, freq: 2500, q: .5, sweep: .3 }); tone(sfxGain, t, { freq: 200, dur: .3, vol: .3, slide: .4 }); },
  broadcast: t => { [76, 72, 67, 72].forEach((m, i) => tone(sfxGain, t + i * .22, { freq: mtof(m), type: 'triangle', dur: .3, vol: .16 })); },
  wave: t => { tone(sfxGain, t, { freq: 340, type: 'sawtooth', dur: .5, vol: .06, slide: 1.02 }); noise(sfxGain, t, { dur: .5, vol: .08, freq: 1200, q: 3 }); },
  steam: t => noise(sfxGain, t, { dur: 1.6, vol: .3, type: 'highpass', freq: 2500, attack: .05 }),
  pop: t => { noise(sfxGain, t, { dur: .9, vol: .9, type: 'lowpass', freq: 3000, sweep: .1, attack: .001 }); tone(sfxGain, t, { freq: 90, dur: .5, vol: .8, slide: .4 }); },
  snore: t => { noise(sfxGain, t, { dur: .7, vol: .08, type: 'lowpass', freq: 220, attack: .3 }); },
  stir: t => tone(sfxGain, t, { freq: 220, type: 'triangle', dur: .3, vol: .12, slide: 1.3, slideTime: .3 }),
  oing: t => { tone(sfxGain, t, { freq: 330, type: 'square', dur: .12, vol: .1, slide: 1.6, slideTime: .1 }); tone(sfxGain, t + .14, { freq: 520, type: 'square', dur: .18, vol: .1, slide: 1.4, slideTime: .15 }); },
  wake: t => { tone(sfxGain, t, { freq: 400, type: 'square', dur: .25, vol: .14, slide: 3, slideTime: .2 }); noise(sfxGain, t + .35, { dur: .25, vol: .4, type: 'lowpass', freq: 400 }); },
  drum: t => { tone(sfxGain, t, { freq: 110, dur: .35, vol: .5, slide: .5 }); tone(sfxGain, t + .18, { freq: 110, dur: .35, vol: .5, slide: .5 }); },
  clear: t => { [72, 76, 79, 84].forEach((m, i) => tone(sfxGain, t + i * .12, { freq: mtof(m), type: 'square', dur: .18, vol: .09 })); },
  fail: t => { [67, 63, 60].forEach((m, i) => tone(sfxGain, t + i * .18, { freq: mtof(m), type: 'square', dur: .2, vol: .08 })); },
  rain: t => noise(sfxGain, t, { dur: 2.5, vol: .25, type: 'highpass', freq: 3000, attack: .4 }),
  star: t => tone(sfxGain, t, { freq: mtof(88), type: 'triangle', dur: .25, vol: .12 }),
  mumble: t => { [0, .07, .14].forEach((d, i) => tone(sfxGain, t + d, { freq: 180 + i * 25, type: 'triangle', dur: .07, vol: .07, slide: 1.15, slideTime: .05 })); },
  grumble: t => { [0, .06, .12, .18].forEach((d, i) => tone(sfxGain, t + d, { freq: 150 - i * 12, type: 'sawtooth', dur: .06, vol: .06, slide: .85, slideTime: .05 })); },
  heartbeat: t => { [0, .18, .7, .88].forEach(d => tone(sfxGain, t + d, { freq: 62, dur: .14, vol: .5, slide: .7 })); },
  throw: t => { noise(sfxGain, t, { dur: .22, vol: .22, freq: 900, q: .7, sweep: 2.5 }); tone(sfxGain, t, { freq: 260, type: 'triangle', dur: .14, vol: .08, slide: 1.8, slideTime: .12 }); },
  clang: t => { [1180, 1630, 2370].forEach((f, i) => tone(sfxGain, t, { freq: f, type: 'triangle', dur: .5 - i * .1, vol: .12 - i * .03 })); noise(sfxGain, t, { dur: .05, vol: .25, freq: 3000, q: 1 }); },
  shatter: t => { noise(sfxGain, t, { dur: .7, vol: .55, type: 'highpass', freq: 3500, attack: .001 }); for (let i = 0; i < 6; i++) tone(sfxGain, t + .03 + i * .045, { freq: 1900 + i * 420, type: 'triangle', dur: .18, vol: .07 }); tone(sfxGain, t, { freq: 240, dur: .15, vol: .2, slide: .5 }); },
  cutin: t => { tone(sfxGain, t, { freq: 70, dur: .4, vol: .55, slide: .5 }); noise(sfxGain, t, { dur: .25, vol: .18, type: 'lowpass', freq: 500 }); },
  swoosh: t => noise(sfxGain, t, { dur: .45, vol: .2, freq: 500, q: .7, sweep: 4, attack: .08 }),
  ding: t => { tone(sfxGain, t, { freq: mtof(84), type: 'triangle', dur: .5, vol: .12 }); tone(sfxGain, t + .09, { freq: mtof(91), type: 'triangle', dur: .6, vol: .09 }); },
  rec: t => tone(sfxGain, t, { freq: 1400, type: 'square', dur: .05, vol: .04 }),
};
export const SFX_NAMES = Object.keys(SYNTH);

export function sfx(name, arg) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + .01;
  if (files[name]) {
    const s = ctx.createBufferSource(); s.buffer = files[name]; s.connect(sfxGain); s.start(t);
    return;
  }
  SYNTH[name]?.(t, arg);
}

// ── 배경음악: 4/4 쿵짝 트로트풍 반주 ──
// 요나누키 단음계(라 시 도 미 파)로 쓴 8마디 선율이에요. 숫자는 MIDI 음, 길이는 박자예요.
const MELODY = [
  [[76, 2], [72, 1], [71, 1]],
  [[69, 3], [0, 1]],
  [[69, 1], [72, 1], [76, 1], [77, 1]],
  [[76, 3], [0, 1]],
  [[77, 1.5], [76, .5], [72, 1], [69, 1]],
  [[72, 2], [71, 1], [69, 1]],
  [[71, 1], [72, .5], [71, .5], [64, 2]],
  [[69, 3], [0, 1]],
];
const CHORDS = [[45, 52], [45, 52], [50, 57], [45, 52], [50, 57], [45, 52], [40, 47], [45, 52]]; // 베이스 [근음, 5도]
const STEPS = 16; // 마디당 16분음표 칸

let bgm = null;
export function startBgm(tempo = 90) {
  if (!ctx) return;
  if (bgm) { bgm.tempo = tempo; return; }
  bgm = { tempo, step: 0, next: ctx.currentTime + .1, timer: null };
  bgm.timer = setInterval(scheduleBgm, 25);
}
export function setTempo(tempo) { if (bgm) bgm.tempo = tempo; }
export function stopBgm() { if (bgm) { clearInterval(bgm.timer); bgm = null; } }
export function duckBgm(on) {
  if (!ctx) return;
  bgmGain.gain.setTargetAtTime(on ? .21 : .42, ctx.currentTime, .3);
}

function scheduleBgm() {
  if (!bgm || !ctx) return;
  while (bgm.next < ctx.currentTime + .15) {
    const t = bgm.next, s = bgm.step % STEPS, bar = Math.floor(bgm.step / STEPS) % MELODY.length;
    const beat = 60 / bgm.tempo, sixteenth = beat / 4;
    // 쿵(1·3박) 짝(2·4박), 8분 하이햇
    if (s === 0 || s === 8) tone(bgmGain, t, { freq: 110, dur: .16, vol: .55, slide: .45, slideTime: .08 });
    if (s === 4 || s === 12) { noise(bgmGain, t, { dur: .11, vol: .3, freq: 1800, q: .7 }); tone(bgmGain, t, { freq: 190, type: 'triangle', dur: .06, vol: .12 }); }
    if (s % 2 === 0) noise(bgmGain, t, { dur: .03, vol: s % 4 === 2 ? .09 : .05, type: 'highpass', freq: 7000 });
    // 베이스: 근음–5도 번갈아
    const [root, fifth] = CHORDS[bar];
    if (s === 0 || s === 8) tone(bgmGain, t, { freq: mtof(s === 0 ? root : fifth), type: 'triangle', dur: beat * 1.6, vol: .32, attack: .01 });
    if (s === 6 || s === 14) tone(bgmGain, t, { freq: mtof(root + 12), type: 'triangle', dur: beat * .4, vol: .14 });
    // 오르간 반주: 2·4박 뒷박 화음
    if (s === 4 || s === 12) for (const n of [root + 24, root + 27 + (bar === 6 ? 1 : 0), fifth + 24]) organ(t, n, beat * .45, .035);
    // 멜로디
    let pos = 0;
    for (const [note, len] of MELODY[bar]) {
      if (Math.abs(pos * 4 - s) < .01 && note) organ(t, note, len * beat * .95, .085, true);
      pos += len;
    }
    bgm.step++;
    bgm.next += sixteenth;
  }
}
function organ(t, midi, dur, vol, lead = false) {
  const f = mtof(midi), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = lead ? 2600 : 1600;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02);
  g.gain.setValueAtTime(vol, t + Math.max(.03, dur - .06)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  const oscs = [['square', 1, 1], ['triangle', 2, .6], ['sine', .5, .5]].map(([type, mul, v]) => {
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; og.gain.value = v;
    if (lead) { // 트로트 꺾기: 반음 아래에서 미끄러져 올라가요
      o.frequency.setValueAtTime(f * mul * .944, t); o.frequency.exponentialRampToValueAtTime(f * mul, t + .07);
    } else o.frequency.setValueAtTime(f * mul, t);
    o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + .05); return o;
  });
  if (lead && dur > .35) { // 비브라토
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .012, t + dur * .6);
    lfo.connect(lg); for (const o of oscs) lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + .05);
  }
  lp.connect(g); g.connect(bgmGain);
}
