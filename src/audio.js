// 소리예요.
// 1) 배경음악: 녹음 파일 없이 Web Audio로 직접 합성하는 레트로 트로트풍 반주곡 (쿵짝 리듬 + 베이스 + 전자 오르간).
// 2) 효과음: San이 녹음한 파일을 sfx/manifest.json에 적으면 그 파일을 쓰고, 없으면 임시 합성음을 써요.
// 3) 충돌 소리: 재질별 실제 녹음(Kenney Impact Sounds, CC0)을 충돌 세기에 맞춰 크기·밝기·음높이를 바꿔 내요. 출처는 sfx/CREDITS.md에 있어요.

let ctx = null, master, bgmGain, sfxGain, sfxBus, verb, verbSend, ambGain, noiseBuf;
let out = null, pitchMul = 1; // 효과음 한 번을 낼 때의 출력(왼·오 위치, 잔향)과 음높이 흔들림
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
  bgmGain = ctx.createGain(); bgmGain.gain.value = .42 * vol.music; bgmGain.connect(master);
  // 효과음 버스: 압축기로 큰 소리를 다듬고, 마당 잔향(짧은 리버브)을 살짝 섞어요.
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .18;
  comp.connect(master);
  sfxGain = ctx.createGain(); sfxGain.gain.value = .9 * vol.sfx; sfxGain.connect(comp);
  verb = ctx.createConvolver(); verb.buffer = makeImpulse(1.1, 2.6);
  verbSend = ctx.createGain(); verbSend.gain.value = .22; verbSend.connect(verb); verb.connect(comp);
  sfxBus = sfxGain;
  ambGain = ctx.createGain(); ambGain.gain.value = 0; ambGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  loadManifest();
  loadImpactBank();
  if (pendingAmb) setAmbience(pendingAmb);
}
// 마당 잔향용 임펄스: 지수로 줄어드는 잡음 (왼·오 조금 다르게)
function makeImpulse(sec, decay) {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let r = 11 + c * 7; for (let i = 0; i < n; i++) { r = (r * 16807) % 2147483647; d[i] = (r / 1073741823.5 - 1) * Math.pow(1 - i / n, decay) * (i < ctx.sampleRate * .012 ? .2 : 1); } }
  return b;
}
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('gw-muted', m ? '1' : '0'); } catch { /* 무시 */ }
  if (master) master.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .05);
}
export const isMuted = () => muted;
// 설정 화면의 배경음·효과음 크기(0~1). 이 브라우저에 기억해요.
const vol = { music: 1, sfx: 1 };
try { Object.assign(vol, JSON.parse(localStorage.getItem('gw-volume') || '{}')); } catch { /* 무시 */ }
let ducked = false;
export const getVolume = () => ({ ...vol });
export function setVolume(kind, v) {
  vol[kind] = Math.max(0, Math.min(1, v));
  try { localStorage.setItem('gw-volume', JSON.stringify(vol)); } catch { /* 무시 */ }
  if (!ctx) return;
  bgmGain.gain.setTargetAtTime((ducked ? .21 : .42) * vol.music, ctx.currentTime, .05);
  sfxGain.gain.setTargetAtTime(.9 * vol.sfx, ctx.currentTime, .05);
}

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
  freq *= pitchMul;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + slideTime);
  env(g, t, attack, vol, dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + attack + dur + .05);
}
function noise(dest, t, { dur = .15, vol = .3, type = 'bandpass', freq = 1500, q = 1, attack = .003, sweep = 0 }) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  freq *= pitchMul;
  s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
  env(g, t, attack, vol, dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + attack + dur + .05);
}

// ── 효과음 ──
const SYNTH = {
  click: t => tone(out, t, { freq: 900, type: 'square', dur: .04, vol: .08 }),
  tick: t => tone(out, t, { freq: 1500, type: 'triangle', dur: .025, vol: .05 }),
  place: t => { noise(out, t, { dur: .08, vol: .25, freq: 400, q: .8 }); tone(out, t, { freq: 160, dur: .1, vol: .2, slide: .6 }); },
  rotate: t => tone(out, t, { freq: 620, type: 'triangle', dur: .06, vol: .12, slide: 1.3, slideTime: .05 }),
  remove: t => tone(out, t, { freq: 500, type: 'triangle', dur: .12, vol: .14, slide: .5 }),
  start: t => { [0, .08, .16].forEach((d, i) => tone(out, t + d, { freq: mtof(72 + i * 4), type: 'square', dur: .08, vol: .08 })); },
  rewind: t => tone(out, t, { freq: 900, type: 'sawtooth', dur: .25, vol: .07, slide: .3, slideTime: .25 }),
  chain: (t, n = 1) => tone(out, t, { freq: mtof(72 + Math.min(n, 10) * 2), type: 'square', dur: .09, vol: .07 }),
  fan: t => { tone(out, t, { freq: 90, type: 'sawtooth', dur: .6, vol: .05, slide: 1.8, slideTime: .5 }); noise(out, t, { dur: 1.2, vol: .12, type: 'lowpass', freq: 700, attack: .3 }); },
  release: t => noise(out, t, { dur: .35, vol: .3, freq: 1800, q: .6, sweep: .4 }),
  cover: t => noise(out, t, { dur: .2, vol: .25, type: 'lowpass', freq: 900 }),
  hop: t => { tone(out, t, { freq: 260, type: 'sine', dur: .16, vol: .25, slide: 2.6, slideTime: .12 }); tone(out, t + .02, { freq: 520, type: 'triangle', dur: .1, vol: .06, slide: 1.8, slideTime: .1 }); noise(out, t, { dur: .05, vol: .12, freq: 900, q: 1 }); },
  land: t => { noise(out, t, { dur: .07, vol: .3, freq: 600, q: 1.5 }); tone(out, t, { freq: 140, dur: .09, vol: .18, slide: .6 }); noise(out, t + .02, { dur: .12, vol: .08, type: 'highpass', freq: 3500 }); },
  thud: t => { tone(out, t, { freq: 120, dur: .22, vol: .38, slide: .55 }); tone(out, t, { freq: 240, type: 'triangle', dur: .12, vol: .1, slide: .7 }); noise(out, t, { dur: .12, vol: .22, freq: 320 }); noise(out, t + .03, { dur: .2, vol: .06, type: 'highpass', freq: 2500 }); },
  rattle: t => { for (let i = 0; i < 4; i++) tone(out, t + i * .07, { freq: 700 + i * 90, type: 'square', dur: .04, vol: .06 }); },
  break: t => { noise(out, t, { dur: .5, vol: .5, freq: 2500, q: .5, sweep: .3 }); tone(out, t, { freq: 200, dur: .3, vol: .3, slide: .4 }); },
  broadcast: t => { [76, 72, 67, 72].forEach((m, i) => tone(out, t + i * .22, { freq: mtof(m), type: 'triangle', dur: .3, vol: .16 })); },
  wave: t => { tone(out, t, { freq: 340, type: 'sawtooth', dur: .5, vol: .06, slide: 1.02 }); noise(out, t, { dur: .5, vol: .08, freq: 1200, q: 3 }); },
  steam: t => noise(out, t, { dur: 1.6, vol: .3, type: 'highpass', freq: 2500, attack: .05 }),
  pop: t => { tone(out, t, { freq: 45, dur: 1.1, vol: .7, slide: .6, slideTime: .8 });  noise(out, t, { dur: .9, vol: .9, type: 'lowpass', freq: 3000, sweep: .1, attack: .001 }); tone(out, t, { freq: 90, dur: .5, vol: .8, slide: .4 }); },
  snore: t => { noise(out, t, { dur: .7, vol: .08, type: 'lowpass', freq: 220, attack: .3 }); },
  stir: t => tone(out, t, { freq: 220, type: 'triangle', dur: .3, vol: .12, slide: 1.3, slideTime: .3 }),
  oing: t => { tone(out, t, { freq: 330, type: 'square', dur: .12, vol: .1, slide: 1.6, slideTime: .1 }); tone(out, t + .14, { freq: 520, type: 'square', dur: .18, vol: .1, slide: 1.4, slideTime: .15 }); },
  wake: t => { noise(out, t, { dur: .5, vol: .25, freq: 600, q: .6, sweep: 4, attack: .1 });  tone(out, t, { freq: 400, type: 'square', dur: .25, vol: .14, slide: 3, slideTime: .2 }); noise(out, t + .35, { dur: .25, vol: .4, type: 'lowpass', freq: 400 }); },
  drum: t => { tone(out, t, { freq: 110, dur: .35, vol: .5, slide: .5 }); tone(out, t + .18, { freq: 110, dur: .35, vol: .5, slide: .5 }); },
  clear: t => { [72, 76, 79, 84].forEach((m, i) => tone(out, t + i * .12, { freq: mtof(m), type: 'square', dur: .18, vol: .09 })); },
  fail: t => { [67, 63, 60].forEach((m, i) => tone(out, t + i * .18, { freq: mtof(m), type: 'square', dur: .2, vol: .08 })); },
  rain: t => noise(out, t, { dur: 2.5, vol: .25, type: 'highpass', freq: 3000, attack: .4 }),
  star: t => tone(out, t, { freq: mtof(88), type: 'triangle', dur: .25, vol: .12 }),
  mumble: t => { [0, .07, .14].forEach((d, i) => tone(out, t + d, { freq: 180 + i * 25, type: 'triangle', dur: .07, vol: .07, slide: 1.15, slideTime: .05 })); },
  grumble: t => { [0, .06, .12, .18].forEach((d, i) => tone(out, t + d, { freq: 150 - i * 12, type: 'sawtooth', dur: .06, vol: .06, slide: .85, slideTime: .05 })); },
  rice: t => { for (let i = 0; i < 14; i++) noise(out, t + i * .045, { dur: .05, vol: .08 + (i % 3) * .02, type: 'highpass', freq: 3200 + (i % 4) * 400 }); noise(out, t, { dur: .7, vol: .1, freq: 1800, q: .6, attack: .05 }); },
  phew: t => { noise(out, t, { dur: .7, vol: .22, freq: 900, q: .8, sweep: .35, attack: .08 }); tone(out, t + .05, { freq: 520, type: 'triangle', dur: .5, vol: .08, slide: .5, slideTime: .45 }); },
  heartbeat: t => { [0, .18, .7, .88].forEach(d => tone(out, t + d, { freq: 62, dur: .14, vol: .5, slide: .7 })); },
  throw: t => { noise(out, t, { dur: .22, vol: .22, freq: 900, q: .7, sweep: 2.5 }); tone(out, t, { freq: 260, type: 'triangle', dur: .14, vol: .08, slide: 1.8, slideTime: .12 }); },
  clang: t => { [1180, 1630, 2370].forEach((f, i) => tone(out, t, { freq: f, type: 'triangle', dur: .5 - i * .1, vol: .12 - i * .03 })); noise(out, t, { dur: .05, vol: .25, freq: 3000, q: 1 }); },
  shatter: t => { noise(out, t, { dur: .7, vol: .55, type: 'highpass', freq: 3500, attack: .001 }); for (let i = 0; i < 6; i++) tone(out, t + .03 + i * .045, { freq: 1900 + i * 420, type: 'triangle', dur: .18, vol: .07 }); tone(out, t, { freq: 240, dur: .15, vol: .2, slide: .5 }); },
  cutin: t => { tone(out, t, { freq: 70, dur: .4, vol: .55, slide: .5 }); noise(out, t, { dur: .25, vol: .18, type: 'lowpass', freq: 500 }); },
  swoosh: t => noise(out, t, { dur: .45, vol: .2, freq: 500, q: .7, sweep: 4, attack: .08 }),
  ding: t => { tone(out, t, { freq: mtof(84), type: 'triangle', dur: .5, vol: .12 }); tone(out, t + .09, { freq: mtof(91), type: 'triangle', dur: .6, vol: .09 }); },
  rec: t => tone(out, t, { freq: 1400, type: 'square', dur: .05, vol: .04 }),
  // 2장
  whistle: t => { // 주전자 "삐이익": 두 음이 맞물려 떨리며 3초 동안 울려요
    for (const [f, v] of [[2650, .09], [3180, .05]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * .7 * pitchMul, t); o.frequency.exponentialRampToValueAtTime(f * pitchMul, t + .5);
      lfo.frequency.value = 7; lg.gain.value = f * .012; lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .4); g.gain.setValueAtTime(v, t + 2.6); g.gain.exponentialRampToValueAtTime(.0001, t + 3);
      o.connect(g); g.connect(out); o.start(t); lfo.start(t); o.stop(t + 3.05); lfo.stop(t + 3.05);
    }
    noise(out, t, { dur: 3, vol: .06, type: 'highpass', freq: 5000, attack: .3 });
  },
  sizzle: t => { noise(out, t, { dur: 1.4, vol: .35, type: 'highpass', freq: 3200, attack: .01, sweep: .6 }); noise(out, t + .05, { dur: .5, vol: .2, type: 'bandpass', freq: 900, q: .8 }); },
  pump: t => { for (let i = 0; i < 3; i++) { tone(out, t + i * .45, { freq: 340, type: 'sawtooth', dur: .18, vol: .05, slide: 1.5, slideTime: .16 }); noise(out, t + i * .45 + .2, { dur: .12, vol: .14, freq: 500, q: 2 }); } },
  bell: t => { for (let i = 0; i < 6; i++) { tone(out, t + i * .07, { freq: 2350, type: 'triangle', dur: .09, vol: .09 }); tone(out, t + i * .07, { freq: 3120, type: 'sine', dur: .07, vol: .05 }); } }, // 따르릉
  trot: t => { [64, 67, 69, 67, 64, 62, 64].forEach((m, i) => { tone(out, t + i * .2, { freq: mtof(m), type: 'triangle', dur: .22, vol: .1 }); tone(out, t + i * .2, { freq: mtof(m - 12), type: 'sine', dur: .2, vol: .06 }); }); }, // 뽕짝 한 소절
  engine: t => { tone(out, t, { freq: 52, type: 'sawtooth', dur: .5, vol: .12, slide: 1.6, slideTime: .3 }); for (let i = 0; i < 8; i++) noise(out, t + .25 + i * .09, { dur: .06, vol: .16, freq: 180, q: 1.5 }); }, // 경운기 시동 "부르릉 탈탈"
  putt: t => { for (let i = 0; i < 3; i++) noise(out, t + i * .11, { dur: .06, vol: .1, freq: 160, q: 1.5 }); }, // 탈탈탈
  mill: t => { for (let i = 0; i < 6; i++) { tone(out, t + i * .5, { freq: i % 2 ? 70 : 58, type: 'sine', dur: .3, vol: .3, slide: .6, slideTime: .25 }); noise(out, t + i * .5, { dur: .14, vol: .22, freq: 240, q: 1 }); } }, // 쿵더쿵
  tvstatic: t => noise(out, t, { dur: 1.2, vol: .28, type: 'highpass', freq: 2200, attack: .02 }),
  handbell: t => { for (let i = 0; i < 4; i++) tone(out, t + i * .16, { freq: i % 2 ? 1560 : 1320, type: 'triangle', dur: .14, vol: .07 }); }, // 두부 장수 종
  buzz: t => tone(out, t, { freq: 190, type: 'sawtooth', dur: 1.6, vol: .025, slide: 1.15, slideTime: 1.6 }),
  rooster: t => { [0, .18, .36].forEach((d, i) => tone(out, t + d, { freq: [520, 700, 600][i], type: 'sawtooth', dur: [.16, .16, .5][i], vol: .05, slide: [1.2, 1.1, .7][i] })); },
  hum: (t, n = 0) => { const f = [98, 123.5, 146.8, 110][n % 4]; tone(out, t, { freq: f, type: 'sine', dur: 1.8, vol: .22, attack: .12 }); tone(out, t, { freq: f * 2.01, type: 'sine', dur: 1.3, vol: .05, attack: .2 }); noise(out, t, { dur: .06, vol: .1, freq: 500, q: 2 }); }, // 빈 장독 "우웅~"
  harmony: t => { [98, 123.5, 146.8, 196].forEach((f, i) => tone(out, t + i * .05, { freq: f, type: 'sine', dur: 2.6, vol: .13, attack: .3 })); [0, .3, .6].forEach((d, i) => tone(out, t + .2 + d, { freq: mtof(79 + i * 4), type: 'triangle', dur: .5, vol: .05 })); },
  bark: t => { [0, .2, .4].forEach(d => { noise(out, t + d, { dur: .09, vol: .35, freq: 700, q: 1.2, sweep: .6 }); tone(out, t + d, { freq: 380, type: 'sawtooth', dur: .09, vol: .12, slide: .55, slideTime: .08 }); }); }, // 멍멍멍
  woof: t => { noise(out, t, { dur: .08, vol: .22, freq: 800, q: 1.2, sweep: .6 }); tone(out, t, { freq: 420, type: 'sawtooth', dur: .08, vol: .08, slide: .6, slideTime: .07 }); }, // 컹! (물어서 던질 때)
  mosquito: t => { tone(out, t, { freq: 620, type: 'sawtooth', dur: 1.1, vol: .018, attack: .2, slide: 1.06, slideTime: 1 }); tone(out, t, { freq: 633, type: 'square', dur: 1.1, vol: .008, attack: .2 }); }, // 앵~
  splash: t => { noise(out, t, { dur: 1.8, vol: .22, type: 'bandpass', freq: 1400, q: .5, attack: .08 }); for (let i = 0; i < 5; i++) tone(out, t + .1 + i * .17, { freq: 700 + i * 130, type: 'sine', dur: .05, vol: .04, slide: 1.6, slideTime: .04 }); },
};
export const SFX_NAMES = Object.keys(SYNTH);

// 같은 소리도 매번 음높이·크기가 조금씩 달라요(±5%). 위치를 주면 화면 왼쪽·오른쪽으로 들려요.
const NO_JITTER = new Set(['hum', 'harmony', 'chain', 'start', 'clear', 'fail', 'star', 'ding', 'rec']);
let jit = 12345;
const rnd = () => (jit = (jit * 16807) % 2147483647) / 2147483647;
// 소리 한 번의 출구: 크기, 화면 왼·오 위치, 잔향 보내기를 묶어요.
function makeVoice(pos, gain) {
  const voice = ctx.createGain(); voice.gain.value = gain;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) { pan.pan.value = pos && typeof pos === 'object' && 'x' in pos ? Math.max(-.8, Math.min(.8, pos.x / 4.5)) : 0; voice.connect(pan); pan.connect(sfxBus); pan.connect(verbSend); }
  else { voice.connect(sfxBus); voice.connect(verbSend); }
  setTimeout(() => { voice.disconnect(); pan?.disconnect(); }, 4000);
  return voice;
}
// gain을 주면 그만큼 크기를 곱해요(충돌 세기 → 0.15~1.2).
export function sfx(name, arg, gain = 1) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + .01;
  const voice = makeVoice(arg, (NO_JITTER.has(name) ? 1 : .9 + rnd() * .2) * gain);
  if (files[name]) {
    const s = ctx.createBufferSource(); s.buffer = files[name]; s.playbackRate.value = NO_JITTER.has(name) ? 1 : .96 + rnd() * .08; s.connect(voice); s.start(t);
    return;
  }
  out = voice; pitchMul = NO_JITTER.has(name) ? 1 : .95 + rnd() * .1;
  SYNTH[name]?.(t, typeof arg === 'number' ? arg : undefined);
  out = null; pitchMul = 1;
}

// ── 재질별 충돌 소리 ──
// 재질마다 약·중·강 세 단계 녹음을 두고, 충돌 속도(m/s)로 단계와 크기를 골라요. 녹음마다 변형 3개 중 하나를 써요.
const MAT_SOUND = {
  dirt:    ['footstep_grass', 'impactSoft_medium', 'impactSoft_heavy'],
  stone:   ['footstep_concrete', 'impactMining', 'impactMining'],
  wood:    ['impactWood_light', 'impactWood_medium', 'impactWood_heavy'],
  rubber:  ['impactSoft_medium', 'impactPunch_medium', 'impactPunch_heavy'],
  basin:   ['impactGeneric_light', 'impactPunch_medium', 'impactPunch_heavy'],
  tin:     ['impactTin_medium', 'impactTin_medium', 'impactMetal_light'],
  brass:   ['impactBell_heavy', 'impactBell_heavy', 'impactBell_heavy'],
  clay:    ['impactPlate_light', 'impactPlate_medium', 'impactPlate_heavy'],
  metal:   ['impactMetal_light', 'impactMetal_medium', 'impactMetal_heavy'],
  plastic: ['impactGeneric_light', 'impactPlank_medium', 'impactPlank_medium'],
  cloth:   ['footstep_carpet', 'footstep_carpet', 'impactSoft_medium'],
  glass:   ['impactGlass_medium', 'impactGlass_heavy', 'impactGlass_heavy'],
};
// 재질마다 기본 음높이: 작은 놋주발은 종보다 높게, 큰 다라이는 낮게 울려요.
const MAT_RATE = { brass: 1.45, tin: 1.1, basin: .82, cloth: 1.1, clay: 1.05 };
const GROUND = new Set(['dirt', 'stone']);
const bank = {};
function loadImpactBank() {
  const names = new Set(Object.values(MAT_SOUND).flat());
  for (const n of names) for (let i = 0; i < 3; i++) {
    const key = `${n}_00${i}`;
    fetch(new URL(`../sfx/kenney/${key}.mp3`, import.meta.url)).then(x => x.ok ? x.arrayBuffer() : null)
      .then(b => b && ctx.decodeAudioData(b)).then(buf => { if (buf) (bank[n] ||= []).push(buf); }).catch(() => {});
  }
}
let recent = [];
// 세기(m/s) → 0~1. 0.6 m/s에서 거의 안 들리고 5 m/s쯤에서 가장 커요.
export const hitLevel = speed => Math.max(0, Math.min(1, (speed - .45) / 4.5)) ** .8;
function playMat(mat, speed, pos, gainMul) {
  const tiers = MAT_SOUND[mat];
  if (!tiers) return false;
  const tier = speed < 1.6 ? 0 : speed < 3.6 ? 1 : 2;
  const bufs = bank[tiers[tier]];
  if (!bufs || !bufs.length) return false;
  const lv = hitLevel(speed);
  const t = ctx.currentTime + .005;
  const voice = makeVoice(pos, (.12 + lv * 1.0) * gainMul);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = 900 + lv * 9000; lp.Q.value = .5; // 살짝 닿으면 둔하고, 세게 맞으면 밝아요
  const src = ctx.createBufferSource(); src.buffer = bufs[(rnd() * bufs.length) | 0];
  src.playbackRate.value = (MAT_RATE[mat] || 1) * (1.06 - lv * .12) * (.96 + rnd() * .08);
  src.connect(lp); lp.connect(voice); src.start(t);
  return true;
}
// 두 재질이 부딪힌 소리. 땅·돌은 받쳐 주는 소리로 작게 섞고, 물건 쪽 소리를 크게 내요.
export function impact(a, b, speed, pos, gain = 1) {
  if (!ctx || muted || !speed) return;
  const now = ctx.currentTime;
  recent = recent.filter(x => now - x < .1);
  if (recent.length >= 8) return; // 한꺼번에 너무 많이 부딪히면 줄여요
  recent.push(now);
  const ga = GROUND.has(a), gb = GROUND.has(b);
  if (ga && gb) return;
  const main = ga ? b : a, under = ga ? a : gb ? b : null, other = !ga && !gb ? b : null;
  playMat(main, speed, pos, gain);
  if (under) playMat(under, speed, pos, gain * .45);
  if (other && other !== main) playMat(other, speed, pos, gain * .6);
}
// ── 마당 바탕 소리: 낮에는 매미와 가끔 새소리, 해 질 녘에는 귀뚜라미 ──
let amb = null, pendingAmb = null;
export function setAmbience(kind) {
  pendingAmb = kind;
  if (!ctx) return;
  if (amb) { clearInterval(amb.timer); amb.nodes.forEach(n => { try { n.stop(); } catch { /* 이미 멈춤 */ } }); amb = null; }
  if (!kind) { ambGain.gain.setTargetAtTime(0, ctx.currentTime, .3); return; }
  ambGain.gain.setTargetAtTime(.5, ctx.currentTime, 1.5);
  const nodes = [];
  if (kind === 'day') { // 매미: 좁은 대역 잡음을 빠르게 떨리게 하고, 천천히 커졌다 작아져요
    for (const [f, rate, pan] of [[4300, 13, -.5], [5200, 17, .45]]) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6;
      const am = ctx.createGain(); am.gain.value = 0;
      const lfo = ctx.createOscillator(); lfo.frequency.value = rate; const lg = ctx.createGain(); lg.gain.value = .5; lfo.connect(lg); lg.connect(am.gain);
      const swell = ctx.createOscillator(); swell.frequency.value = .07 + pan * .02; const sg = ctx.createGain(); sg.gain.value = .35; swell.connect(sg);
      const level = ctx.createGain(); level.gain.value = .045; sg.connect(level.gain);
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = pan;
      src.connect(bp); bp.connect(am); am.connect(level); level.connect(p); p.connect(ambGain);
      src.start(); lfo.start(); swell.start(); nodes.push(src, lfo, swell);
    }
  }
  const timer = setInterval(() => {
    if (muted) return;
    const t = ctx.currentTime + .05, r = rnd();
    const prevOut = out; out = ambGain;
    if (kind === 'day' && r < .35) { const b = 2600 + rnd() * 900; [0, .11, .2].forEach((d, i) => tone(ambGain, t + d, { freq: b * (1 + i * .08), type: 'sine', dur: .07, vol: .05, slide: 1.25, slideTime: .06 })); }
    if (kind === 'dusk') for (let i = 0; i < 3; i++) tone(ambGain, t + i * .09 + rnd() * .02, { freq: 4100 + rnd() * 200, type: 'sine', dur: .045, vol: .035 });
    out = prevOut;
  }, kind === 'dusk' ? 700 : 2600);
  amb = { timer, nodes };
}
export function duckAmbience(on) { if (ctx) ambGain.gain.setTargetAtTime(on ? .12 : (amb ? .5 : 0), ctx.currentTime, .25); }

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
  ducked = on;
  bgmGain.gain.setTargetAtTime((on ? .21 : .42) * vol.music, ctx.currentTime, .3);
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
