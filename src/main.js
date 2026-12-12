// 할머니 낮잠 대작전 — 화면, 배치 조작, 재생 흐름이에요.
// 규칙과 물리는 sim.js, 소리는 audio.js, 스테이지 데이터는 stages.js에 있어요.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { initPhysics, createSim, DT, toWorld, starsFor, obstacleRect, windAt } from './sim.js';
import { createPlayer, otsAim, BOY_HEIGHT } from './player.js';
import { PROPS, PROP_ORDER, DIRS, yawOf, TUNE, BUILDINGS, PRICES } from './defs.js';
import { STAGES, CHAPTERS, COMING, YARD, PYEONGSANG, HALMAE_HEAD, STONE, EAVE, LINES, CLUES } from './stages.js';
import { SLEEP_TALKS, WAKE_SCENES, STAGE_TALK_GOALS, drawScene, lineFor } from './cutscenes.js';
import * as A from './assets.js';
import * as audio from './audio.js';
import { THEMES, THEME_ORDER, DEFAULT_THEME } from './themes.js';
import { ICONS, UI, FACES_SVG, stageArt } from './icons.js';
import { createAmbient } from './ambient.js';
import * as SC from './scenery.js';
import { paintTree, setPaint } from './paint.js';
import { stageTimeline, millStart, prevented } from './timeline.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ── 저장 (진행 상황은 이 브라우저에만 남아요) ──
const SAVE_KEY = 'grandma-wakeup-v1';
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.stars) return s; } catch { /* 처음 */ }
  return { variant: null, stars: {}, sigs: {}, open: 1, wacky: {} };
}
const save = loadSave();
save.wacky ||= {};
save.briefSeen ||= []; // 14차 B4: 안내를 펼쳐 보여 준 판
// 기상천외 클리어 도장 이름
const WACKY = { fetch: '누렁이 배달부', harmony: '장독 화음', shoo: '모기 퇴치', lullaby: '트로트 자장가' };
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* 저장 못 해도 게임은 돼요 */ } }
if (params.has('unlock')) save.open = STAGES.length;

// ── 렌더러와 장면 ──
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: params.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // r183은 PCFSoftShadowMap을 없앴어요. 가장자리는 shadow.radius로 부드럽게 해요
// 22차 A안: ACES는 밝은 노랑·초록·청록이 물 빠져 보여요. Neutral은 색조·채도를 그대로 살려요.
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.08;
const scene = new THREE.Scene();

// 하늘: 위는 맑은 하늘색, 지평선은 옅은 안개색인 세로 그라데이션 배경이에요.
// 22차 A안: 실내용 반사 지도(RoomEnvironment) 대신 바깥 하늘·땅 색으로 반사 지도를 만들어요. 시간대가 바뀔 때만 새로 만들어요.
const skyEnvCache = new Map();
function skyEnv(top, hor, gnd, sunDir) {
  const key = [top, hor, gnd].join() + sunDir.toArray().map(v => v.toFixed(2)).join();
  if (skyEnvCache.has(key)) return skyEnvCache.get(key);
  const es = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 32, 16);
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(hor) }, gnd: { value: new THREE.Color(gnd) }, sd: { value: sunDir.clone().normalize() } },
    vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 top, hor, gnd, sd; varying vec3 vd; void main(){ float y = vd.y; vec3 c = y > 0. ? mix(hor, top, pow(y, .6)) : mix(hor, gnd, pow(-y, .35)); c += vec3(1., .9, .75) * pow(max(dot(vd, sd), 0.), 64.) * 6.; gl_FragColor = vec4(c, 1.); }' });
  es.add(new THREE.Mesh(geo, mat));
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(es, .02).texture;
  pm.dispose(); geo.dispose(); mat.dispose();
  if (skyEnvCache.size > 8) { const [k, t] = skyEnvCache.entries().next().value; t.dispose(); skyEnvCache.delete(k); }
  skyEnvCache.set(key, tex); return tex;
}
// 22차 A안 빛 배율: 그늘을 채우는 반구광을 줄이고 해를 키워서 그림자를 또렷하게 해요.
const LIGHT_K = { hemi: .65, hemiCloudy: .9, sun: 1.15, env: .6, shadow: .82 };
function skyTexture(top, mid, low) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(.55, mid); gr.addColorStop(1, low);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const SKY = {
  day: { tex: skyTexture('#8cc4e8', '#cfe6ea', '#eef0dc'), fog: '#dfe9de', cols: ['#8cc4e8', '#cfe6ea', '#eef0dc'] },
  dusk: { tex: skyTexture('#5d5a8f', '#e9967a', '#ffd49a'), fog: '#e8b994', cols: ['#5d5a8f', '#e9967a', '#ffd49a'] },
};
scene.background = SKY.day.tex;
scene.fog = new THREE.Fog(SKY.day.fog, 34, 62);
const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, .1, 120);
camera.layers.enable(1); // 글씨 표지(레이어 1)는 큰 화면에서만 보여요
const CAM_TARGET = new THREE.Vector3(0, .4, .55);

const hemi = new THREE.HemisphereLight(0xfff4e0, 0x9c8a62, .75);
const sun = new THREE.DirectionalLight(0xffe2b8, 2.6);
sun.position.set(-6, 8, 6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 }); // 마당에 맞춰 좁혀서 그림자가 더 또렷해요
sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 3; sun.shadow.intensity = LIGHT_K.shadow;
const fill = new THREE.DirectionalLight(0xc9dcff, .5); fill.position.set(6, 5, -4);
// 뒤쪽 위에서 비추는 테두리 빛: 소품과 할매 윤곽을 살려 입체감을 더해요
const rim = new THREE.DirectionalLight(0xfff0d0, .55); rim.position.set(3, 6, -9);
scene.add(hemi, sun, sun.target, fill, rim);
// ── 화질 단계 ──
// 낮음: 화면 배율 1, 그림자 끔, 바깥 장식 숨김. 보통: 배율 최대 1.25, 그림자 1024. 높음: 배율 최대 2, 부드러운 그림자 2048.
// 자동은 높음에서 시작해서, 2초 동안 초당 40장이 안 나오면 한 단계씩 내려가요. 고른 단계는 이 브라우저에 기억해요.
const QUALITY_KEY = 'grandma-wakeup-quality';
const QUALITY_NAMES = { auto: '자동', low: '낮음', mid: '보통', high: '높음' };
const ambient = createAmbient(scene, YARD); // 잠자리·나비·낙엽·새 떼·구름 그림자
let sceneKind = 'yard'; // 'yard' 마당 | 'market' 3장 장터
const decorGroup = new THREE.Group(); scene.add(decorGroup); // 바깥 장식 소품. 낮음 화질에서는 숨겨요.
const quality = { pref: 'auto', level: 'high', probe: { t: 0, frames: 0, done: false } };
try { const v = localStorage.getItem(QUALITY_KEY); if (QUALITY_NAMES[v]) quality.pref = v; } catch { /* 기억 못 해도 돼요 */ }
if (QUALITY_NAMES[params.get('quality')]) quality.pref = params.get('quality');
function applyQuality(level) {
  quality.level = level;
  const prevShadow = renderer.shadowMap.enabled;
  renderer.setPixelRatio(Math.min(devicePixelRatio, level === 'high' ? 2 : level === 'mid' ? 1.25 : 1));
  renderer.shadowMap.enabled = level !== 'low';
  sun.shadow.radius = level === 'high' ? 3 : 2; // 같은 PCF 방식이고, 높음은 가장자리를 조금 더 넓게 흐려요
  renderer.shadowMap.autoUpdate = level === 'high'; // 보통은 그림자를 두 장면에 한 번만 새로 그려요
  const size = level === 'high' ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (prevShadow !== renderer.shadowMap.enabled) scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
  decorGroup.visible = level !== 'low' && sceneKind !== 'market';
  ambient.setQuality(level);
  setPaint(level !== 'low');
  renderer.setSize(innerWidth, innerHeight, false);
  syncQualityButton();
}
function syncQualityButton() {
  const seg = document.getElementById('set-quality'); if (!seg) return;
  seg.innerHTML = '';
  for (const k of ['auto', 'low', 'mid', 'high']) {
    const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', quality.pref === k); b.textContent = QUALITY_NAMES[k];
    b.onclick = () => { setQualityPref(k); audio.sfx('click'); };
    seg.appendChild(b);
  }
  document.getElementById('set-quality-note').textContent = quality.pref === 'auto'
    ? `지금은 "${QUALITY_NAMES[quality.level]}"로 그려요. 화면이 느리면 저절로 한 단계씩 낮춰요.`
    : '낮음은 그림자와 바깥 장식을 끄고, 높음은 부드러운 그림자와 선명한 화면을 써요.';
}
function setQualityPref(pref) {
  quality.pref = pref;
  try { localStorage.setItem(QUALITY_KEY, quality.pref); } catch { /* 기억 못 해도 돼요 */ }
  quality.probe = { t: 0, frames: 0, done: quality.pref !== 'auto' };
  applyQuality(quality.pref === 'auto' ? 'high' : quality.pref);
}
// 자동 화질: 화면이 실제로 돌고 있을 때 2초씩 재요. 탭이 숨었거나 컷씬 중일 때는 재지 않아요.
function probeQuality(dt) {
  const pr = quality.probe;
  if (quality.pref !== 'auto' || pr.done || document.hidden || cut.on || dt <= 0) return;
  pr.t += dt; pr.frames++;
  if (pr.t < 2) return;
  const fps = pr.frames / pr.t;
  if (fps < 40 && quality.level !== 'low') { applyQuality(quality.level === 'high' ? 'mid' : 'low'); quality.probe = { t: 0, frames: 0, done: false }; }
  else pr.done = true;
}
ambient.init(quality.pref === 'auto' ? 'high' : quality.pref);
applyQuality(quality.pref === 'auto' ? 'high' : quality.pref);

// ── 카메라: 끌어서 돌리기, 확대·축소, 옮기기 ──
// yaw 0 = 마당 정면, pitch = 내려다보는 각도. 집이 시야를 가리지 않게 yaw는 ±75도로 막아요.
const VIEW0 = { yaw: Math.atan2(.42, 1), pitch: Math.asin(.78 / Math.hypot(.42, .78, 1)), zoom: 1, panX: 0, panY: 0 };
const view = { ...VIEW0 }, viewGoal = { ...VIEW0 };
const YAW_MAX = 75 * Math.PI / 180, PITCH_MIN = 25 * Math.PI / 180, PITCH_MAX = 70 * Math.PI / 180;
function clampView(v) {
  v.yaw = Math.max(-YAW_MAX, Math.min(YAW_MAX, v.yaw));
  v.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, v.pitch));
  v.zoom = Math.max(.8, Math.min(3, v.zoom));
  const lim = 4 * (v.zoom - .6);
  v.panX = Math.max(-lim, Math.min(lim, v.panX)); v.panY = Math.max(-lim, Math.min(lim, v.panY));
}
let hudInset = { top: 20, bottom: 130 };
function measureHud() {
  const h = innerHeight, narrow = innerWidth < 720 && h >= 520; // 15차: 667×375 같은 가로 휴대폰은 낮은 화면 규칙을 따라요
  let topPx = narrow ? 150 : 20, botPx = narrow ? 175 : 130;
  if (!$('hud').classList.contains('hidden')) {
    const top = document.querySelector('#hud .top').getBoundingClientRect();
    const bottom = document.querySelector('#hud .bottom').getBoundingClientRect();
    topPx = narrow ? top.bottom + 4 : h < 520 ? top.bottom - 24 : 20;
    botPx = h - bottom.top + 4;
    // 15차: 휴대폰 가로(낮은 화면)는 마당이 화면의 40%밖에 안 찼어요. 위·아래 HUD는 모서리에만 있어서,
    // 마당 앞 끝이 서랍 위쪽에 살짝 걸치게 두고 마당을 더 크게 보여 줘요.
    if (h < 520 && !narrow) { topPx = Math.max(8, topPx - 30); botPx = Math.round(botPx * .6); }
  }
  hudInset = { top: topPx, bottom: botPx };
}
const camDir = new THREE.Vector3(), tmpV = new THREE.Vector3();
const FIT_PTS = [[YARD.minX, 0, YARD.minZ - .6], [YARD.maxX, 0, YARD.minZ - .6], [YARD.minX, 0, YARD.maxZ + .3], [YARD.maxX, 0, YARD.maxZ + .3], [-3.3, 3.6, -3], [3.3, 3.6, -3], [YARD.minX, 1.2, YARD.maxZ], [YARD.maxX, 1.2, YARD.maxZ]];
function updateCamera() {
  const w = innerWidth, h = innerHeight;
  camDir.set(Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch), Math.cos(view.yaw) * Math.cos(view.pitch));
  camera.position.copy(CAM_TARGET).addScaledVector(camDir, 40);
  camera.lookAt(CAM_TARGET); camera.updateMatrixWorld();
  // 마당 전체가 화면 안에 들어오도록 직교 카메라 범위를 맞춰요. 위·아래 HUD 자리를 비워요.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  // 휴대폰 가로처럼 낮은 화면에서는 지붕 끝 대신 마당이 꽉 차게 맞춰요.
  for (const p of (h < 520 ? FIT_PTS.filter((_, i) => i !== 4 && i !== 5) : FIT_PTS)) { tmpV.set(...p).applyMatrix4(camera.matrixWorldInverse); minX = Math.min(minX, tmpV.x); maxX = Math.max(maxX, tmpV.x); minY = Math.min(minY, tmpV.y); maxY = Math.max(maxY, tmpV.y); }
  const usableH = Math.max(120, h - hudInset.top - hudInset.bottom);
  const scale = Math.max((maxX - minX) / w, (maxY - minY) / usableH) / view.zoom / (h < 520 ? 1.15 : 1); // 화면 1px당 월드 단위(휴대폰 가로는 15% 더 가까이)
  const cx = (minX + maxX) / 2 + view.panX, cy = (minY + maxY) / 2 + view.panY;
  const centerPx = hudInset.top + usableH / 2;
  camera.left = cx - w * scale / 2; camera.right = cx + w * scale / 2;
  camera.top = cy + centerPx * scale; camera.bottom = cy - (h - centerPx) * scale;
  camera.updateProjectionMatrix();
  camera.userData.pxScale = scale;
}
let camEase = 12; // 연쇄 카메라가 따라갈 때만 느리게 움직여요
function tickCamera(dt) {
  const k = 1 - Math.exp(-dt * camEase);
  let moving = false;
  for (const key of ['yaw', 'pitch', 'zoom', 'panX', 'panY']) {
    const d = viewGoal[key] - view[key];
    if (Math.abs(d) > 1e-4) { view[key] += d * k; moving = true; } else view[key] = viewGoal[key];
  }
  if (moving) updateCamera();
}
function nudgeView(ch, instant) { Object.assign(viewGoal, ch); clampView(viewGoal); if (instant) { Object.assign(view, viewGoal); updateCamera(); } }
function resetView() { Object.assign(viewGoal, VIEW0); }
// 연출 카메라: 할매 얼굴 쪽으로 다가갔다가, 연출이 끝나면 원래 시점으로 돌아와요.
let viewBeforeCine = null;
const cineV = new THREE.Vector3();
function focusAt(p, zoom = 1.7) {
  if (!viewBeforeCine) viewBeforeCine = { ...viewGoal };
  cineV.copy(p);
  focusCore(zoom);
}
function focusHalmae(zoom = 1.7) {
  if (!halmae) return;
  if (!viewBeforeCine) viewBeforeCine = { ...viewGoal };
  halmae.bones.head.getWorldPosition(cineV); cineV.y += .2;
  focusCore(zoom);
}
function focusCore(zoom) {
  cineV.applyMatrix4(camera.matrixWorldInverse);
  const sc = camera.userData.pxScale;
  const usableH = innerHeight - hudInset.top - hudInset.bottom;
  const cx = (camera.left + camera.right) / 2, cy = camera.top - (hudInset.top + usableH / 2) * sc;
  nudgeView({ panX: view.panX + (cineV.x - cx), panY: view.panY + (cineV.y - cy), zoom: Math.max(view.zoom, zoom) });
}
function endCine() { if (viewBeforeCine) { Object.assign(viewGoal, viewBeforeCine); viewBeforeCine = null; } }
// 할매 얼굴 캠: 할매 얼굴만 따로 비추는 원근 카메라예요. 컷씬 클로즈업과 재생 중 오른쪽 아래 작은 화면에 써요.
const faceCam = new THREE.PerspectiveCamera(30, 4 / 3, .05, 60);
const fcHead = new THREE.Vector3(), fcFw = new THREE.Vector3(), fcUp = new THREE.Vector3(), fcLook = new THREE.Vector3();
function aimFaceCam(dist = 1, aspect = 4 / 3, t = 0, lift = .2) {
  if (!halmae) return;
  const hb = halmae.bones.head; hb.updateMatrixWorld(true);
  hb.getWorldPosition(fcHead);
  fcFw.set(0, 0, 1).transformDirection(hb.matrixWorld);
  fcUp.set(0, 1, 0).transformDirection(hb.matrixWorld);
  fcLook.copy(fcHead).addScaledVector(fcUp, lift).addScaledVector(fcFw, .08);
  // 얼굴 앞에서 살짝 위쪽(하늘 쪽)으로 비켜서 비춰요. 숨 쉬듯 아주 조금 흔들려요.
  faceCam.position.copy(fcLook).addScaledVector(fcFw, dist).addScaledVector(fcUp, .05 + Math.sin(t * 1.3) * .015);
  faceCam.position.y += dist * .35;
  faceCam.up.copy(fcUp).multiplyScalar(.75).add(tmpV.set(0, .25, 0)).normalize(); // 얼굴이 거의 바로 서 보이게
  faceCam.lookAt(fcLook);
  faceCam.aspect = aspect; faceCam.updateProjectionMatrix();
}
// ── 플레이어(소년)와 어깨너머 컷씬 ──
// 소년이 나오는 컷씬은 언제나 소년 등 뒤에서 비스듬히 할매(또는 마당)를 봐요. 카메라 계산은 player.js otsAim.
let player = null;
const otsCam = new THREE.PerspectiveCamera(40, 16 / 9, .05, 80);
const ots = { target: new THREE.Vector3(), t0: 0, follow: null };
// 할매를 비스듬히 바라볼 빈자리: 할매 머리에서 앞·왼쪽으로 2.2~3.2 m, 소품·장애물과 안 겹치는 첫 자리
function placeBoyOts() {
  if (!player) return;
  const H = HALMAE_HEAD, blocks = staticBlocks();
  const free = (x, z) => {
    if (x < YARD.minX + .4 || x > YARD.maxX - .4 || z < YARD.minZ + .6 || z > YARD.maxZ - .3) return false;
    for (const [bx, bz, hx, hz] of blocks) if (Math.abs(x - bx) < hx + .3 && Math.abs(z - bz) < hz + .3) return false;
    for (const it of items) for (const [ox, oz, r] of footprintCircles(it.pl)) if (Math.hypot(x - ox, z - oz) < r + .35) return false;
    // 카메라(소년 뒤 1.2 m)도 마당 안이어야 해요
    const d = Math.hypot(x - H.x, z - H.z), bx = x + (x - H.x) / d * 1.2, bz = z + (z - H.z) / d * 1.2;
    return bz < YARD.maxZ + .3 && bx > YARD.minX - .2;
  };
  for (const dist of [2.6, 2.3, 3.0, 2.0, 3.4]) for (const deg of [125, 140, 110, 155, 95, 170]) {
    const a = deg * Math.PI / 180, x = H.x + Math.cos(a) * dist, z = H.z + Math.sin(a) * dist;
    if (free(x, z)) { player.placeAt(x, z, 0); player.faceTo(H.x, H.z); return; }
  }
  player.placeAt(H.x - 1.6, H.z + 2, 0); player.faceTo(H.x, H.z);
}
function otsOn(follow = null) {
  if (!player) return;
  if (!follow) placeBoyOts();
  player.show(true, false);
  ots.follow = follow; ots.t0 = performance.now();
  ots.target.set(HALMAE_HEAD.x + .35, HALMAE_HEAD.y - .05, HALMAE_HEAD.z);
  cut.shot = 'ots';
  const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
function otsOff() { if (cut.shot === 'ots') cut.shot = 'yard'; ots.follow = null; if (player && mode !== 'play') player.show(false, false); }
// 재생 중 오른쪽 아래 작은 얼굴 캠: 화면을 다 그린 뒤 같은 캔버스의 작은 칸에 한 번 더 그려요.
const pip = { el: null, on: false, mood: '' };
function placeFaceCam() {
  const el = pip.el ??= $('facecam');
  const ctr = document.querySelector('#hud .controls').getBoundingClientRect();
  const cam = document.querySelector('#hud .cam').getBoundingClientRect();
  const low = innerHeight < 520;
  const w = low ? 150 : 240, h = low ? 112 : 180, gap = low ? 8 : 14;
  let bottom = innerHeight - ctr.top + gap, right = innerWidth - ctr.right;
  if (cam.width && innerHeight - bottom - h < cam.bottom && innerWidth - right - w < cam.right) right = innerWidth - cam.left + gap; // 시점 단추와 겹치면 왼쪽으로 비켜요
  el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.right = right + 'px'; el.style.bottom = bottom + 'px';
}
const PIP_MOODS = [[99.95, '깼다!', 'wake'], [90, '부글부글', 'hot'], [60, '움찔!', 'warn'], [30, '뒤척뒤척', 'stir'], [0, '쿨쿨', 'calm']];
function setPip(on) {
  pip.on = on; const el = pip.el ??= $('facecam');
  el.classList.toggle('on', on);
  if (!on) { el.classList.remove('zoom'); clearTimeout(pipZoomT); }
  if (on) { placeFaceCam(); audio.sfx('rec'); }
}
function updatePip(g) {
  if (!pip.on) return;
  const [, txt, cls] = PIP_MOODS.find(([v]) => g >= v);
  if (pip.mood !== cls) { pip.mood = cls; pip.el.dataset.mood = cls; $('fc-mood').textContent = txt; }
}
function renderPip(t) {
  const r = pip.el.getBoundingClientRect(), b = 4;
  const x = r.left + b, y = innerHeight - r.bottom + b, w = r.width - b * 2, h = r.height - b * 2;
  if (w < 20) return;
  aimFaceCam(pip.el.classList.contains('zoom') ? 1.0 : 1.3, w / h, t, .17);
  renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h);
  renderer.render(scene, faceCam);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}

// ── 판 시작 컷씬: 검은 띠 → 할매 얼굴 클로즈업과 대사 → 마당으로 빠짐 → 판 이름 배너 → 조작 시작 ──
// 대사와 배너는 같은 시간에 뜨지 않아요. 화면을 누르거나 아무 키나 누르면 바로 끝나요.
const cut = { on: false, token: 0, shot: 'yard', faceT0: 0, faceFrom: 1.6, faceTo: 1.05, skipped: false, wakers: [], seen: new Set() };
function cutWait(ms) { return cut.skipped ? Promise.resolve() : new Promise(r => { const id = setTimeout(r, ms * (window.__cutScale || 1)); cut.wakers.push(() => { clearTimeout(id); r(); }); }); }
function skipCut() { if (!cut.on || cut.skipped) return; cut.skipped = true; cut.wakers.splice(0).forEach(f => f()); }
// 이슈 #40 1단계: 할매가 깨서 실패가 확정되면 기상 컷 위에 「고쳐서 다시」를 띄워요.
// 처음 보는 기상 컷은 1초 뒤에, 이미 본 컷(save.wakeSeen)은 첫 화면부터 띄워요. 컷은 그대로 계속 볼 수 있어요.
const cutFix = { tk: -1, timer: 0, aborted: new Promise(() => {}), abort: null };
function armCutFix(tk, sceneId) {
  disarmCutFix();
  save.wakeSeen ||= [];
  const seen = save.wakeSeen.includes(sceneId);
  if (!seen) { save.wakeSeen.push(sceneId); writeSave(); }
  cutFix.tk = tk;
  cutFix.aborted = new Promise(r => { cutFix.abort = r; });
  const show = () => { if (cutFix.tk !== tk || cut.token !== tk) return; const b = $('cut-fix'); b.classList.remove('hidden'); b.focus({ preventScroll: true }); };
  if (seen) show(); else cutFix.timer = setTimeout(show, 1000);
}
function disarmCutFix() {
  clearTimeout(cutFix.timer); cutFix.tk = -1; cutFix.aborted = new Promise(() => {});
  const b = $('cut-fix'); b.classList.add('hidden'); if (document.activeElement === b) b.blur();
}
function cutFixNow() {
  if (cutFix.tk === -1 || cutFix.tk !== cut.token || mode !== 'result') return;
  const abort = cutFix.abort;
  disarmCutFix();
  // 이 시도의 컷 타이머·대사·동작이 다시 살아나지 않게 토큰을 올리고 컷을 닫아요.
  cut.token++; cut.on = false; cut.skipped = true; cut.wakers.splice(0).forEach(f => f()); cut.shot = 'yard'; otsOff();
  wakeDir.on = false;
  cutBars(false); document.body.classList.remove('cutting'); $('cut').classList.add('hidden');
  if (halmae) halmae.model.position.y = 0; // 벌떡 뛰어오르던 높이를 되돌려요
  tutResult(false);
  stopPlay(); showDiag();
  Object.assign(view, viewGoal); updateCamera();
  abort?.();
  $('play').focus({ preventScroll: true });
}
function cutBars(on, line = '', angry = false, who = '할매') {
  const el = $('cut');
  el.classList.toggle('on', on); el.classList.toggle('angry', angry);
  $('cut-line').innerHTML = line ? `<b>${who}</b>${line.replace(/\n/g, ' ')}` : '';
  el.classList.toggle('talk', !!line);
}
function faceShot(from, to) { cut.shot = 'face'; cut.faceT0 = performance.now(); cut.faceFrom = from; cut.faceTo = to; const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
// 이번 판 목표 장면: ① 무엇을 → ② 어디로. 금색 고리, 초록 고리, 점선 화살표로 보여 줘요.
function missionOf(st) {
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const goalItem = t => items.find(i => i.pl.type === t && (i.pl.tag === 'goal' || i.fixed));
  const at = it => it ? P(it.group.position.x, .6, it.group.position.z) : P(0, .6, 0);
  const head = P(HALMAE_HEAD.x, .8, HALMAE_HEAD.z);
  switch (st.goal) {
    case 'basket': return [{ p: at(goalItem('mompe')), t: '몸빼를' }, { p: P(st.basket.x, .3, st.basket.z), t: '소쿠리에 넣어요' }];
    case 'stone': return [{ p: at(goalItem('gomusin')), t: '고무신을' }, { p: P(STONE.x, .4, STONE.z), t: '댓돌 위에 올려요' }];
    case 'broadcast': return [{ p: at(goalItem('speaker')).setY(1.6), t: `${st.broadcastAt}초 이장 방송이 나와도` }, { p: head, t: '할매가 계속 자게 해요' }];
    case 'eave': { const m = at(goalItem('mompe')), g = at(goalItem('gomusin')); return [{ p: m.clone().lerp(g, .5), t: '몸빼와 고무신을', also: [m, g] }, { p: P((EAVE.minX + EAVE.maxX) / 2, .3, (EAVE.minZ + EAVE.maxZ) / 2), t: `${st.rainAt}초 전에 처마 밑으로` }]; }
    case 'wake': return [{ p: at(goalItem('popper')), t: '뻥튀기를 터뜨려' }, { p: head, t: '할매를 깨워요' }];
    case 'find': { const box = items.filter(i => i.fixed && ['najeon', 'ricebox', 'jangdok'].includes(i.pl.type)); const ps = box.map(at); const mid = ps.reduce((a, b) => a.add(b), P(0, 0, 0)).multiplyScalar(1 / Math.max(1, ps.length)); return [{ p: mid, t: '잠꼬대를 듣고 맞는 그릇을 열어', also: ps }, { p: head, t: '금가락지를 찾아 드려요' }]; }
    case 'melody': { const b = items.find(i => i.pl.type === 'bike'); return [{ p: at(b), t: '깡 → 따르릉 → 쨍 → 노래 순서로' }, { p: head, t: '할배 자장가를 들려 드려요' }]; }
    case 'sabotage': return [{ p: at(goalItem('bowl')), t: '리어카 손잡이 끝 놋주발을' }, { p: P(st.basket.x, .3, st.basket.z), t: '딱 1수로 소쿠리에 넣어요' }];
    case 'exit': { const w = items.find(i => i.pl.type === 'walker' && i.pl.tag === 'goal'); return [{ p: at(w), t: '장바구니 유모차를' }, { p: P(-1, .3, st.exitZ + .4), t: `아치 밖으로, ${st.ringAt}초 벨도 막아요`, also: [at(items.find(i => i.pl.type === 'phone'))] }]; }
    case 'whisper': { const tv = items.find(i => i.pl.type === 'tv'); return [{ p: head, t: '게이지 60~85로 반쯤 깨워 번호를 듣고' }, { p: at(tv), t: '다시 30 아래로 재워요' }]; }
    case 'phone': { const ph = items.find(i => i.pl.type === 'phone'); return [{ p: at(ph).setY(1.6), t: `${st.ringAt}초 벨이 울리기 전에` }, { p: at(ph).setY(1.1), t: `${st.budget}냥 안에서 수화기를 내려요` }]; }
    case 'sort': { const k = at(items.find(i => i.pl.tag === 'kimchi')), g = at(items.find(i => i.pl.tag === 'gam')), s = at(items.find(i => i.pl.tag === 'shoe')); return [{ p: k.clone().lerp(g, .5), t: '김치·감·고무신을', also: [k, g, s] }, { p: P(st.shoe.x, .3, st.shoe.z), t: '다라이·유모차·신발 자리로' }]; }
    case 'mask': return [{ p: at(goalItem('sack')), t: '쌀자루를' }, { p: P(st.pallet.x, .3, st.pallet.z), t: '쿵더쿵 소리에 숨겨 파렛트로' }];
    case 'gam': { const g = items.find(i => i.pl.type === 'gam' && i.pl.tag === 'goal'); const gp = g ? P(g.pl.x, (g.pl.y || 0) + .1, g.pl.z) : P(0, 1, 0); return [{ p: gp, t: '널로 물건을 날려 홍시를 맞혀' }, { p: P(st.basket.x, .3, st.basket.z), t: st.wind ? '바람을 읽고 소쿠리에 떨어뜨려요' : '소쿠리에 떨어뜨려요' }]; }
    case 'defuse': { const pump = buildingVis[0]; const h = pump ? P(pump.handleAt.x, 1.1, pump.handleAt.z) : P(0, 1, 0); return [{ p: h, t: '펌프 손잡이를 눌러' }, { p: at(goalItem('stove')), t: `${st.boilAt}초 전에 화덕 불을 꺼요` }]; }
  }
  return [];
}
const missionFx = new THREE.Group(); scene.add(missionFx);
function missionRing(p, color) {
  const g = new THREE.Group(); g.position.set(p.x, .04, p.z);
  for (const [r, o] of [[.55, .9], [.75, .45]]) { const m = new THREE.Mesh(new THREE.RingGeometry(r - .06, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 6; g.add(m); }
  g.userData.pulse = true; missionFx.add(g); return g;
}
function missionArrow(a, b) {
  const mid = a.clone().lerp(b, .5); mid.y = Math.max(a.y, b.y) + Math.min(2.2, a.distanceTo(b) * .45);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a.x, .3, a.z), mid, new THREE.Vector3(b.x, .3, b.z));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(40)), new THREE.LineDashedMaterial({ color: '#ffd23f', dashSize: .16, gapSize: .1, transparent: true, depthTest: false }));
  line.computeLineDistances(); line.renderOrder = 7; line.material.linewidth = 2; missionFx.add(line);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.13, .3, 12), new THREE.MeshBasicMaterial({ color: '#ffd23f', depthTest: false })); tip.renderOrder = 7;
  const end = curve.getPoint(1), pre = curve.getPoint(.94); tip.position.copy(end); tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(pre).normalize()); missionFx.add(tip);
  line.userData.draw = { n: 41, t: 0 }; line.geometry.setDrawRange(0, 0); tip.visible = false; line.userData.tip = tip;
  return line;
}
function clearMission() { for (const o of [...missionFx.children]) { missionFx.remove(o); o.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); } $('cut-goal').classList.remove('on'); }
function tickMission(dt, now) {
  goalMarks.visible = mode === 'edit' && !cut.on;
  if (goalMarks.visible) for (const o of goalMarks.children) { const k = 1 + Math.sin(now / 260) * .06; o.scale.set(k, k, 1); }
  for (const o of missionFx.children) {
    if (o.userData.pulse) { const k = 1 + Math.sin(now / 160) * .08; o.scale.set(k, 1, k); }
    const d = o.userData.draw; if (d) { d.t = Math.min(1, d.t + dt / .6); o.geometry.setDrawRange(0, Math.floor(d.n * d.t)); o.userData.tip.visible = d.t >= 1; }
  }
}
function showGoalText(step, html) { const el = $('cut-goal'); el.innerHTML = `<small>이번 목표</small><span class="g-step">${step}</span><b>${html}</b>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
async function playStageIntro() {
  if (cut.on) { cut.on = false; cut.shot = 'yard'; otsOff(); cutBars(false); document.body.classList.remove('cutting'); }
  clearMission();
  const tk = ++cut.token, short = cut.seen.has(stage.id);
  cut.seen.add(stage.id);
  const alive = () => tk === cut.token && mode === 'edit';
  if (short) { showGoalMarks(); showBanner(); audio.sfx('ding'); return; }
  cut.on = true; cut.skipped = false; cut.wakers = [];
  document.body.classList.add('cutting'); $('cut').classList.remove('hidden');
  cutBars(true); audio.sfx('cutin'); focusHalmae(2.2);
  if (player) { // 소년 등 뒤에서 비스듬히 잠든 할매를 봐요(어깨너머)
    otsOn(); player.pose('sneak', true);
    await cutWait(500); if (!alive()) return finishCut(tk);
    cutBars(true, LINES.boyIntro[(stage.id - 1) % LINES.boyIntro.length], false, '나');
    await cutWait(1500); if (!alive()) return finishCut(tk);
    otsOff(); cutBars(true);
  } else { await cutWait(900); if (!alive()) return finishCut(tk); }
  faceShot(1.7, 1.05); halmae.expr('stir', .25); audio.sfx('stir');
  await cutWait(350); if (!alive()) return finishCut(tk);
  // 잠꼬대: 판 이야기와 이어지는 판은 정해진 한 줄, 나머지는 잠꼬대 목록에서 돌려 가며 골라요.
  const fixed = stage.id === 1 && !save.tutDone ? '시끄러우면… 깬다잉… 쿨쿨…' : stage.id === 5 ? LINES.stage5Start : stage.goal === 'sabotage' ? LINES.chulsoo : stage.goal === 'melody' ? LINES.grandpa : null;
  const talk = fixed ? { id: 'stage', beats: [{ e: 'stir', say: fixed, sfx: 'mumble', ms: 1500 }] } : drawTalk();
  cut.talkId = talk.id;
  if (!await playBeats(talk.beats, alive)) return finishCut(tk);
  halmae.expr('sleep', .4); cutBars(true);
  cut.shot = 'yard'; audio.sfx('swoosh');
  const ms = missionOf(stage);
  if (ms.length === 2) {
    focusAt(ms[0].p, 1.9); missionRing(ms[0].p, '#ffd23f'); for (const q of ms[0].also || []) missionRing(q, '#ffd23f');
    showGoalText('①', ms[0].t); audio.sfx('ding');
    await cutWait(1200); if (!alive()) return finishCut(tk);
    endCine(); { const d = ms[0].p.distanceTo(ms[1].p); focusAt(ms[0].p.clone().lerp(ms[1].p, .6), Math.max(1.1, Math.min(1.9, 3.6 / (d + .4)))); } missionRing(ms[1].p, '#34d399'); missionArrow(ms[0].p, ms[1].p);
    showGoalText('②', `${ms[0].t} <i>→</i> ${ms[1].t}`); audio.sfx('swoosh');
    await cutWait(1500); if (!alive()) return finishCut(tk);
  }
  endCine(); audio.sfx('swoosh');
  await cutWait(900);
  finishCut(tk);
}
// 주소에 ?talk=<id> 또는 ?wake=<id>를 붙이면 그 장면만 나와요(장면 확인용).
function drawTalk() { const f = SLEEP_TALKS.find(x => x.id === params.get('talk')); if (f) return f; save.scenes ||= {}; const t = drawScene(SLEEP_TALKS, save.scenes, 'talk', stage.goal); writeSave(); return t; }
function drawWake() { const f = WAKE_SCENES.find(x => x.id === params.get('wake')); if (f) return f; save.scenes ||= {}; const w = drawScene(WAKE_SCENES, save.scenes, 'wake', stage.goal); writeSave(); return w; }
// 컷씬 박자 하나씩: 표정 → 효과음 → 연출 → 대사, 그리고 ms만큼 머물러요. 건너뛰면 바로 끝까지 가요.
async function playBeats(beats, alive, angry = false) {
  for (const b of beats) {
    if (b.e) halmae.expr(b.e, .2);
    if (b.sfx) audio.sfx(b.sfx);
    cutFx(b.fx);
    cutBars(true, lineFor(b.say, save.variant), angry);
    await cutWait(b.ms || 1300); if (!alive()) return false;
  }
  return true;
}
function cutFx(fx) {
  if (!fx || !halmae) return;
  const h = mood.head, feet = halmae.root.position;
  switch (fx) {
    case 'z': for (let i = 0; i < 3; i++) setTimeout(() => spawnMark('z', .08 + i * .03, 1.8, [.06, .18, .03], [.08 + i * .04, .1 + i * .05, 0]), i * 260); break;
    case 'flinch': flinch.vy += 2.6; flinch.side = -flinch.side; flinch.vr += flinch.side * 9; break;
    case 'sweat': sweatBurst(6); break;
    case 'vein': spawnMark('vein', .1, 1.3, [0, .02, 0], [-.12, .1, .05]); break;
    case 'peek': snoreT = -2; faceShot(1.0, .82); break;
    case 'close': faceShot(.86, .7); shakeScreen(.25); break;
    case 'shake': shakeScreen(.45); break;
    case 'zoom': focusHalmae(2.6); break;
    case 'stomp': shakeScreen(.6); puff(h.x, .45, h.z, '#c8a97a', 18, 1.6, 1); ripple(h.x, h.z, 1.2, '#b45309', .6, .5); break;
    case 'dust': puff(h.x, .5, h.z, '#c8a97a', 14, 1.4, 1); break;
  }
  void feet;
}
// 기상 컷씬 동작 감독: 할매가 깨기 시작한 순간부터 같은 시간(dt)으로 세어 moves를 차례로 실행해요.
const wakeDir = { on: false, t: 0, i: 0, moves: [] };
function startWakeMoves(scene, after) {
  const moves = [...(scene.moves || [])];
  if (after) moves.push({ at: 3.05, say: after });
  moves.sort((a, b) => a.at - b.at);
  Object.assign(wakeDir, { on: true, t: 0, i: 0, moves, yaw0: null, yawTo: 0 });
}
function tickWakeMoves(dt) {
  if (!wakeDir.on || !halmae) return;
  wakeDir.t += dt;
  // 다 일어선 뒤(1.0~1.7초)에는 몸을 화면 쪽으로 돌려서 호통·몸짓이 정면으로 보이게 해요.
  if (wakeDir.t > 1.0 && wakeDir.t < 1.9) {
    const r = halmae.root, d = (player?.visible ? player.root.position : camera.position).clone().sub(r.position);
    if (wakeDir.yaw0 == null) { wakeDir.yaw0 = r.rotation.y; let to = Math.atan2(d.x, d.z) - wakeDir.yaw0; to = Math.atan2(Math.sin(to), Math.cos(to)); wakeDir.yawTo = wakeDir.yaw0 + to * .85; }
    const k = Math.min(1, (wakeDir.t - 1.0) / .7), e = k * k * (3 - 2 * k);
    r.rotation.y = wakeDir.yaw0 + (wakeDir.yawTo - wakeDir.yaw0) * e;
  }
  while (wakeDir.i < wakeDir.moves.length && wakeDir.moves[wakeDir.i].at <= wakeDir.t) {
    const m = wakeDir.moves[wakeDir.i++];
    if (m.clip) halmae.play(m.clip, { loop: !!m.loop, fade: .12, speed: m.speed || 1 });
    if (m.e) halmae.expr(m.e, .15);
    if (m.sfx) audio.sfx(m.sfx);
    cutFx(m.fx);
    if (m.text) floatText(m.text, mood.head.x, mood.head.y + .3, mood.head.z, '#d6342c');
    if (m.say) { showBubble(m.say, true); if (cut.on) cutBars(true, m.say, true); }
  }
  if (wakeDir.i >= wakeDir.moves.length && wakeDir.t > 6) wakeDir.on = false;
}
function finishCut(tk) {
  if (tk !== cut.token) return;
  clearMission();
  const skipped = cut.skipped;
  cut.on = false; cut.shot = 'yard'; cut.wakers = []; otsOff();
  cutBars(false);
  document.body.classList.remove('cutting');
  setTimeout(() => { if (!cut.on) $('cut').classList.add('hidden'); }, 400);
  if (halmae && mode === 'edit') halmae.expr('sleep', .3);
  endCine(); if (skipped) { Object.assign(view, viewGoal); updateCamera(); }
  if (mode === 'edit' && stage) { showGoalMarks(); showBanner(); audio.sfx('ding'); }
}
// 14차 B3: 컷신이 끝나도 목표 물건(금색)과 목표 자리(초록)에 작은 고리를 남겨요. 재생 중에는 숨겨요.
const goalMarks = new THREE.Group(); scene.add(goalMarks);
function clearGoalMarks() { for (const o of [...goalMarks.children]) { goalMarks.remove(o); o.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); } }
function goalMark(p, color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.42, .5, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .75, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(p.x, .05, p.z); m.renderOrder = 6; m.userData.pulse = true; goalMarks.add(m);
}
function showGoalMarks() {
  clearGoalMarks(); if (!stage) return;
  const ms = missionOf(stage);
  if (ms[0]) { goalMark(ms[0].p, '#ffd23f'); for (const q of ms[0].also || []) goalMark(q, '#ffd23f'); }
  if (ms[1] && ['basket', 'stone', 'eave', 'sabotage', 'gam'].includes(stage.goal)) goalMark(ms[1].p, '#34d399'); // 할매 머리 같은 목표는 고리를 안 그려요
}
function replayGoal() { if (mode !== 'edit' || cut.on) return; cut.seen.delete(stage.id); playStageIntro(); }
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  measureHud();
  updateCamera();
  if (pip.on) placeFaceCam();
}
addEventListener('resize', resize);

// ── 바닥과 고정 무대 ──
function canvasTexture(w, h, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4;
  return t;
}
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
// 마당 흙: 큰 얼룩(밟아 다진 곳·젖은 곳) → 고운 흙알갱이 → 자갈(빛 받는 쪽은 밝게) → 잔금 → 지푸라기·낙엽
// 같은 씨앗으로 높이 지도(bumpMap)도 그려서, 낮은 햇빛에 자갈과 잔금이 도드라져요.
function drawDirt(g, w, h, height) {
  const r = rng(11);
  g.fillStyle = height ? '#808080' : '#d8c29a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { // 큰 얼룩
    const x = r() * w, y = r() * h, rad = 50 + r() * 120, dark = r() < .5;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, height ? (dark ? 'rgba(90,90,90,.25)' : 'rgba(150,150,150,.2)') : dark ? 'rgba(150,118,78,.22)' : 'rgba(240,226,190,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.save(); g.translate(ox, oy); g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.restore(); }
  }
  for (let i = 0; i < 9000; i++) { const sz = r() * 3 + .6, v = r(); g.fillStyle = height ? `rgba(${v > .5 ? 200 : 60},${v > .5 ? 200 : 60},${v > .5 ? 200 : 60},.25)` : `rgba(${118 + v * 70},${92 + v * 56},${58 + v * 36},${.1 + r() * .16})`; g.fillRect(r() * w, r() * h, sz, sz); }
  for (let i = 0; i < 70; i++) { // 잔금
    g.strokeStyle = height ? 'rgba(20,20,20,.6)' : 'rgba(110,84,54,.22)'; g.lineWidth = .8 + r() * 1.4; g.beginPath();
    let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * 40; y += (r() - .5) * 18; g.lineTo(x, y); } g.stroke();
  }
  for (let i = 0; i < 520; i++) { // 자갈 (17차: 밝은 자갈이 색종이처럼 보여서 수를 절반, 색을 흙 쪽으로)
    const x = r() * w, y = r() * h, rx = 2 + r() * 6, ry = rx * (.55 + r() * .35), a = r() * 3, tone = 110 + r() * 50;
    if (i % 2) continue;
    if (height) { g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); continue; }
    g.fillStyle = 'rgba(70,52,30,.28)'; g.beginPath(); g.ellipse(x + 1.6, y + 1.8, rx, ry, a, 0, 7); g.fill();
    g.fillStyle = `rgb(${tone},${tone * .93},${tone * .82})`; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,250,235,.22)'; g.beginPath(); g.ellipse(x - rx * .3, y - ry * .35, rx * .45, ry * .35, a, 0, 7); g.fill();
  }
  if (!height) for (let i = 0; i < 60; i++) { // 지푸라기
    g.strokeStyle = `rgba(${200 + r() * 40},${170 + r() * 30},${90 + r() * 30},.55)`; g.lineWidth = 1.2; g.beginPath();
    const x = r() * w, y = r() * h, a = r() * 6.28, l = 8 + r() * 14; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
}
const dirtTex = canvasTexture(1024, 1024, (g, w, h) => drawDirt(g, w, h, false), 2.2);
const dirtBump = canvasTexture(1024, 1024, (g, w, h) => drawDirt(g, w, h, true), 2.2); dirtBump.colorSpace = THREE.NoColorSpace;
const grassTex = canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#8fb26a'; g.fillRect(0, 0, w, h);
  const r = rng(5);
  for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, r() < .5 ? 'rgba(70,110,40,.25)' : 'rgba(190,210,120,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(${60 + r() * 60},${110 + r() * 70},${40 + r() * 30},.4)`; const x = r() * w, y = r() * h; g.fillRect(x, y, 1.4, 3 + r() * 5); }
  for (let i = 0; i < 90; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,240,.8)' : 'rgba(255,214,90,.85)'; g.beginPath(); g.arc(r() * w, r() * h, 1.6, 0, 7); g.fill(); } // 들꽃
}, 30);

const world = new THREE.Group(); scene.add(world);
const grass = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
grass.rotation.x = -Math.PI / 2; grass.position.y = -.01; grass.receiveShadow = true; world.add(grass);
const yardW = YARD.maxX - YARD.minX + 1.2, yardD = YARD.maxZ - EAVE.minZ + .8;
const dirt = new THREE.Mesh(new THREE.PlaneGeometry(yardW, yardD), new THREE.MeshStandardMaterial({ map: dirtTex, bumpMap: dirtBump, bumpScale: 2.2, roughness: .95 }));
dirt.rotation.x = -Math.PI / 2; dirt.position.set(0, 0, (YARD.maxZ + .4 + EAVE.minZ - .4) / 2); dirt.receiveShadow = true; world.add(dirt);

// ── 바닥 디테일: 접촉 그늘(가짜 AO), 다져진 길, 가장자리 풀숲, 잔돌, 낙엽 ──
const blobTex = canvasTexture(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.55, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
blobTex.wrapS = blobTex.wrapT = THREE.ClampToEdgeWrapping; blobTex.repeat.set(1, 1);
const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, color: '#3a2a14', transparent: true, depthWrite: false, opacity: .55 });
function blob(x, z, sx, sz, o = .55, parent = world) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), o === .55 ? blobMat : blobMat.clone()); if (o !== .55) m.material.opacity = o;
  m.rotation.x = -Math.PI / 2; m.position.set(x, .006, z); m.scale.set(sx, sz, 1); m.renderOrder = 1; parent.add(m); return m;
}
const ground = new THREE.Group(); world.add(ground);
{
  blob(PYEONGSANG.x, PYEONGSANG.z, PYEONGSANG.hx * 2 + .9, PYEONGSANG.hz * 2 + .8, .6, ground); // 평상 밑 그늘
  blob(STONE.x, STONE.z, STONE.hx * 2 + .5, STONE.hz * 2 + .5, .45, ground);
  blob(0, EAVE.minZ + .1, 9.5, 1.1, .5, ground); // 집 앞 처마 그늘
  // 대문에서 댓돌까지 밟아 다진 길 (밝은 흙)
  const pathTex = canvasTexture(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(250,240,215,0)'); gr.addColorStop(.5, 'rgba(250,240,215,.38)'); gr.addColorStop(1, 'rgba(250,240,215,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  pathTex.repeat.set(1, 1);
  const pa = new THREE.Vector3(0, 0, YARD.maxZ + .9), pb = new THREE.Vector3(STONE.x, 0, STONE.z + .4);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.3, pa.distanceTo(pb)), new THREE.MeshBasicMaterial({ map: pathTex, transparent: true, depthWrite: false }));
  path.rotation.x = -Math.PI / 2; path.rotation.z = Math.atan2(pb.x - pa.x, pb.z - pa.z) + Math.PI; path.position.set((pa.x + pb.x) / 2, .005, (pa.z + pb.z) / 2); path.renderOrder = 1; ground.add(path);
  // 가장자리 풀숲: 흙 가장자리와 담 밑을 따라 풀 포기를 심어요
  const r = rng(77), tuft = [], pebble = [], leaf = [];
  const edge = () => { const side = Math.floor(r() * 3), t = r(); // 0 왼쪽, 1 오른쪽, 2 앞쪽
    if (side === 0) return [YARD.minX - .2 - r() * .5, EAVE.minZ + t * (YARD.maxZ - EAVE.minZ + .6)];
    if (side === 1) return [YARD.maxX + .2 + r() * .5, EAVE.minZ + t * (YARD.maxZ - EAVE.minZ + .6)];
    const x = YARD.minX + t * (YARD.maxX - YARD.minX); return Math.abs(x) < 1.3 ? null : [x, YARD.maxZ + .35 + r() * .45]; };
  for (let i = 0; i < 170; i++) { const p = edge(); if (p) tuft.push(p); }
  for (let i = 0; i < 8; i++) tuft.push([YARD.minX + r() * (YARD.maxX - YARD.minX), YARD.minZ + r() * (YARD.maxZ - YARD.minZ)].map((v, k) => v * (k ? 1 : 1)));
  for (let i = 0; i < 140; i++) { const p = edge(); if (p) pebble.push(p); }
  for (let i = 0; i < 12; i++) pebble.push([YARD.minX + r() * (YARD.maxX - YARD.minX), EAVE.minZ + r() * (YARD.maxZ - EAVE.minZ)]);
  // 17차: 뾰족한 가시처럼 보이던 풀잎을 낮고 넓게 바꾸고, 포기마다 둥근 덤불을 하나씩 깔아요
  const bladeGeo = new THREE.ConeGeometry(.05, .24, 5); bladeGeo.translate(0, .12, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#6f9a46', roughness: .9, flatShading: true });
  const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, tuft.length * 5); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();
  let n = 0;
  for (const [x, z] of tuft) for (let k = 0; k < 5; k++) {
    E.set((r() - .5) * 1.0, r() * 6.28, (r() - .5) * 1.0); Q.setFromEuler(E); const h = .5 + r() * .6; S.set(1, h, 1); P.set(x + (r() - .5) * .18, 0, z + (r() - .5) * .18);
    blades.setMatrixAt(n, M.compose(P, Q, S)); blades.setColorAt(n, C.setHSL(.22 + r() * .06, .45, .32 + r() * .14)); n++;
  }
  blades.castShadow = true; blades.receiveShadow = true; ground.add(blades);
  const bushGeo = new THREE.IcosahedronGeometry(.13, 1);
  const bushes = new THREE.InstancedMesh(bushGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .95, flatShading: true }), tuft.length);
  tuft.forEach(([x, z], i) => { const k = .7 + r() * .6; S.set(k * 1.2, k * .7, k); Q.identity(); P.set(x, .03, z); bushes.setMatrixAt(i, M.compose(P, Q, S)); bushes.setColorAt(i, C.setHSL(.24 + r() * .05, .42, .3 + r() * .1)); });
  bushes.castShadow = true; bushes.receiveShadow = true; ground.add(bushes);
  const pebGeo = new THREE.DodecahedronGeometry(.06, 0);
  const pebs = new THREE.InstancedMesh(pebGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .9, flatShading: true }), pebble.length);
  pebble.forEach(([x, z], i) => { E.set(r() * 3, r() * 3, r() * 3); Q.setFromEuler(E); const k = .5 + r() * 1.3; S.set(k, k * .55, k * (.7 + r() * .4)); P.set(x, .01, z); pebs.setMatrixAt(i, M.compose(P, Q, S)); pebs.setColorAt(i, C.setHSL(.08, .1 + r() * .08, .36 + r() * .12)); });
  pebs.receiveShadow = true; pebs.castShadow = true; ground.add(pebs);
  // 낙엽 몇 장 (감나무 잎 색)
  const leafGeo = new THREE.PlaneGeometry(.12, .07); leafGeo.rotateX(-Math.PI / 2);
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .8, side: THREE.DoubleSide }), 16); // 17차: 60장 → 16장
  for (let i = 0; i < 16; i++) { E.set((r() - .5) * .3, r() * 6.28, (r() - .5) * .3); Q.setFromEuler(E); S.set(1, 1, 1); P.set(YARD.minX + r() * (YARD.maxX - YARD.minX), .012, EAVE.minZ + r() * (YARD.maxZ - EAVE.minZ)); leaves.setMatrixAt(i, M.compose(P, Q, S)); leaves.setColorAt(i, C.set(['#9a6a3a', '#8a5a2e', '#a88a4a', '#7a6a3a'][i % 4])); }
  leaves.receiveShadow = true; ground.add(leaves);
}

// 놓을 수 있는 자리: 옅은 점선
function dashedRect(minX, maxX, minZ, maxZ, color, y = .012) {
  const g = new THREE.BufferGeometry().setFromPoints([[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ], [minX, minZ]].map(([x, z]) => new THREE.Vector3(x, y, z)));
  const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color, dashSize: .18, gapSize: .14, transparent: true, opacity: .55 }));
  l.computeLineDistances(); return l;
}
world.add(dashedRect(YARD.minX, YARD.maxX, YARD.minZ, YARD.maxZ, 0x7a5b34));

// 평상 위 이부자리와 소품 (요, 메밀 베개, 개킨 이불, 소반과 양은 주전자, 부채, 모기향)
const stoneMat0 = new THREE.MeshStandardMaterial({ color: '#9d978a', roughness: .95, flatShading: true });
function floralTex(bg, flower, leaf, seed = 1, n = 26) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < n; i++) {
    const x = r() * 256, y = r() * 256, s = 9 + r() * 8;
    g.fillStyle = leaf; g.beginPath(); g.ellipse(x + s * .9, y + s * .5, s * .55, s * .25, .6, 0, 7); g.fill();
    g.fillStyle = flower; for (let k = 0; k < 5; k++) { const a = k * 1.2566 + r() * .2; g.beginPath(); g.arc(x + Math.cos(a) * s * .5, y + Math.sin(a) * s * .5, s * .42, 0, 7); g.fill(); }
    g.fillStyle = '#ffd84d'; g.beginPath(); g.arc(x, y, s * .26, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function buildBedding(bench) {
  const top = PYEONGSANG.h, hx = PYEONGSANG.x;
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; bench.add(m); return m; };
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
  // 요: 흰 홑청 위에 분홍 꽃무늬 요. 머리(−x)부터 발끝 조금 너머까지 깔아요.
  const yoTex = floralTex('#f26d8b', '#fff4f0', '#3f9b6e', 7); yoTex.repeat.set(2.2, 1.6);
  const yoL = 1.3, yoW = .9, yoX = HALMAE_HEAD.x - hx - .28 + yoL / 2, yoZ = -.06;
  add(new THREE.BoxGeometry(yoL + .04, .035, yoW + .04), std('#fbf6ea'), yoX, top + .018, yoZ);
  const yo = add(new THREE.BoxGeometry(yoL, .05, yoW, 6, 1, 4), std('#ffffff', { map: yoTex }), yoX, top + .045, yoZ);
  { const p = yo.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const ex = Math.abs(p.getX(i)) / (yoL / 2), ez = Math.abs(p.getZ(i)) / (yoW / 2); p.setY(i, p.getY(i) - Math.max(0, Math.max(ex, ez) - .8) * .08); } yo.geometry.computeVertexNormals(); }
  const yoTop = top + .07;
  // 메밀 베개: 원통 + 양 끝 색 띠
  const px = HALMAE_HEAD.x - hx - .14, pz = 0;
  const pil = add(new THREE.CylinderGeometry(.075, .075, .36, 16), std('#efe3c2'), px, yoTop + .06, pz); pil.rotation.x = Math.PI / 2; pil.scale.set(1, 1, .78);
  for (const s of [-1, 1]) { const cap = add(new THREE.CylinderGeometry(.078, .078, .03, 16), std('#d23c3c'), px, yoTop + .06, pz + s * .17); cap.rotation.x = Math.PI / 2; cap.scale.set(1, 1, .78);
    const dot = add(new THREE.CylinderGeometry(.03, .03, .032, 10), std('#2f62c9'), px, yoTop + .06, pz + s * .171); dot.rotation.x = Math.PI / 2; }
  // 발치에 개켜 둔 이불 세 겹 (맨 위에 밀짚모자를 올려 둬요)
  const fold = [['#7fd1b9', 0], ['#f5c94a', .012], [null, -.01]];
  const qTex = floralTex('#3e6fd1', '#ffe9ef', '#f5c94a', 11, 18); qTex.repeat.set(1, 1);
  fold.forEach(([c, off], i) => add(new THREE.BoxGeometry(.46 - i * .02, .055, .4 - i * .015), c ? std(c) : std('#ffffff', { map: qTex }), .6 + off, top + .03 + i * .057, -.38 + off * .6, .05 * (i - 1)));
  // 소반 위 양은 주전자와 사발 두 개
  const tray = add(new THREE.CylinderGeometry(.19, .17, .03, 20), std('#8a4f24', { roughness: .6 }), .62, top + .015, .34);
  const gold = std('#e7c15a', { metalness: .65, roughness: .35 });
  const kx = .58, kz = .3, ky = top + .03;
  add(new THREE.CylinderGeometry(.055, .07, .11, 16), gold, kx, ky + .055, kz);
  add(new THREE.CylinderGeometry(.035, .05, .025, 16), gold, kx, ky + .12, kz);
  add(new THREE.SphereGeometry(.012, 8, 6), gold, kx, ky + .14, kz);
  const spout = add(new THREE.CylinderGeometry(.008, .014, .09, 8), gold, kx + .08, ky + .08, kz); spout.rotation.z = -.9;
  const handle = add(new THREE.TorusGeometry(.045, .006, 6, 16, Math.PI), gold, kx - .015, ky + .125, kz); handle.rotation.y = Math.PI / 2;
  for (const [cx, cz] of [[.72, .4], [.7, .24]]) add(new THREE.CylinderGeometry(.035, .024, .04, 14), std('#f6f2e6'), cx, ky + .02, cz);
  // 태극 부채 (빨강·파랑 반달)
  const fan = new THREE.Group(); fan.position.set(.08, yoTop - .015, .5); fan.rotation.y = -.5; bench.add(fan);
  for (const [c, a] of [['#d23c3c', 0], ['#2f62c9', Math.PI]]) { const h = new THREE.Mesh(new THREE.CircleGeometry(.11, 20, a, Math.PI), std(c, { side: THREE.DoubleSide })); h.rotation.x = -Math.PI / 2; h.position.y = .006; h.castShadow = true; fan.add(h); }
  const stick = new THREE.Mesh(new THREE.BoxGeometry(.16, .012, .022), std('#c99a5b')); stick.position.set(.17, .006, 0); fan.add(stick);
  // 모기향 (평상 앞쪽 왼 모서리)
  const mx = -.86, mz = .52;
  add(new THREE.CylinderGeometry(.075, .07, .012, 18), std('#9aa0a6', { metalness: .5, roughness: .4 }), mx, top + .006, mz);
  for (const r of [.018, .034, .05]) { const coil = add(new THREE.TorusGeometry(r, .006, 5, 22), std('#3f6b3a'), mx, top + .02, mz); coil.rotation.x = Math.PI / 2; }
}

// 평상
const wood = new THREE.MeshStandardMaterial({ color: '#a8743f', roughness: .75, map: SC.plankTex() });
const woodDark = new THREE.MeshStandardMaterial({ color: '#7a522b', roughness: .8, map: SC.plankTex() });
const bench = new THREE.Group(); bench.position.set(PYEONGSANG.x, 0, PYEONGSANG.z);
for (let i = 0; i < 9; i++) {
  const plank = new THREE.Mesh(new THREE.BoxGeometry(PYEONGSANG.hx * 2, .06, PYEONGSANG.hz * 2 / 9 - .012), i % 2 ? wood : woodDark.clone());
  if (!(i % 2)) plank.material.color.set('#b07c47');
  plank.position.set(0, PYEONGSANG.h - .03, -PYEONGSANG.hz + (i + .5) * PYEONGSANG.hz * 2 / 9); plank.castShadow = plank.receiveShadow = true; bench.add(plank);
}
const benchFrame = new THREE.Mesh(new THREE.BoxGeometry(PYEONGSANG.hx * 2 + .06, .1, PYEONGSANG.hz * 2 + .06), woodDark);
benchFrame.position.y = PYEONGSANG.h - .11; benchFrame.castShadow = true; bench.add(benchFrame);
for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(.1, PYEONGSANG.h - .1, .1), woodDark);
  leg.position.set(sx * (PYEONGSANG.hx - .08), (PYEONGSANG.h - .1) / 2, sz * (PYEONGSANG.hz - .08)); leg.castShadow = true; bench.add(leg);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, .05, 7), stoneMat0); // 다리 밑 받침돌
  foot.position.set(leg.position.x, .025, leg.position.z); foot.receiveShadow = true; bench.add(foot);
}
for (const sz of [-1, 1]) { // 다리 사이 가로대
  const rail = new THREE.Mesh(new THREE.BoxGeometry(PYEONGSANG.hx * 2 - .1, .05, .05), woodDark);
  rail.position.set(0, .14, sz * (PYEONGSANG.hz - .08)); bench.add(rail);
}
buildBedding(bench);
world.add(bench);

// 댓돌
const stoneMesh = SC.buildStep(STONE); stoneMesh.position.set(STONE.x, 0, STONE.z); world.add(stoneMesh); // 24차: 다듬은 화강암 댓돌

function label(text, color = '#2d2a22') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 80;
  const g = c.getContext('2d'); g.font = '700 40px "Apple SD Gothic Neo","Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = 'rgba(255,250,240,.95)'; g.strokeText(text, 128, 40); g.fillStyle = color; g.fillText(text, 128, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.25, .39, 1); s.renderOrder = 5;
  s.layers.set(1); // 얼굴 캠에는 안 보이게
  return s;
}
// 14차: 이름표(댓돌·감나무·소쿠리·고정 등)는 편집 중에만 보여요. 타이틀·지도·재생 중에는 숨겨서 마당이 깔끔해요.
const worldLabels = [];
const wl = l => (worldLabels.push(l), l);
const stoneLabel = wl(label('댓돌')); stoneLabel.position.set(STONE.x, .55, STONE.z + .2); world.add(stoneLabel);

// ── 고정 장애물 (감나무, 장작더미, 돌담) ──
const { leafMats, stoneMats } = SC; // 테마가 잎 색을 바꿔요
// 움직이지 않는 작은 메시 수백 개를 재질별로 한 덩어리로 합쳐 그리기 횟수를 줄여요.
function bakeStatic(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), buckets = new Map(), drop = [];
  group.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.material.transparent) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'uv' && o.material.map)) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(g); drop.push(o);
  });
  for (const o of drop) o.parent.remove(o);
  for (const [m, list] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(list), m);
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    list.forEach(g => g.dispose());
  }
  return group;
}
// 움직이지 않는 장식을 합쳐서 그리기 횟수를 줄이는 굽기예요.
// 그림(텍스처)이 없는 조각은 재질 색을 꼭짓점 색으로 옮겨서 재질 하나로 모아요. 그림이 있는 조각은 같은 재질끼리만 합쳐요.
// 22차 B안: 굽기에서도 재질마다 거칠기·금속성이 남게, 같은 값끼리만 한 재질로 모아요
const bakedMats = new Map();
function bakedMat(r, m) { const k = r.toFixed(2) + '|' + m.toFixed(2); if (!bakedMats.has(k)) bakedMats.set(k, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: m })); return bakedMats.get(k); }
function bakeTextured(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), buckets = new Map(), drop = [], col = new THREE.Color();
  group.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || o.material.transparent || !o.visible) return;
    const mat = o.material;
    const plain = mat.isMeshStandardMaterial && !mat.map && !mat.normalMap && !mat.alphaMap && !mat.emissiveMap && (mat.emissive?.getHex() ?? 0) === 0 && mat.side === THREE.FrontSide;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const keep = plain ? ['position', 'normal', 'color'] : ['position', 'normal', 'uv', 'color'];
    for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
    for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k];
    if (!g.attributes.normal || (plain && mat.flatShading)) g.computeVertexNormals(); // 꼭짓점이 안 겹치니 면마다 평평한 법선이 돼요
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (plain) {
      const n = g.attributes.position.count, c = new Float32Array(n * 3), src = mat.vertexColors && g.attributes.color;
      for (let i = 0; i < n; i++) { col.copy(mat.color); if (src) col.multiply(new THREE.Color(src.getX(i), src.getY(i), src.getZ(i))); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    const key = (plain ? 'vc' + mat.roughness.toFixed(2) + mat.metalness.toFixed(2) : mat.uuid) + '|' + Object.keys(g.attributes).sort().join(',') + '|' + o.castShadow;
    if (!buckets.has(key)) buckets.set(key, { m: plain ? bakedMat(mat.roughness, mat.metalness) : mat, cast: o.castShadow, list: [] });
    buckets.get(key).list.push(g); drop.push(o);
  });
  for (const o of drop) o.parent.remove(o);
  for (const { m, cast, list } of buckets.values()) {
    const merged = mergeGeometries(list); if (!merged) continue;
    const mesh = new THREE.Mesh(merged, m); mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh);
    list.forEach(g => g.dispose());
  }
  return group;
}
function shadowAll(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }
const { buildTree, buildWoodpile, buildStoneWall } = SC; // 24차: 배경 소품은 scenery.js에서 만들어요
// 11판 좌판 진열대: scenery.js buildCounter
// 14판 아치 선과 시장 아치
async function buildExit(z) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(YARD.maxX - YARD.minX, .12), new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: .75, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, .015, z); g.add(m);
  const l = wl(label('아치 선: 여기를 넘으면 밖', '#92400e')); l.position.set(-2.6, .4, z + .25); l.scale.multiplyScalar(.8); g.add(l);
  try {
    const mod = await import(`${A.assetBase()}sets/village-market/buildings/market-arch/market-arch.js`);
    const a = mod.createMarketArch({}); a.root.position.set(-.6, 0, YARD.maxZ + 3.4); a.root.scale.setScalar(.62); a.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(a.root); g.userData.arch = a;
  } catch (e) { console.warn('시장 아치를 못 불러왔어요', e); }
  return g;
}
// 12판 수레 길: 부스 둘레에 소품을 못 놓는 점선 원
function buildNoPlace(N) {
  const g = new THREE.Group(); g.position.set(N.x, 0, N.z);
  const m = new THREE.Mesh(new THREE.CircleGeometry(N.r, 40), new THREE.MeshBasicMaterial({ color: '#94a3b8', transparent: true, opacity: .16, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .012; g.add(m);
  for (let k = 0; k < 28; k += 2) { const a0 = k / 28 * Math.PI * 2, a1 = (k + 1) / 28 * Math.PI * 2; const seg = new THREE.Mesh(new THREE.RingGeometry(N.r - .04, N.r, 6, 1, a0, a1 - a0), new THREE.MeshBasicMaterial({ color: '#475569', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide })); seg.rotation.x = -Math.PI / 2; seg.position.y = .015; g.add(seg); }
  const l = wl(label('수레 길: 놓기 금지', '#475569')); l.position.set(.6, .35, N.r + .1); l.scale.multiplyScalar(.75); g.add(l);
  return g;
}
// 11판 신발 자리: 짚 멍석
function buildShoeSpot(S) {
  const g = new THREE.Group(); g.position.set(S.x, 0, S.z);
  g.add(SC.buildStrawMat(S.r));
  const ring = new THREE.Mesh(new THREE.RingGeometry(S.r - .03, S.r, 32), new THREE.MeshBasicMaterial({ color: '#2f6b4f', transparent: true, opacity: .7, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .03; g.add(ring);
  const l = wl(label('신발 자리', '#2f6b4f')); l.position.set(0, .45, .1); g.add(l);
  return g;
}
function buildObstacle(o) {
  let g;
  if (o.kind === 'tree') g = buildTree(Math.round(o.x * 10 + o.z * 3) + 5, .95);
  else if (o.kind === 'wood') g = buildWoodpile(o.axis);
  else if (o.kind === 'counter') g = SC.buildCounter(obstacleRect(o));
  else if (o.kind === 'crate') g = SC.buildCrate(obstacleRect(o));
  else { g = buildStoneWall(o.len || 2, .7, 9); if (o.axis === 'z') g.rotation.y = Math.PI / 2; }
  bakeStatic(g);
  g.position.set(o.x, 0, o.z);
  const name = { tree: '감나무', wood: '장작더미', wall: '돌담', counter: '좌판', crate: '사과 상자' }[o.kind];
  const l = wl(label(name, '#5b4a2e')); l.position.set(0, o.kind === 'tree' ? 2.9 : 1.15, 0); l.scale.multiplyScalar(.8); l.material.opacity = .85;
  if (g.rotation.y) l.position.set(0, l.position.y, 0);
  g.add(l);
  return g;
}

const hillNear = new THREE.MeshStandardMaterial({ color: '#7ea36a', roughness: 1, flatShading: true });
const hillFar = new THREE.MeshStandardMaterial({ color: '#8fa8a8', roughness: 1, flatShading: true });
// ── 마당 바깥 풍경 (돌담 울타리, 나무, 대숲, 산, K-3D 소품) ──
const scenery = new THREE.Group(); world.add(scenery);
{
  // 마당을 두르는 낮은 돌담과 대문 자리
  const W = 5.35, F = 4.45, B = -3.2;
  const seg = (x1, z1, x2, z2, seed) => { const len = Math.hypot(x2 - x1, z2 - z1); const w = buildStoneWall(len, .55, seed, .36); w.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2); w.rotation.y = -Math.atan2(z2 - z1, x2 - x1); scenery.add(w); };
  seg(-W, B, -W, F, 31); seg(W, B, W, F, 37);
  seg(-W, F, -1.0, F, 41); seg(1.0, F, W, F, 43);
  scenery.add(SC.buildGate(F)); // 대문 기둥과 열린 판자 대문
  // 바깥 감나무와 대숲
  for (const [x, z, s, seed] of [[-7.2, 2.4, 1.5, 1], [7.4, .6, 1.35, 2], [-7.8, -2.6, 1.2, 3], [7.8, 5.6, 1.1, 4], [-4.2, 6.8, 1.25, 6]]) { const t = buildTree(seed, s, seed !== 3); t.position.set(x, 0, z); scenery.add(t); }
  for (const [cx, cz, seed] of [[-6.8, -5.6, 2], [6.9, -5.2, 5]]) scenery.add(SC.buildBamboo(cx, cz, seed));
  // 바깥 길과 밭고랑
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 2.2), new THREE.MeshStandardMaterial({ color: '#cdb68c', roughness: 1 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, .004, 6.2); road.receiveShadow = true; scenery.add(road);
  for (const sx of [-1, 1]) scenery.add(SC.buildField(sx * 11, 8.5));
  // 먼 산 두 겹 (안개에 묻혀 거리감이 나요)
  for (const [x, z, sx, sy, m] of [[-14, -16, 9, 4.5, hillNear], [4, -18, 11, 5.5, hillNear], [18, -15, 8, 4, hillNear], [-24, -24, 12, 7, hillFar], [-2, -27, 14, 8, hillFar], [22, -25, 12, 7.5, hillFar], [-20, -6, 6, 3, hillNear], [20, -4, 6, 3, hillNear]]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m); h.scale.set(sx, sy, sx * .7); h.position.set(x, -.05, z); h.receiveShadow = true; scenery.add(h);
  }
  bakeStatic(scenery);
}
// K-3D-Asset 소품으로 마당 둘레를 채워요. 못 불러와도 게임은 그대로 돼요.
async function buildDecor() {
  const list = [
    ['tiller', 'createTiller', { proportions: 'metric' }, -6.6, 1.0, 1.9],
    ['handcart', 'createHandcart', {}, 6.5, 2.6, -2.3],
    ['walker-cart', 'createWalkerCart', { proportions: 'metric' }, 4.55, -2.5, -.4],
    ['yeontan-stove', 'createYeontanStove', {}, -4.6, -2.65, .3],
    ['kimchi', 'createKimchi', { proportions: 'metric' }, -6.4, -1.3, .8],
    ['hojokban', 'createHojokban', { proportions: 'metric' }, 6.4, -.9, -1.2],
  ];
  await Promise.all(list.map(async ([name, fn, opts, x, z, yaw]) => {
    try {
      const mod = await import(`${A.assetBase()}sets/country-yard/props/${name}/${name}.js`);
      const a = mod[fn]({ ...opts, idle: false });
      a.root.position.set(x, 0, z); a.root.rotation.y = yaw; shadowAll(a.root); decorGroup.add(a.root);
    } catch (e) { console.warn('장식 소품을 못 불러왔어요', name, e); }
  }));
  bakeTextured(decorGroup); decorGroup.visible = quality.level !== 'low' && sceneKind !== 'market';
}
// 25차: 마당을 나는 고추잠자리·나비는 K-3D-Asset 에셋을 써요. 못 불러오면 단순한 임시 모양으로 날아요.
async function loadCritters() {
  try {
    const [df, bf] = await Promise.all(['dragonfly', 'butterfly'].map(n => import(`${A.assetBase()}sets/country-yard/props/${n}/${n}.js`)));
    ambient.useCritters({ createDragonfly: df.createDragonfly, createButterfly: bf.createButterfly });
  } catch (e) { console.warn('잠자리·나비 에셋을 못 불러왔어요', e); }
}
// 해 질 녘 등불: 대문 가로등과 집 앞 백열등
const lamps = new THREE.Group(); scene.add(lamps);
{
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff2c4', emissive: '#ffcf7a', emissiveIntensity: 0 });
  scenery.add(bakeStatic(SC.buildLampPost(bulbMat))); // 나무 전봇대와 갓 전등
  const l1 = new THREE.PointLight('#ffb35c', 0, 9, 1.6); l1.position.set(5.5, 2.3, 4.7);
  const l2 = new THREE.PointLight('#ffc070', 0, 8, 1.6); l2.position.set(0, 2.4, -2.9);
  lamps.add(l1, l2); lamps.userData = { bulbMat, lights: [l1, l2] };
}

// 스테이지마다 달라지는 장식
const stageDeco = new THREE.Group(); scene.add(stageDeco);
function buildBasket(b) {
  const g = new THREE.Group(); g.position.set(b.x, 0, b.z);
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(b.r * (.55 + .45 * Math.sin(t * Math.PI / 2)), t * .22)); }
  const weave = canvasTexture(128, 64, (c, w, h) => { c.fillStyle = '#c9a463'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(110,80,40,.5)'; c.lineWidth = 2; for (let x = 0; x < w; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 6, h); c.stroke(); } for (let y = 0; y < h; y += 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, 1);
  weave.repeat.set(6, 1);
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshStandardMaterial({ map: weave, side: THREE.DoubleSide, roughness: .9 }));
  bowl.castShadow = bowl.receiveShadow = true; g.add(bowl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(b.r, .025, 6, 32), new THREE.MeshStandardMaterial({ color: '#8f6a35' }));
  rim.rotation.x = Math.PI / 2; rim.position.y = .22; g.add(rim);
  const l = wl(label('소쿠리')); l.position.set(0, .6, .3); g.add(l);
  return g;
}
function buildEave() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(EAVE.maxX - EAVE.minX, EAVE.maxZ - EAVE.minZ), new THREE.MeshBasicMaterial({ color: '#4f8fb8', transparent: true, opacity: .22, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set((EAVE.minX + EAVE.maxX) / 2, .015, (EAVE.minZ + EAVE.maxZ) / 2); g.add(m);
  g.add(dashedRect(EAVE.minX, EAVE.maxX, EAVE.minZ, EAVE.maxZ, 0x2f6d96, .02));
  const l = wl(label('처마 밑', '#1f4e6e')); l.position.set(EAVE.minX + .7, .5, EAVE.maxZ - .2); g.add(l);
  return g;
}

// 10판~: 파렛트(쌀자루 목표 자리)와 방앗간 진동 구역
function buildPallet(P) {
  const g = new THREE.Group(); g.position.set(P.x, 0, P.z);
  g.add(SC.buildPalletBody(P));
  g.add(dashedRect(-P.hx, P.hx, -P.hz, P.hz, 0x2f6b4f, .1));
  const l = wl(label('파렛트', '#2f6b4f')); l.position.set(0, .55, P.hz - .1); g.add(l);
  return g;
}
function buildMillZone(Z) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(Z.maxX - Z.minX, Z.maxZ - Z.minZ), new THREE.MeshBasicMaterial({ color: '#e8a33a', transparent: true, opacity: .14, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set((Z.minX + Z.maxX) / 2, .012, (Z.minZ + Z.maxZ) / 2); g.add(m); g.userData.plate = m;
  g.add(dashedRect(Z.minX, Z.maxX, Z.minZ, Z.maxZ, 0xb7791f, .02));
  const l = wl(label('쿵더쿵 울림', '#92400e')); l.position.set(Z.minX + .8, .45, Z.maxZ - .25); g.add(l);
  millZone = g;
  return g;
}
let millZone = null;
// 3장 읍내 장날 무대: 할매 집·돌담·댓돌 대신 방앗간과 좌판이 서요. 할매 평상 자리와 소리 규칙은 그대로예요.
const market = { group: new THREE.Group(), built: null, mill: null, stall: null };
market.group.visible = false; world.add(market.group);
async function buildMarket() {
  const load = async (name, fn, x, z, yaw, s = 1) => {
    const mod = await import(`${A.assetBase()}sets/village-market/buildings/${name}/${name}.js`);
    const a = mod[fn]({}); a.root.position.set(x, 0, z); a.root.rotation.y = yaw; a.root.scale.setScalar(s);
    a.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    market.group.add(a.root); return a;
  };
  try {
    [market.mill, market.stall] = await Promise.all([
      load('rice-mill', 'createRiceMill', -1.2, -4.6, 0),
      load('market-stall', 'createMarketStall', 4.9, -3.6, -.35),
    ]);
    const extra = await Promise.all([load('general-store', 'createGeneralStore', -7.4, -2.6, .55), load('barbershop', 'createBarbershop', 8.8, -.4, -1.35)].map(p => p.catch(() => null)));
    market.extra = extra.filter(Boolean);
    market.group.add(bakeStatic(SC.buildMarketDressing())); // 장터 둘레 풍경(충돌 없음)
  } catch (e) { console.warn('장터 건물을 못 불러왔어요', e); }
}
async function setScene(kind) {
  const isMarket = kind === 'market'; sceneKind = kind;
  if (isMarket && !market.built) market.built = buildMarket();
  if (isMarket) await market.built;
  market.group.visible = isMarket;
  if (house) house.root.visible = !isMarket;
  scenery.visible = !isMarket; stoneMesh.visible = !isMarket;
  if (isMarket) world.remove(stoneLabel); else world.add(stoneLabel); // 이름표는 편집 중에 다시 켜지므로 아예 떼어 내요
  decorGroup.visible = !isMarket && quality.level !== 'low';
  // 22차 A안: 장터 건물은 마당보다 넓게 서 있어서 그림자 범위를 넓혀요
  const ext = isMarket ? 12.5 : 9;
  if (sun.shadow.camera.right !== ext) { Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix(); }
}
function updateMarket(dt) {
  if (!market.group.visible) return;
  for (const a of [market.mill, market.stall, ...(market.extra || [])]) a?.update?.(dt);
  if (millZone?.userData.plate) { const on = sim && millStart(stage?.mill, sim.t) != null; millZone.userData.plate.material.opacity = on ? .3 + .12 * Math.sin(performance.now() / 90) : .14; }
}

// 집 (K-3D-Asset Set 02 할머니집)
let house = null;
async function buildHouse() {
  try {
    const mod = await A.loadHouseModule();
    house = mod.createGrandmaHouse({});
    house.root.position.set(0, 0, -4.75);
    house.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    world.add(house.root);
    // 게임에서는 집이 통째로 움직이지 않아요. 흔들리는 처마 소품과 굴뚝 연기만 남기고 나머지는 합쳐서 그려요.
    const motion = house.root.getObjectByName('motion');
    if (motion) for (const part of motion.children) if (!['eavesProps', 'chimney'].includes(part.name)) bakeTextured(part);
  } catch (e) { console.warn('집 에셋을 못 불러왔어요', e); }
}

// ── 할매 ──
const halmaes = {};
let halmae = null;
async function getHalmae(variant) {
  if (halmaes[variant]) return halmaes[variant];
  const mod = await A.loadHalmaeModule();
  const h = await mod.createHalmae({ variant, onSfx: name => audio.sfx(name) });
  h.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  // 말풍선은 3D 스프라이트 대신 크고 또렷한 화면 말풍선(DOM)으로 보여 줘요.
  h.parts.speech.userData.draw = () => {};
  h.parts.speech.visible = false;
  h.say = (text, angry) => showBubble(text, angry);
  halmaes[variant] = h;
  return h;
}
// ── 할매 말풍선 (화면 위 DOM) ──
const bubble = { el: null, text: '', angry: false, t: 0 };
function showBubble(text, angry = false) {
  const el = bubble.el ??= $('bubble');
  bubble.text = text || '';
  if (!bubble.text) { el.classList.remove('on'); return; }
  el.querySelector('p').textContent = bubble.text;
  if (!/^드르렁/.test(bubble.text)) audio.sfx(angry ? 'grumble' : 'mumble');
  el.classList.toggle('angry', !!angry);
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  bubble.t = 0;
  placeBubble();
}
const headV = new THREE.Vector3();
function placeBubble() {
  const el = bubble.el; if (!el || !bubble.text || !halmae) return;
  el.style.visibility = cut.on && cut.shot === 'ots' ? 'hidden' : ''; // 어깨너머 컷씬에서는 아래 대사 띠로 보여 줘요
  halmae.bones.head.getWorldPosition(headV); headV.y += .35;
  headV.project(camera);
  const x = (headV.x + 1) / 2 * innerWidth, y = (1 - headV.y) / 2 * innerHeight;
  const bw = el.offsetWidth, bh = el.offsetHeight;
  const left = Math.max(8, Math.min(innerWidth - bw - 8, x - bw * .72));
  let top = Math.max(hudInset.top + 4, Math.min(innerHeight - hudInset.bottom - bh - 8, y - bh - 18));
  // 15차: 위쪽 안내 칸·게이지 칸과 겹치면 그 아래로 내려요(작은 휴대폰에서 말풍선이 안내를 덮었어요)
  for (const id of ['brief', 'meters-box']) {
    const r = (id === 'brief' ? $('brief') : document.querySelector('#hud .meters'))?.getBoundingClientRect();
    if (r && r.width && left < r.right && left + bw > r.left && top < r.bottom && top + bh > r.top) top = Math.min(innerHeight - bh - 8, r.bottom + 6);
  }
  el.style.transform = `translate(${left}px, ${top}px)`;
  el.style.setProperty('--tail', `${Math.max(18, Math.min(bw - 18, x - left))}px`);
}

function layHalmae(h) {
  h.root.position.set(0, 0, 0); h.root.rotation.set(0, 0, 0);
  h.nap(); h.update(1 / 60); h.root.updateMatrixWorld(true);
  const head = h.bones.head.getWorldPosition(new THREE.Vector3());
  const hips = h.bones.hips.getWorldPosition(new THREE.Vector3());
  // 머리가 평상 왼쪽(−x)으로 가도록 돌려요.
  const ang = Math.atan2(head.z - hips.z, head.x - hips.x);
  h.root.rotation.y = ang - Math.PI; // 머리→엉덩이 벡터를 −x 쪽으로
  h.root.updateMatrixWorld(true);
  const head2 = h.bones.head.getWorldPosition(new THREE.Vector3());
  h.root.position.set(HALMAE_HEAD.x - head2.x + .05, PYEONGSANG.h + .055, HALMAE_HEAD.z - head2.z); // 요 두께만큼 올려요
  h.nap();
  flinch.base = { y: h.root.position.y, rx: h.root.rotation.x }; flinch.y = flinch.vy = flinch.r = flinch.vr = 0;
  // 벗어 둔 밀짚모자는 발치에 개킨 이불 위에 올려 둬요 (깰 때 여기서 머리로 날아가요).
  const restAt = (obj, x, y, z) => { if (!obj || !obj.userData.rest) return; const w = new THREE.Vector3(x, y, z); obj.position.copy(obj.parent.worldToLocal(w.clone())); obj.userData.rest.w.copy(w); };
  if (h.parts.hat) { // 머리에 쓸 때와 같은 크기로 맞춰요
    const hs = h.bones.head.getWorldScale(new THREE.Vector3()).x, ps = h.parts.hat.parent.getWorldScale(new THREE.Vector3()).x;
    h.parts.hat.scale.setScalar(hs / ps * .75); h.parts.hat.rotation.set(0, .5, 0);
  }
  restAt(h.parts.hat, PYEONGSANG.x + .6, PYEONGSANG.h + .2, PYEONGSANG.z - .38);
}

// ── 소품 배치 ──
let stage = null, mode = 'idle'; // idle | edit | play | result
let items = []; // {pl, fixed, group, asset, overlay, pick}
let sim = null, speed = 1, simAcc = 0, playStart = 0;
const pickables = [];
const ghostMat = new THREE.MeshBasicMaterial({ color: '#16a34a', transparent: true, opacity: .35, depthWrite: false });
const badMat = new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: .4, depthWrite: false });

function unlockedTypes(stageId) {
  const out = [];
  for (const s of STAGES) if (s.id <= stageId) out.push(...s.unlock);
  return PROP_ORDER.filter(t => out.includes(t));
}

function overlayFor(type, pl) {
  // 편집할 때 소품이 하는 일을 바닥에 보여 줘요.
  const g = new THREE.Group();
  const add = (geo, color, opacity = .2) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = .02; m.renderOrder = 2; g.add(m); return m; };
  const R = type === 'fan' ? TUNE.fanPower[pl?.power || 2].range : TUNE.windRange, half = Math.acos(TUNE.windCos);
  switch (type) {
    case 'fan': {
      if (pl && pl.opt === 'swing') { add(new THREE.CircleGeometry(R, 40, -Math.PI / 2 - half - Math.PI / 4, (half + Math.PI / 4) * 2), '#38bdf8', .13); add(new THREE.CircleGeometry(R, 24, -Math.PI / 2 - half, half * 2), '#38bdf8', .14); }
      else add(new THREE.CircleGeometry(R, 24, -Math.PI / 2 - half, half * 2), '#38bdf8', .22);
      break;
    }
    case 'speaker': add(new THREE.RingGeometry(TUNE.waveRadius - .04, TUNE.waveRadius, 64), '#f97316', .5); break;
    case 'jangdok': if (pl?.opt === 'empty') { const l = label('빈 독 · 우웅~', '#92400e'); l.scale.multiplyScalar(.7); l.position.set(0, 1.35, 0); g.add(l); } break;
    case 'dog': { // 누렁이 앞마당(물건을 무는 곳)과 던지는 쪽
      const r = add(new THREE.RingGeometry(TUNE.dogReach - .05, TUNE.dogReach, 36), '#b45309', .6); r.position.set(.33, .02, TUNE.dogFront);
      const a = add(new THREE.PlaneGeometry(.1, 1.2), '#b45309', .45); a.position.set(.33, .02, TUNE.dogFront + .95);
      const tip = add(new THREE.CircleGeometry(.16, 3), '#b45309', .6); tip.rotation.z = Math.PI / 2; tip.position.set(.33, .02, TUNE.dogFront + 1.6);
      const l = label('물어서 휙', '#92400e'); l.scale.multiplyScalar(.7); l.position.set(.33, .45, TUNE.dogFront + 1.2); g.add(l);
      break;
    }
    case 'popper': { const [lx, lz] = [.05, .1]; const r = add(new THREE.RingGeometry(TUNE.blastRadius - .04, TUNE.blastRadius, 64), '#ef4444', .5); r.position.set(lx, .02, lz); break; }
    case 'gomusin': { const a = add(new THREE.PlaneGeometry(.12, TUNE.hopForward * .9), '#a855f7', .45); a.position.set(0, .02, TUNE.hopForward * .45 + .2); const tip = add(new THREE.CircleGeometry(.16, 3), '#a855f7', .55); tip.rotation.z = Math.PI / 2; tip.position.set(0, .02, TUNE.hopForward + .2); break; }
    case 'hojokban': { // 튕겨 올리는 방향: 보는 쪽으로 솟는 화살표
      const a = add(new THREE.PlaneGeometry(.12, .8), '#16a34a', .45); a.position.set(0, .02, .55);
      const tip = add(new THREE.CircleGeometry(.17, 3), '#16a34a', .6); tip.rotation.z = Math.PI / 2; tip.position.set(0, .02, .98);
      const up = new THREE.Mesh(new THREE.ConeGeometry(.08, .22, 10), new THREE.MeshBasicMaterial({ color: '#16a34a', transparent: true, opacity: .6 })); up.position.set(0, .62, 0); g.add(up);
      break;
    }
    case 'cart': { // 손잡이 끝 물건이 날아가는 쪽
      const a = add(new THREE.PlaneGeometry(.1, .9), '#ea580c', .5); a.position.set(0, .02, TUNE.cartHandle + .55);
      const tip = add(new THREE.CircleGeometry(.16, 3), '#ea580c', .6); tip.rotation.z = Math.PI / 2; tip.position.set(0, .02, TUNE.cartHandle + 1.05);
      const r = add(new THREE.RingGeometry(TUNE.flingReach - .05, TUNE.flingReach, 32), '#ea580c', .55); r.position.set(0, .02, TUNE.cartHandle);
      const l = label('날아가는 쪽', '#c2410c'); l.scale.multiplyScalar(.7); l.position.set(0, .5, TUNE.cartHandle + .9); g.add(l);
      break;
    }
    case 'tiller': { const len = TUNE.tillerSpeed * TUNE.tillerTime; const m = new THREE.Mesh(new THREE.PlaneGeometry(.14, len), new THREE.MeshBasicMaterial({ color: '#c2410c', transparent: true, opacity: .45, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(0, .03, .8 + len / 2); g.add(m); const tip = new THREE.Mesh(new THREE.ConeGeometry(.16, .3, 3), m.material); tip.rotation.x = Math.PI / 2; tip.position.set(0, .03, .8 + len + .1); g.add(tip); break; } // 시동이 걸리면 밀고 가는 거리
    case 'lever': { // 얹는 자리(앞 끝)에서 날아가는 쪽, 떨굼 자리(뒤 끝) 표시
      const a = add(new THREE.PlaneGeometry(.1, .9), '#c2410c', .5); a.position.set(0, .02, 1.25);
      const tip = add(new THREE.CircleGeometry(.16, 3), '#c2410c', .6); tip.rotation.z = Math.PI / 2; tip.position.set(0, .02, 1.75);
      const l = label('날아가는 쪽', '#c2410c'); l.scale.multiplyScalar(.7); l.position.set(0, .5, 1.45); g.add(l);
      const d = label('떨굼 자리', '#9f1239'); d.scale.multiplyScalar(.62); d.position.set(0, .7, -.6); g.add(d);
      const o = label({ mid: '받침 가운데', long: '받침 떨굼 쪽', short: '받침 얹는 쪽' }[pl?.opt || 'mid'], '#6b4f1d'); o.scale.multiplyScalar(.55); o.position.set(0, .62, TUNE.leverPivot[pl?.opt] ?? 0); g.add(o);
      break;
    }
    case 'cooker': { const c = new THREE.Mesh(new THREE.CylinderGeometry(TUNE.steamRadius, TUNE.steamRadius, TUNE.steamTop, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide })); c.position.y = TUNE.steamTop / 2 + .35; g.add(c); break; }
  }
  return g;
}

// 11판 감: 주황 공에 꼭지 4장
function makeGamAsset(hang = false) {
  const root = new THREE.Group();
  const fruit = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 12), new THREE.MeshStandardMaterial({ color: hang ? '#e8551a' : '#f07a1a', roughness: .45 }));
  fruit.scale.y = .82; fruit.castShadow = true; root.add(fruit);
  const calyx = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, .012, 4), new THREE.MeshStandardMaterial({ color: '#4d6b2a', roughness: .8 }));
  calyx.position.y = .058; root.add(calyx);
  let stem = null;
  if (hang) { // 15·16판 홍시: 감나무 가지에 매달린 꼭지와 잎. 떨어지면 꼭지는 가지에 남아요(숨김)
    stem = new THREE.Group(); root.add(stem);
    const bark = new THREE.MeshStandardMaterial({ color: '#5b4128', roughness: .9 }), leaf = new THREE.MeshStandardMaterial({ color: '#4f7a2c', roughness: .7 });
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(.008, .012, .34, 6), bark); twig.position.y = .23; stem.add(twig);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(.022, .03, .9, 7), bark); branch.rotation.z = Math.PI / 2 - .25; branch.position.set(-.38, .44, 0); stem.add(branch);
    for (const [x, y, z, r] of [[-.06, .38, .05, .6], [.07, .42, -.04, -.5], [-.3, .5, .06, .9], [-.55, .56, -.05, -.8], [-.15, .47, -.08, .2]]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), leaf); l.scale.set(1.1, .25, .55); l.position.set(x, y, z); l.rotation.set(.3, r, .4); stem.add(l);
    }
  }
  return { root, parts: { fruit, stem }, update() {}, playGag() {}, dispose() { root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } };
}
// 4장 널뛰기 널: 볏짚 받침 위 나무 널판. 받침 위치(opt)를 바꾸면 받침과 널이 같이 옮겨요.
// 그림의 기울기는 연출이에요(판정은 sim.js의 평평한 널판).
function makeLeverAsset(pl) {
  const root = new THREE.Group();
  const top = PROPS.lever.top;
  const wood = new THREE.MeshStandardMaterial({ color: '#c08e55', roughness: .85 });
  const grain = new THREE.MeshStandardMaterial({ color: '#94673a', roughness: .9 });
  const straw = new THREE.MeshStandardMaterial({ color: '#d8b55c', roughness: 1 });
  const rope = new THREE.MeshStandardMaterial({ color: '#7a5726', roughness: 1 });
  const fulcrum = new THREE.Group(); root.add(fulcrum);
  const bundle = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .46, 16), straw); bundle.rotation.z = Math.PI / 2; bundle.position.y = .15; fulcrum.add(bundle);
  for (const x of [-.14, .14]) { const b = new THREE.Mesh(new THREE.TorusGeometry(.152, .014, 6, 18), rope); b.rotation.y = Math.PI / 2; b.position.set(x, .15, 0); fulcrum.add(b); }
  for (const x of [-.23, .23]) { const e = new THREE.Mesh(new THREE.CircleGeometry(.15, 16), new THREE.MeshStandardMaterial({ color: '#b8923f', roughness: 1, side: THREE.DoubleSide })); e.rotation.y = Math.PI / 2; e.position.set(x, .15, 0); fulcrum.add(e); }
  const tilt = new THREE.Group(); tilt.position.y = top - .025; root.add(tilt);
  const board = new THREE.Group(); tilt.add(board);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(.34, .05, 1.56), wood); board.add(plank);
  for (const x of [-.1, .02, .12]) { const g = new THREE.Mesh(new THREE.BoxGeometry(.012, .052, 1.5), grain); g.position.x = x; board.add(g); }
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .014, 18), new THREE.MeshStandardMaterial({ color: '#efd795', roughness: 1 })); seat.position.set(0, .032, .6); board.add(seat);
  const mark = new THREE.Mesh(new THREE.RingGeometry(.08, .13, 24), new THREE.MeshBasicMaterial({ color: '#d6342c', side: THREE.DoubleSide })); mark.rotation.x = -Math.PI / 2; mark.position.set(0, .027, -.6); board.add(mark);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(.035, 16), mark.material); dot.rotation.x = -Math.PI / 2; dot.position.set(0, .027, -.6); board.add(dot);
  function setPivot(opt) { const p = TUNE.leverPivot[opt] ?? 0; fulcrum.position.z = p; tilt.position.z = p; board.position.z = -p; }
  setPivot(pl?.opt);
  let gag = -1, amp = 0;
  return {
    root, parts: { tilt, fulcrum }, setPivot,
    update(dt) { if (gag < 0) return; gag += dt; tilt.rotation.x = -amp * Math.exp(-3.2 * gag) * Math.cos(9 * gag); if (gag > 2) { gag = -1; tilt.rotation.x = 0; } },
    playGag(k = 1) { gag = 0; amp = Math.min(.42, .22 + .05 * k); },
    reset() { gag = -1; tilt.rotation.x = 0; },
    dispose() { root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); },
  };
}
// 10판 쌀자루: 삼베 자루에 붉은 글씨 띠를 두른 모양이에요.
function makeSackAsset() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const cloth = new THREE.MeshStandardMaterial({ color: '#e9dcb8', roughness: 1 });
  const g = new THREE.CapsuleGeometry(.2, .26, 6, 12); g.rotateZ(Math.PI / 2); g.scale(1, 1.05, 1);
  const m = new THREE.Mesh(g, cloth); m.position.y = .22; m.scale.set(1, .98, 1.02); body.add(m);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.212, .212, .12, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#b5482f', roughness: .9, side: THREE.DoubleSide }));
  band.rotation.z = Math.PI / 2; band.position.y = .22; body.add(band);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(.07, .018, 6, 12), new THREE.MeshStandardMaterial({ color: '#8b6b3a' })); tie.rotation.y = Math.PI / 2; tie.position.set(.38, .24, 0); body.add(tie);
  let gag = -1;
  return { root, parts: { body }, update(dt) { if (gag < 0) return; gag += dt; const k = Math.max(0, 1 - gag / .6); body.scale.set(1 + .08 * k * Math.sin(gag * 30), 1 - .08 * k * Math.sin(gag * 30), 1); if (k === 0) gag = -1; }, playGag() { gag = 0; }, dispose() { root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } };
}
// 에셋 저장소에 없는 소품(철대문)은 여기서 간단히 만들어요.
function makeGateAsset() {
  const root = new THREE.Group(), door = new THREE.Group(); root.add(door);
  const iron = new THREE.MeshStandardMaterial({ color: '#3d6763', roughness: .55, metalness: .45 });
  const rust = new THREE.MeshStandardMaterial({ color: '#7a4a2e', roughness: .8, metalness: .3 });
  const stone = new THREE.MeshStandardMaterial({ color: '#a8a196', roughness: .95 });
  const box = (g, w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  for (const x of [-1.07, 1.07]) { box(root, .26, 1.9, .3, stone, x, .95, 0); box(root, .34, .08, .38, stone, x, 1.94, 0); }
  box(door, 1.86, .07, .06, iron, 0, .12, 0); box(door, 1.86, .07, .06, iron, 0, 1.5, 0); box(door, 1.86, .05, .05, iron, 0, .8, 0);
  for (let i = 0; i < 15; i++) box(door, .03, 1.38, .03, i % 5 === 2 ? rust : iron, -.88 + i * .1257, .81, 0);
  box(door, .05, 1.45, .07, iron, 0, .81, 0);
  const plate = box(door, .5, .32, .04, iron, -.45, .8, .03); plate.material = iron;
  let gag = -1;
  return { root, parts: { door }, update(dt) { if (gag < 0) return; gag += dt; const k = Math.max(0, 1 - gag / .8); door.position.z = Math.sin(gag * 48) * .05 * k; door.rotation.z = Math.sin(gag * 37) * .012 * k; if (k === 0) gag = -1; }, playGag() { gag = 0; }, dispose() { root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } };
}
async function makeItem(pl, fixed, rig = false) {
  const def = PROPS[pl.type];
  const asset = def.proc ? (pl.type === 'sack' ? makeSackAsset() : pl.type === 'gam' ? makeGamAsset(!!pl.hang) : pl.type === 'lever' ? makeLeverAsset(pl) : makeGateAsset()) : await A.createPropAsset(pl.type);
  if (def.yaw) asset.root.rotation.y += def.yaw; // 에셋이 보는 쪽을 게임의 앞쪽(+z)에 맞춰요
  asset.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const group = new THREE.Group();
  const inner = new THREE.Group(); inner.add(asset.root); group.add(inner);
  if (def.scale) inner.scale.setScalar(def.scale);
  if (pl.type === 'mompe') asset.idleEnabled = true; // 빨래는 바람에 살랑여요
  const it = { pl, fixed, group, inner, asset, def };
  paintTree(group);
  // 뻥튀기 발판
  if (pl.type === 'popper') {
    const pedal = new THREE.Group(); pedal.position.set(-.3, 0, .82);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .42), new THREE.MeshStandardMaterial({ color: '#d6342c', roughness: .6 }));
    plate.position.y = .03; plate.castShadow = plate.receiveShadow = true; pedal.add(plate);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(.5, .052, .08), new THREE.MeshStandardMaterial({ color: '#f5c542' }));
    stripe.position.y = .031; pedal.add(stripe);
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .55, 8), new THREE.MeshStandardMaterial({ color: '#333', metalness: .6, roughness: .4 }));
    lever.position.set(0, .3, -.18); lever.rotation.x = -.5; pedal.add(lever);
    const l = label('발판', '#9f1239'); l.position.set(0, .45, .25); l.scale.multiplyScalar(.8); pedal.add(l);
    group.add(pedal); it.pedal = pedal;
  }
  // 고른 상태를 알 수 있는 테두리
  const fp = def.footprint;
  const ringGeo = new THREE.RingGeometry(.32, .38, 32);
  it.ring = new THREE.Group();
  for (const [lx, lz, r] of fp) { const m = new THREE.Mesh(new THREE.RingGeometry(r * .92, r * .92 + .06, 32), ghostMat); m.rotation.x = -Math.PI / 2; m.position.set(lx, .025, lz); it.ring.add(m); }
  ringGeo.dispose();
  it.ring.visible = false; group.add(it.ring);
  it.overlay = overlayFor(pl.type, pl); group.add(it.overlay);
  { const rr = Math.max(...fp.map(([lx, lz, r]) => Math.hypot(lx, lz) + r)); it.blob = blob(0, 0, rr * 2.3, rr * 2.3, .5); it.blobR = rr; } // 소품 밑 접촉 그늘
  if (def.throwable && !fixed) { it.arc = new THREE.Group(); it.overlay.add(it.arc); updateArc(it); }
  // 고르기 쉬운 투명 상자
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  it.pick = new THREE.Mesh(new THREE.BoxGeometry(Math.max(size.x, .5), Math.max(size.y, .4), Math.max(size.z, .5)), new THREE.MeshBasicMaterial({ visible: false }));
  it.pick.position.copy(ctr); it.pick.userData.item = it; group.add(it.pick);
  if (fixed || rig) {
    const pin = wl(label(rig ? '철수 장치' : '고정', rig ? '#9a3412' : '#6b6352')); pin.scale.multiplyScalar(.75); pin.position.set(0, size.y + .25, 0); pin.material.opacity = .8; group.add(pin); it.pin = pin;
  }
  scene.add(group);
  applyPose(it);
  return it;
}
// 던지기 궤적 미리보기 (점선 포물선과 떨어지는 자리)
const arcMat = new THREE.LineDashedMaterial({ color: '#ea580c', dashSize: .12, gapSize: .08, transparent: true, opacity: .9, depthTest: false });
const POWER_NAMES = ['끔', '약', '중', '강', '위에서 툭'];
function updateArc(it) {
  if (!it.arc) return;
  for (const c of [...it.arc.children]) { it.arc.remove(c); if (c.isSprite) { c.material.map.dispose(); c.material.dispose(); } else c.geometry.dispose(); }
  const p = it.pl.throwPower | 0;
  if (!p) return;
  if (p === 4) { // 위에서 툭: 들고 있는 자리에서 곧장 아래로
    const h = TUNE.dropHeight;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -.08, 0), new THREE.Vector3(0, -h + .03, 0)]), arcMat); line.computeLineDistances(); line.renderOrder = 4; it.arc.add(line);
    const mark = new THREE.Mesh(new THREE.RingGeometry(.12, .18, 24), new THREE.MeshBasicMaterial({ color: '#ea580c', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
    mark.rotation.x = -Math.PI / 2; mark.position.set(0, -h + .03 - (it.pl.y || 0), 0); it.arc.add(mark);
    const tl = label(`${it.pl.throwAt || 0}초 툭!`, '#c2410c'); tl.scale.multiplyScalar(.7); tl.position.set(0, .32, 0); it.arc.add(tl);
    return;
  }
  const vh = TUNE.throwSpeed[p], vy = TUNE.throwUp, g = 9.81;
  const pts = [];
  for (let t = 0; t < 2; t += .02) { const y = .12 + vy * t - g * t * t / 2; pts.push(new THREE.Vector3(0, Math.max(0, y) + .02, vh * t)); if (y < 0) break; }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), arcMat); line.computeLineDistances(); line.renderOrder = 4; it.arc.add(line);
  const end = pts[pts.length - 1];
  const mark = new THREE.Mesh(new THREE.RingGeometry(.14, .2, 24), new THREE.MeshBasicMaterial({ color: '#ea580c', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
  mark.rotation.x = -Math.PI / 2; mark.position.set(0, .03, end.z); it.arc.add(mark);
  const tl = label(`${it.pl.throwAt || 0}초 휙!`, '#c2410c'); tl.scale.multiplyScalar(.7); tl.position.set(0, .45, end.z); it.arc.add(tl);
}
function handsUsed(except) { return items.filter(i => i !== except && !i.fixed && (i.pl.throwPower | 0) > 0).length; }

function applyPose(it) {
  const { pl } = it;
  it.group.position.set(pl.x, (pl.y || 0) + ((pl.throwPower | 0) === 4 ? TUNE.dropHeight : 0), pl.z); // 위에서 툭: 소년이 높이 들고 있어요
  it.group.rotation.set(0, yawOf(pl.rot), 0);
  if (it.tipRider) { const [tx, tz] = toWorld(pl, 0, TUNE.cartHandle); it.tipRider.pl.x = +tx.toFixed(3); it.tipRider.pl.z = +tz.toFixed(3); applyPose(it.tipRider); } // 리어카 손잡이 끝 물건은 같이 움직여요
  if (it === selected) placeGizmo(it);
}
// ── 8판 "1수": 소품 1개 놓기, 또는 철수 장치 1개 옮기기·돌리기 ──
function rigMoved(i) {
  if (i.riderOf) { const [tx, tz] = toWorld(i.riderOf.pl, 0, TUNE.cartHandle); return Math.hypot(i.pl.x - tx, i.pl.z - tz) > .01; }
  return Math.hypot(i.pl.x - i.home.x, i.pl.z - i.home.z) > .01 || i.pl.rot !== i.home.rot;
}
function movesUsed() { return items.filter(i => !i.fixed && !i.rig).length + items.filter(i => i.rig && rigMoved(i)).length; }
function costUsed() { return items.filter(i => !i.fixed && !i.rig).reduce((n, i) => n + (PRICES[i.pl.type] || 0), 0); } // 12판 엽전
const overMoves = () => (stage?.moves != null && movesUsed() > stage.moves) || (stage?.budget != null && costUsed() > stage.budget);
function movesToast() { if (stage?.budget != null) { toast(`엽전이 모자라요. 이 판은 ${stage.budget}냥까지 쓸 수 있어요`, 2400); audio.sfx('fail'); return; } toast(`이 판은 ${stage.moves}수만 쓸 수 있어요. 바꾼 걸 되돌리거나 "처음대로"를 눌러요`, 2400); audio.sfx('fail'); }
// ── 쌓기: 받침(호족반, 장독, 밥솥) 위에 작은 물건(고무신, 도시락, 놋주발, 밥솥)을 올려요 ──
// 받침 자리: 보통은 받침 한가운데, 널뛰기 널은 앞 끝(얹는 자리)이에요.
function seatOf(pl) { const sv = PROPS[pl.type].seat; if (!sv) return [pl.x, pl.z]; const [x, z] = toWorld(pl, sv[0], sv[1]); return [+x.toFixed(3), +z.toFixed(3)]; }
function seatRider(b, r) { const [x, z] = seatOf(b.pl); r.pl.x = x; r.pl.z = z; applyPose(r); }
function baseUnder(it, x, z) {
  if (!it.def.stackable || (it.pl.throwPower | 0) === 4) return null;
  let best = null, bd = TUNE.stackRadius;
  for (const b of items) {
    if (b === it || !b.def.top || (b.pl.y || 0) > 0) continue;
    const [sx, sz] = seatOf(b.pl), d = Math.hypot(sx - x, sz - z);
    if (d < bd && !items.some(o => o !== it && o !== b && (o.pl.y || 0) > 0 && Math.hypot(o.pl.x - sx, o.pl.z - sz) < .05)) { best = b; bd = d; }
  }
  return best;
}
const ridersOf = b => { if (!b.def.top) return []; const [sx, sz] = seatOf(b.pl); return items.filter(o => o !== b && (o.pl.y || 0) > 0 && Math.hypot(o.pl.x - sx, o.pl.z - sz) < .05); };
const stackedPair = (a, b) => { const [up, dn] = (a.y || 0) > 0 ? [a, b] : [b, a]; if (!((up.y || 0) > 0 && !(dn.y || 0) && PROPS[dn.type].top)) return false; const [sx, sz] = seatOf(dn); return Math.hypot(up.x - sx, up.z - sz) < .05; };
// 위에서 툭 하는 물건은 공중에 있어서 바닥 소품과 겹쳐도 돼요.
const heldUp = pl => (pl.throwPower | 0) === 4;
function removeItem(it) {
  for (const r of ridersOf(it)) { r.pl.y = 0; applyPose(r); }
  scene.remove(it.group);
  if (it.blob) { world.remove(it.blob); it.blob.material.dispose(); it.blob.geometry.dispose(); }
  if (it.flyer) scene.remove(it.flyer);
  it.asset.dispose?.();
  items = items.filter(x => x !== it);
}

// 겹침 검사
function footprintCircles(pl) {
  return PROPS[pl.type].footprint.map(([lx, lz, r]) => { const [x, z] = toWorld(pl, lx, lz); return [x, z, r]; });
}
function staticBlocks() {
  const b = [[PYEONGSANG.x, PYEONGSANG.z, PYEONGSANG.hx + .1, PYEONGSANG.hz + .1], [STONE.x, STONE.z, STONE.hx + .05, STONE.hz + .05]];
  if (stage?.basket) b.push([stage.basket.x, stage.basket.z, stage.basket.r, stage.basket.r]);
  for (const o of stage?.obstacles || []) { const r = obstacleRect(o); b.push([o.x, o.z, r.hx + .05, r.hz + .05]); }
  for (const bd of stage?.buildings || []) b.push([bd.x, bd.z, .3, .3]);
  return b;
}
function canPlace(pl, ignore) {
  for (const [x, z, r] of footprintCircles(pl)) {
    if (x - r < YARD.minX - .3 || x + r > YARD.maxX + .3 || z < YARD.minZ - .15 || z > YARD.maxZ + .1) return false;
    if (stage?.noPlace && Math.hypot(x - stage.noPlace.x, z - stage.noPlace.z) < stage.noPlace.r + r * .5) return false;
    if (heldUp(pl)) continue; // 들고 있는 물건은 마당 안이기만 하면 돼요
    for (const [bx, bz, hx, hz] of staticBlocks()) if (Math.abs(x - bx) < hx + r * .8 && Math.abs(z - bz) < hz + r * .8) return false;
    for (const it of items) {
      if (it === ignore || it === ignore?.tipRider || heldUp(it.pl) || stackedPair(pl, it.pl) || (drag?.riders || []).includes(it)) continue;
      for (const [ox, oz, or] of footprintCircles(it.pl)) if (Math.hypot(x - ox, z - oz) < (r + or) * .82) return false;
    }
  }
  return true;
}

// ── 스테이지 시작 ──
async function loadStage(id) {
  clearTip();
  clearDiag(); diag = null;
  stopPlay(true);
  for (const it of [...items]) removeItem(it);
  stage = STAGES.find(s => s.id === id);
  stageDeco.clear();
  for (const v of buildingVis) { scene.remove(v.stream); v.stream.geometry.dispose(); }
  // 7판: 판을 열 때마다 정답 그릇이 바뀌어요. 같은 판 안에서 되감아도 그대로예요.
  if (stage.goal === 'whisper') { const q = params.get('code'); stage.code = q && /^\d{3}$/.test(q) ? [...q].map(Number) : [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 9)); }
  if (stage.answers) { stage.answer = params.get('answer') && stage.answers.includes(params.get('answer')) ? params.get('answer') : stage.answers[Math.floor(Math.random() * stage.answers.length)]; }
  if (stage.basket) stageDeco.add(buildBasket(stage.basket));
  if (stage.goal === 'eave') stageDeco.add(buildEave());
  await setScene(stage.scene || 'yard');
  if (stage.pallet) stageDeco.add(buildPallet(stage.pallet));
  if (stage.shoe) stageDeco.add(buildShoeSpot(stage.shoe));
  if (stage.noPlace) stageDeco.add(buildNoPlace(stage.noPlace));
  if (stage.exitZ != null) stageDeco.add(await buildExit(stage.exitZ));
  if (stage.mill?.zone) stageDeco.add(buildMillZone(stage.mill.zone));
  for (const o of stage.obstacles || []) stageDeco.add(buildObstacle(o));
  buildingVis.length = 0;
  for (const [i, bd] of (stage.buildings || []).entries()) { const v = await buildBuilding(bd, i); buildingVis.push(v); stageDeco.add(v.group); }
  setTime(stage.time || (stage.sunset ? 'dusk' : 'noon'));
  setWind(stage);
  paintTree(scene); // 22차 B안: 판에 새로 생긴 재질까지 질감 덧칠
  for (const f of stage.fixtures) {
    const it = await makeItem({ ...f, fixed: !f.rig }, !f.rig, !!f.rig);
    if (f.rig) { it.rig = true; it.home = { x: f.x, z: f.z, rot: f.rot }; }
    items.push(it);
  }
  for (const c of items.filter(i => i.rig && i.pl.type === 'cart')) { // 손잡이 끝에 놓인 물건은 리어카를 따라가요
    const [tx, tz] = toWorld(c.pl, 0, TUNE.cartHandle);
    c.tipRider = items.find(o => o !== c && Math.hypot(o.pl.x - tx, o.pl.z - tz) < .2) || null;
    if (c.tipRider) c.tipRider.riderOf = c;
  }
  // 판에 새로 들어오면 늘 빈 마당에서 시작해요. 배치는 같은 판 안(재생·되감기)에서만 남아요.
  const saved = null;
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('gw-layout-')) localStorage.removeItem(k); } catch { /* 무시 */ }
  if (params.has('solution')) {
    const { SOLUTIONS } = await import('../tools/solutions.js');
    const sol = SOLUTIONS[id]?.[+params.get('solution') || 0];
    if (sol) for (const p of sol.props) items.push(await makeItem({ opt: 'on', ...p }, false));
    if (sol?.fix) for (const [k, v] of Object.entries(sol.fix)) { Object.assign(items[k].pl, v); applyPose(items[k]); }
    if (sol?.answer) stage.answer = sol.answer;
  } else if (saved) {
    let hands = 0;
    for (const p of saved) if (unlockedTypes(id).includes(p.type)) {
      if (p.throwPower) { if (hands >= (stage.hands || 0)) { p.throwPower = 0; p.throwAt = 0; } else hands++; }
      items.push(await makeItem(p, false));
    }
    for (const p of saved) if (p.rigIdx != null && items[p.rigIdx]?.rig) { Object.assign(items[p.rigIdx].pl, { x: p.x, z: p.z, rot: p.rot }); applyPose(items[p.rigIdx]); }
  }
  layHalmae(halmae);
  setMosqMarker();
  mode = 'edit';
  renderHud();
  playStageIntro(); startClues();
  audio.startBgm(90); audio.setTempo(90); audio.duckBgm(false); audio.setAmbience(stage.sunset ? 'dusk' : 'day');
}
// ── 고정 건물 장치 (작두펌프) ──
const buildingVis = [];
async function buildBuilding(bd, i) {
  const def = BUILDINGS[bd.kind];
  const mod = await import(`${A.assetBase()}sets/village-market/buildings/${def.asset}/${def.asset}.js`);
  const asset = mod[def.fn]({});
  for (const k of def.hide || []) if (asset.parts?.[k]) asset.parts[k].visible = false;
  asset.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const group = new THREE.Group(), inner = new THREE.Group();
  asset.root.position.set(...def.offset); inner.add(asset.root); group.add(inner);
  group.position.set(bd.x, 0, bd.z); group.rotation.y = yawOf(bd.rot);
  const [hx, hy, hz] = def.handle, [sx, sy, sz] = def.spout;
  const [hwx, hwz] = toWorld(bd, hx, hz), [swx, swz] = toWorld(bd, sx, sz), [dx, dz] = DIRS[bd.rot];
  const v = { id: 'b' + i, bd, def, asset, group, inner, handleAt: { x: hwx, z: hwz }, spout: new THREE.Vector3(swx, sy, swz), target: new THREE.Vector3(swx + dx * TUNE.waterReach, 0, swz + dz * TUNE.waterReach) };
  // 편집 안내: 손잡이 끝 표시와 물이 떨어지는 자리
  v.overlay = new THREE.Group(); group.add(v.overlay);
  const tag = label('손잡이 끝', '#1e3a8a'); tag.scale.multiplyScalar(.7); tag.position.set(hx, hy + .45, hz); v.overlay.add(tag);
  const hm = new THREE.Mesh(new THREE.RingGeometry(.16, .22, 24), new THREE.MeshBasicMaterial({ color: '#3b82f6', transparent: true, opacity: .8, depthTest: false, side: THREE.DoubleSide }));
  hm.rotation.x = -Math.PI / 2; hm.position.set(hx, hy + .12, hz); hm.renderOrder = 5; v.overlay.add(hm);
  const ring = new THREE.Mesh(new THREE.RingGeometry(TUNE.waterRadius - .05, TUNE.waterRadius, 40), new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(sx, .03, sz + TUNE.waterReach); v.overlay.add(ring);
  // 물줄기: 주둥이에서 떨어지는 자리까지 포물선 관
  const mid = v.spout.clone().lerp(v.target, .5); mid.y = sy + .35;
  const curve = new THREE.QuadraticBezierCurve3(v.spout.clone(), mid, v.target.clone().setY(.05));
  v.stream = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, .07, 10, false), new THREE.MeshStandardMaterial({ color: '#2f9be0', transparent: true, opacity: .85, roughness: .1, metalness: 0, emissive: '#1d6fa5', emissiveIntensity: .45 }));
  v.stream.visible = false; scene.add(v.stream); v.curve = curve;
  return v;
}
function resetBuildings() { for (const v of buildingVis) { v.stream.visible = false; v.flowEnd = 0; v.overlay.visible = true; } }
function saveLayout() { /* 판을 나가면 초기화해요(11차). 이전 판의 배치를 기억하지 않아요. */ }
function saveLayoutOld() {
  const rigs = items.filter(i => i.rig && rigMoved(i)).map(i => ({ rigIdx: items.indexOf(i), x: +i.pl.x.toFixed(3), z: +i.pl.z.toFixed(3), rot: i.pl.rot }));
  const list = items.filter(i => !i.fixed && !i.rig).map(i => ({ type: i.pl.type, x: +i.pl.x.toFixed(3), z: +i.pl.z.toFixed(3), y: i.pl.y || 0, power: i.pl.power, rot: i.pl.rot, opt: i.pl.opt, throwPower: i.pl.throwPower || 0, throwAt: i.pl.throwAt || 0 }));
  try { localStorage.setItem('gw-layout-' + stage.id, JSON.stringify([...list, ...rigs])); } catch { /* 무시 */ }
}
// ── 색 테마 (컬러칩) ──
let theme = THEMES[params.get('theme')] ? params.get('theme') : THEMES[save.theme] ? save.theme : DEFAULT_THEME;
let sunsetOn = false;
function applyTheme(name) {
  theme = THEMES[name] ? name : DEFAULT_THEME;
  const T = THEMES[theme], root = document.documentElement.style;
  for (const [k, v] of Object.entries(T.ui)) root.setProperty('--' + k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', T.ui.page);
  SKY.day = { tex: skyTexture(...T.scene.sky), fog: T.scene.fog, cols: T.scene.sky };
  grass.material.color.set(T.scene.grass); dirt.material.color.set(T.scene.dirt);
  hillNear.color.set(T.scene.hills[0]); hillFar.color.set(T.scene.hills[1]);
  leafMats.forEach((m, i) => m.color.set(T.scene.leaves[i]));
  setTime(timeOfDay);
}
// 시간대: 아침(낮은 해, 서늘한 빛), 한낮, 오후(금빛 긴 그림자), 흐림(소나기 전), 해 질 녘. 판마다 stage.time으로 정해요.
const TIMES = {
  morning: { sky: ['#a9d4f0', '#e4f0ee', '#fff3dc'], fog: '#e6eee6', sun: ['#fff0d8', .9], pos: [-9, 4.6, 7], hemi: ['#e8f1ff', '#9c8a62', 1.05], fill: '#d6e4ff', exp: 1.04 },
  noon: null,
  afternoon: { sky: ['#8fb8e0', '#f2cfa0', '#ffc98a'], fog: '#f0cfa4', sun: ['#ffb060', 1.12], pos: [9, 4.2, 5], hemi: ['#ffd9a8', '#7a5a38', .72], fill: '#a8b6ff', exp: 1.0 },
  cloudy: { sky: ['#7a8596', '#aab3bc', '#cacdc8'], fog: '#bcc2c1', sun: ['#e4ecf4', .55], pos: [-4, 9, 4], hemi: ['#d8e0ea', '#76766c', 1.35], fill: '#bccadf', exp: 1.0 }, // 17차: 흐린 날이 너무 어두웠어요
};
let timeOfDay = 'noon';
function setTime(time) {
  timeOfDay = time; sunsetOn = time === 'dusk';
  const on = sunsetOn, T = THEMES[theme].scene, P = TIMES[time];
  const sky = on ? SKY.dusk : P ? (P.look ??= { tex: skyTexture(...P.sky), fog: P.fog, cols: P.sky }) : SKY.day;
  scene.background = sky.tex; scene.fog.color.set(sky.fog);
  sun.color.set(on ? '#ff7a3a' : P ? P.sun[0] : T.sun[0]); sun.intensity = (on ? 2.3 : P ? T.sun[1] * P.sun[1] : T.sun[1]) * LIGHT_K.sun;
  renderer.toneMappingExposure = on ? .92 : P ? T.exposure * P.exp : T.exposure;
  sun.position.set(...(on ? [-10, 3.6, 2] : P ? P.pos : [-6, 8, 6]));
  hemi.color.set(on ? '#c98a8a' : P ? P.hemi[0] : T.hemi[0]); hemi.groundColor.set(on ? '#4a3a5e' : P ? P.hemi[1] : T.hemi[1]); hemi.intensity = (on ? .5 : P ? T.hemi[2] * P.hemi[2] : T.hemi[2]) * (time === 'cloudy' ? LIGHT_K.hemiCloudy : LIGHT_K.hemi); // 흐린 날은 하늘빛이 주인공이라 덜 줄여요(17차: 너무 어두웠어요)
  scene.environment = skyEnv(sky.cols[0], sky.cols[1], '#' + hemi.groundColor.getHexString(), sun.position); scene.environmentIntensity = LIGHT_K.env;
  fill.color.set(on ? '#8f8cd8' : P ? P.fill : T.fill);
  lamps.userData.lights.forEach(l => { l.intensity = on ? 7 : 0; });
  lamps.userData.bulbMat.emissiveIntensity = on ? 2.5 : 0;
  ambient.setTime(time);
  document.body.dataset.time = time; // 화면 전체 색 보정(CSS)도 시간대를 따라가요
}

// ── HUD ──
function clueLines() { const c = CLUES[stage.answer], k = stage.answers.indexOf(stage.answer); return [[0, 1, 2], [1, 0, 2], [2, 1, 0]][k].map(i => c[i]); }
// 7판: 고르는 동안 할매가 잠꼬대 단서를 한 줄씩 중얼거려요.
let clueTimer = 0;
function startClues() {
  clearInterval(clueTimer);
  if (!stage.answer || !CLUES[stage.answer]) return;
  let i = 0;
  clueTimer = setInterval(() => { if (mode === 'edit' && !cut.on && halmae && stage.answer) halmae.say(clueLines()[i++ % 3], false); }, 4200);
}
// 아래 서랍 높이를 CSS 변수로 알려 줘요. 소품 고르기 알약이 서랍 바로 위에 붙어요(해상도마다 서랍 높이가 달라요).
{ const bot = document.querySelector('#hud .bottom'); if (bot && 'ResizeObserver' in window) new ResizeObserver(() => document.documentElement.style.setProperty('--bottom-h', Math.round(bot.getBoundingClientRect().height) + 'px')).observe(bot); }
const touchUI = matchMedia('(pointer: coarse)').matches;
function renderHud() {
  $('stage-name').textContent = `${stage.id}. ${stage.name}`;
  { const gs = $('gauge-star'), on = stage.star3?.kind === 'maxGauge'; gs.classList.toggle('hidden', !on); if (on) gs.style.left = stage.star3.below + '%'; } // 15차 B5: 별 3개 기준선
  $('stage-brief').textContent = stage.brief;
  $('stage-learn').textContent = touchUI ? stage.learn.replace('휠이나 ', '') : stage.learn;
  if (stage.answer && CLUES[stage.answer]) { // 잠꼬대 단서 3줄. 맞는 줄이 늘 첫째가 되지 않게 섞어요.
    $('stage-learn').innerHTML = '<b>할매 잠꼬대</b><br>' + clueLines().map(t => '“' + t + '”').join('<br>');
  }
  $('stage-hint').textContent = stage.hint;
  $('stage-hint').classList.add('hidden');
  $('clear').textContent = stage.moves != null ? '처음대로' : '비우기';
  $('brief').classList.toggle('keep-learn', !!stage.answer);
  renderScore(0);
  $('hint-btn').textContent = '힌트 보기';
  renderDrawer();
  renderTimeline();
  updateMeters();
  updatePlayButton();
  selectItem(null);
  briefFirstVisit();
  tutStart();
  $('hint-btn').classList.toggle('pulse', (failCount[stage.id] || 0) >= 2);
  requestAnimationFrame(resize);
}
// 9판 악보 칸
const NOTE_NAMES = { clang: '깡', bell: '따르릉', ting: '쨍', song: '노래' };
function renderScore(idx, done = false) {
  const el = $('score');
  el.classList.toggle('hidden', !stage.melody);
  if (!stage.melody) return;
  el.innerHTML = stage.melody.map((n, i) => `<span class="${i < idx ? 'on' : ''}">${NOTE_NAMES[n]}</span>`).join('');
  el.classList.toggle('done', done);
}
function renderDrawer() {
  const d = $('drawer'); d.innerHTML = '';
  for (const type of unlockedTypes(stage.id)) {
    const c = document.createElement('div');
    c.className = 'card' + (stage.unlock.includes(type) ? ' new' : '');
    c.dataset.type = type; c.title = PROPS[type].name;
    c.innerHTML = `<img alt="" src="${A.thumbUrl(type)}"><span>${PROPS[type].name}</span>${stage.budget != null ? `<b class="price">${PRICES[type] || 0}냥</b>` : ''}`;
    c.addEventListener('pointerdown', e => startDrawerDrag(e, type));
    c.addEventListener('pointerenter', e => showTip(e, type));
    c.addEventListener('pointerleave', hideTip);
    d.appendChild(c);
  }
  const locked = PROP_ORDER.filter(t => !unlockedTypes(stage.id).includes(t)).length;
  // 15차 B6: 앞 3판은 서랍 빈칸에 "놓기 → 돌리기 → 재생" 3단계를 보여 주고, 한 단계씩 체크해요.
  if (stage.id <= 3) { const s = document.createElement('ol'); s.className = 'drawer-steps'; s.id = 'drawer-steps'; s.innerHTML = '<li data-k="place">누르거나 끌어서 놓기</li><li data-k="rot">⟳ 버튼으로 돌리기</li><li data-k="play">▶ 재생으로 확인</li>'; d.appendChild(s); }
  else if (locked) { const s = document.createElement('div'); s.className = 'drawer-empty'; s.textContent = `다음 판에서 소품 ${locked}종이 더 열려요`; d.appendChild(s); }
  stepsDone.rot = stepsDone.play = false; syncSteps();
}
const stepsDone = { rot: false, play: false };
function syncSteps() {
  const ol = document.getElementById('drawer-steps'); if (!ol || !stage) return;
  const done = { place: items.some(i => !i.fixed && !i.rig), rot: stepsDone.rot, play: stepsDone.play };
  for (const li of ol.children) li.classList.toggle('done', !!done[li.dataset.k]);
}
function gaugeInfo(g) {
  if (g >= 99.95) return ['깸!', 'var(--g3)'];
  if (g >= 90) return ['버럭 직전', 'var(--g3)'];
  if (g >= 60) return ['짜증', 'var(--g2)'];
  if (g >= 30) return ['뒤척임', 'var(--g1)'];
  return ['깊은 잠', 'var(--g0)'];
}
// 마커는 판을 열 때 한 번만 만들어요. 재생·되감기 모두 물리 시계(sim.t)를 따라가요.
const rail = document.createElement('div');
rail.id = 'event-rail';
rail.className = 'hidden';
rail.setAttribute('role', 'img');
document.querySelector('#hud .meters').appendChild(rail);
let timeline = [], schedule = '';
function renderTimeline() {
  rail.replaceChildren();
  timeline = stageTimeline(stage);
  rail.classList.toggle('hidden', !timeline.length);
  schedule = timeline.map(({ label, at, end }) => `${label} ${at}${end != null ? '–' + end : ''}초`).join(' · ');
  rail.setAttribute('aria-label', '예정 시각: ' + schedule);
  for (const event of timeline) {
    const mark = document.createElement('i');
    mark.style.left = event.at / stage.limit * 100 + '%';
    if (event.end != null) {
      mark.className = 'interval';
      mark.style.width = (event.end - event.at) / stage.limit * 100 + '%';
    }
    event.mark = mark;
    rail.appendChild(mark);
  }
}
function updateMeters() {
  syncSteps();
  if (mode === 'edit') $('play').classList.toggle('wait', !!stage && nothingPlaced());
  const g = sim ? sim.gauge : stage.startGauge || 0, t = sim ? sim.t : 0;
  $('gauge-num').textContent = Math.round(g);
  const [st, col] = gaugeInfo(g);
  $('gauge-fill').style.width = g + '%'; $('gauge-fill').style.background = col;
  $('gauge-state').textContent = st; $('gauge-state').style.color = col;
  $('chain').textContent = `연쇄 ${sim ? sim.chain.length : 0}`;
  const hc = $('hands-chip');
  hc.classList.toggle('hidden', !stage.hands);
  hc.innerHTML = `${UI.hand} 손 ${handsUsed()} / ${stage.hands || 0}`;
  const mc = $('moves-chip');
  mc.classList.toggle('hidden', stage.moves == null && stage.budget == null);
  if (stage.budget != null) { const u = costUsed(); mc.classList.remove('hidden'); mc.textContent = `엽전 ${u} / ${stage.budget}냥`; mc.classList.toggle('full', u >= stage.budget); }
  if (stage.moves != null) { const u = movesUsed(); mc.textContent = `수 ${u} / ${stage.moves}`; mc.classList.toggle('full', u >= stage.moves); }
  setGaugeFace(g);
  $('timer').textContent = `${t.toFixed(1)} / ${stage.limit}초`;
  const ev = $('event-chip');
  let txt = '';
  if (stage.broadcastAt) txt = t < stage.broadcastAt ? `방송까지 ${(stage.broadcastAt - t).toFixed(1)}초` : '방송 중!';
  if (stage.rainAt) txt = `소나기까지 ${Math.max(0, stage.rainAt - t).toFixed(1)}초`;
  if (stage.boilAt) txt = sim?.doused ? '불 꺼짐!' : t < stage.boilAt ? `주전자 끓기까지 ${(stage.boilAt - t).toFixed(1)}초` : '삐이익!';
  if (stage.goal === 'whisper') { const w = sim?.whispered; txt = w != null ? (sim.result ? '번호 다 들음' : `다시 재우기 ${Math.max(0, w + TUNE.whisperWindow - t).toFixed(1)}초`) : `잠꼬대 ${sim?.whisperShown || 0} / 3`; }
  if (stage.ringAt != null) txt = sim?.offHookAt != null ? '수화기 내림!' : t < stage.ringAt ? `전화벨까지 ${(stage.ringAt - t).toFixed(1)}초` : '따르르릉!';
  const on = millStart(stage.mill, t);
  ev.classList.toggle('mill-on', on != null);
  if (stage.mill) {
    const next = stage.mill.at.find(a => a > t);
    const millText = on != null ? `쿵더쿵 중! ${(on + stage.mill.len - t).toFixed(1)}초 남음`
      : next != null ? `쿵더쿵까지 ${(next - t).toFixed(1)}초` : '방앗간 쉬는 중';
    txt = txt ? txt + ' · ' + millText : millText;
  }
  const hasCooker = items.some(i => i.pl.type === 'cooker');
  if (!txt && hasCooker) txt = t < TUNE.steamDelay ? `밥솥 김까지 ${(TUNE.steamDelay - t).toFixed(1)}초` : '';
  if (timeline.length) {
    if (!sim) txt = schedule;
    rail.style.setProperty('--now', Math.min(100, t / stage.limit * 100) + '%');
    for (const { kind, mark } of timeline) mark.classList.toggle('hidden', prevented(kind, sim));
  }
  ev.textContent = txt; ev.classList.toggle('hidden', !txt);
}
function updatePlayButton() {
  const b = $('play');
  b.textContent = mode === 'play' ? '■ 멈춤·되감기' : '▶ 재생';
  b.classList.toggle('wait', mode !== 'play' && !!stage && nothingPlaced());
  b.classList.toggle('stop', mode === 'play');
}
let toastTimer = 0;
function toast(msg, ms = 1400) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}
function showTip(e, type) {
  if (e.pointerType === 'touch') return;
  const d = PROPS[type], tip = $('tip');
  tip.innerHTML = `<b>${d.name}</b><br>받으면: ${d.input}<br>하는 일: ${d.output}<br>소음 ${d.noise}`;
  tip.classList.remove('hidden');
  const r = e.currentTarget.getBoundingClientRect();
  tip.style.left = Math.min(innerWidth - 250, Math.max(8, r.left)) + 'px';
  tip.style.top = Math.max(8, r.top - 110) + 'px';
}
function hideTip() { $('tip').classList.add('hidden'); }

// ── 고르기·돌리기 ──
let selected = null;
// 회전 손잡이: 고른 소품 둘레의 고리와 손잡이 공을 끌면 45도씩 딸깍 맞춰 돌아요(드래그 회전).
const gizmo = new THREE.Group(); gizmo.visible = false; gizmo.renderOrder = 8; scene.add(gizmo);
{
  const m = (geo, color, o = .9) => { const x = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); x.renderOrder = 8; return x; };
  const ring = m(new THREE.RingGeometry(.9, 1.05, 64), '#ffffff', .9); ring.rotation.x = -Math.PI / 2; gizmo.add(ring);
  const glow = m(new THREE.RingGeometry(.9, 1.06, 64), '#ffd23f', .0); glow.rotation.x = -Math.PI / 2; gizmo.add(glow); gizmo.userData.glow = glow;
  for (let i = 0; i < 8; i++) { const t = m(new THREE.CircleGeometry(.07, 12), '#2d2a22', .7); t.rotation.x = -Math.PI / 2; t.position.set(Math.sin(i * Math.PI / 4), 0, Math.cos(i * Math.PI / 4)); gizmo.add(t); }
  const arc = m(new THREE.RingGeometry(.94, 1.02, 24, 1, Math.PI / 2 - .35, .7), '#ffd23f', .95); arc.rotation.x = -Math.PI / 2; gizmo.add(arc);
  const knob = new THREE.Group(); knob.position.set(0, 0, 1); gizmo.add(knob); gizmo.userData.knob = knob;
  const kb = m(new THREE.CircleGeometry(.22, 24), '#ffd23f', 1); kb.rotation.x = -Math.PI / 2; knob.add(kb);
  const kr = m(new THREE.RingGeometry(.22, .27, 24), '#7a4a00', 1); kr.rotation.x = -Math.PI / 2; knob.add(kr);
  for (const sgn of [-1, 1]) { const a = m(new THREE.CircleGeometry(.07, 3), '#7a4a00', 1); a.rotation.x = -Math.PI / 2; a.rotation.z = sgn > 0 ? 0 : Math.PI; a.position.set(sgn * .07, .002, 0); knob.add(a); }
}
const gizmoR = it => Math.max(.7, (it.blobR || .3) + .35);
function placeGizmo(it) {
  if (!it) return;
  gizmo.position.set(it.pl.x, (it.pl.y || 0) + .035, it.pl.z);
  gizmo.scale.setScalar(gizmoR(it)); gizmo.rotation.y = yawOf(it.pl.rot);
}
let rotDrag = null;
function nearGizmo(x, y) {
  if (!selected || mode !== 'edit' || !gizmo.visible) return false;
  const p = groundAt(x, y); if (!p) return false;
  const d = Math.hypot(p.x - selected.pl.x, p.z - selected.pl.z), R = gizmoR(selected);
  return Math.abs(d - R) < .22;
}
function rotDragMove(x, y) {
  stepsDone.rot = true;
  const p = groundAt(x, y); if (!p || !selected) return;
  const ang = Math.atan2(p.x - selected.pl.x, p.z - selected.pl.z);
  const r = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
  if (r === selected.pl.rot) return;
  const old = selected.pl.rot; selected.pl.rot = r;
  if (!canPlace(selected.pl, selected)) { selected.pl.rot = old; return; }
  applyPose(selected);
  if (overMoves()) { selected.pl.rot = old; applyPose(selected); if (!rotDragMove.warned) { rotDragMove.warned = true; movesToast(); setTimeout(() => { rotDragMove.warned = false; }, 2500); } return; }
  audio.sfx('rotate'); kick(selected, 0, 1.2); updateMeters();
}
function selectItem(it) {
  if (it && !it.fixed) briefPlaced(); // 소품을 고르면 펼친 안내를 접어 소품 도구와 안 겹치게 해요
  if (selected) selected.ring.visible = false;
  selected = it && !it.fixed ? it : null;
  const tools = $('select-tools');
  if (!it || mode !== 'edit') { tools.classList.add('hidden'); return; }
  const d = it.def;
  $('sel-name').textContent = d.name + (it.fixed ? ' (고정)' : it.rig ? ' (철수 장치)' : '');
  $('sel-info').textContent = `받으면: ${d.input}. 하는 일: ${d.output}. 소음 ${d.noise}.`;
  $('select-tools').classList.remove('info-open'); $('sel-info-btn').setAttribute('aria-pressed', false);
  for (const id of ['rot-left', 'rot-right']) $(id).classList.toggle('hidden', !!it.fixed);
  $('sel-remove').classList.toggle('hidden', !!(it.fixed || it.rig));
  const opt = $('opt-toggle');
  if (d.options && !it.fixed && !it.rig) { opt.classList.remove('hidden'); opt.textContent = (d.options.find(o => o[0] === (it.pl.opt || d.options[0][0])) || d.options[0])[1] + ' ⇄'; }
  else opt.classList.add('hidden');
  const isFan = it.pl.type === 'fan' && !it.fixed && !it.rig;
  $('fan-power').classList.toggle('hidden', !isFan);
  if (isFan) { const pw = it.pl.power || 2; $('fan-power').innerHTML = `바람 <b>${WIND_NAMES[pw]}</b> <i class="pw">${'▮'.repeat(pw)}${'▯'.repeat(3 - pw)}</i>`; }
  const canThrow = d.throwable && !it.fixed && !it.rig;
  $('throw-power').classList.toggle('hidden', !canThrow);
  $('throw-time').classList.toggle('hidden', !canThrow || !(it.pl.throwPower | 0));
  if (canThrow) {
    $('throw-power').innerHTML = `${UI.hand} 던지기: ${POWER_NAMES[it.pl.throwPower | 0]}`;
    $('throw-power').setAttribute('aria-pressed', (it.pl.throwPower | 0) > 0);
    $('throw-time').textContent = `⏱ ${it.pl.throwAt || 0}초에`;
    if ((it.pl.throwPower | 0) === 4) $('throw-power').innerHTML = `${UI.hand} 위에서 툭`;
  }
  tools.classList.remove('hidden');
  if (selected) { selected.ring.visible = true; placeGizmo(selected); }
}
function rotateSelected(dir) {
  if (!selected || mode !== 'edit') return;
  const pl = selected.pl, old = pl.rot, rs = ridersOf(selected);
  pl.rot = (pl.rot + dir + 8) % 8;
  for (const r of rs) seatRider(selected, r); // 널 끝에 얹은 물건은 같이 돌아요
  const undo = () => { pl.rot = old; applyPose(selected); for (const r of rs) seatRider(selected, r); };
  if (!canPlace(pl, selected) || rs.some(r => !canPlace(r.pl, r))) { undo(); toast('돌릴 자리가 없어요'); return; }
  applyPose(selected);
  if (overMoves()) { undo(); movesToast(); return; }
  audio.sfx('rotate'); stepsDone.rot = true; saveLayout(); updateMeters();
}
$('rot-left').onclick = () => rotateSelected(1);
$('rot-right').onclick = () => rotateSelected(-1);
$('sel-remove').onclick = () => { if (selected && !selected.rig) { removeItem(selected); audio.sfx('remove'); selectItem(null); saveLayout(); } };
$('throw-power').onclick = () => {
  if (!selected) return;
  const pl = selected.pl, next = ((pl.throwPower | 0) + 1) % 5; // 끔 → 약 → 중 → 강 → 위에서 툭
  if (next > 0 && !(pl.throwPower | 0) && handsUsed(selected) >= (stage.hands || 0)) {
    toast(stage.hands ? `이 판은 손으로 ${stage.hands}번만 던질 수 있어요` : '이 판에서는 던질 수 없어요', 1800);
    audio.sfx('fail'); return;
  }
  const wasHeld = heldUp(pl);
  if (next === 4) { pl.y = 0; for (const r of ridersOf(selected)) { r.pl.y = 0; if (!freeSpot(r)) removeItem(r); applyPose(r); } } // 들어 올리면 받침에서 떼고 위에 얹힌 건 내려놔요
  pl.throwPower = next; if (!next) pl.throwAt = 0;
  if (wasHeld && !next) { pl.y = 0; if (!canPlace(pl, selected)) { freeSpot(selected); toast('내려놓을 자리가 없어서 빈자리로 옮겼어요'); } }
  applyPose(selected);
  updateArc(selected); selectItem(selected); updateMeters(); audio.sfx('click'); saveLayout();
};
$('throw-time').onclick = () => {
  if (!selected) return;
  const ts = TUNE.throwTimes, pl = selected.pl;
  pl.throwAt = ts[(ts.indexOf(pl.throwAt || 0) + 1) % ts.length];
  updateArc(selected); selectItem(selected); audio.sfx('click'); saveLayout();
};
const WIND_NAMES = ['', '약', '중', '강'];
$('fan-power').onclick = () => {
  if (!selected || selected.pl.type !== 'fan') return;
  selected.pl.power = (selected.pl.power || 2) % 3 + 1;
  const vis = selected.overlay.visible; selected.overlay.parent.remove(selected.overlay); selected.overlay = overlayFor('fan', selected.pl); selected.overlay.visible = vis; selected.group.add(selected.overlay);
  kick(selected, .6 * selected.pl.power, 1); selectItem(selected); audio.sfx('rotate'); saveLayout();
};
$('opt-toggle').onclick = () => {
  if (!selected) return;
  const opts = selected.def.options, cur = selected.pl.opt || opts[0][0];
  selected.pl.opt = opts[(opts.findIndex(o => o[0] === cur) + 1) % opts.length][0];
  if (selected.pl.type === 'lever') selected.asset.setPivot(selected.pl.opt);
  if (selected.pl.type === 'fan' || selected.pl.type === 'jangdok' || selected.pl.type === 'lever') { const vis = selected.overlay.visible; selected.overlay.parent.remove(selected.overlay); selected.overlay = overlayFor(selected.pl.type, selected.pl); selected.overlay.visible = vis; selected.group.add(selected.overlay); }
  selectItem(selected); audio.sfx('click'); saveLayout();
};

// ── 끌어다 놓기 ──
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function groundAt(clientX, clientY) {
  ndc.set(clientX / innerWidth * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  return ray.ray.intersectPlane(floor, p) ? p : null;
}
function itemAt(clientX, clientY) {
  ndc.set(clientX / innerWidth * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(items.map(i => i.pick), false);
  return hits[0]?.object.userData.item || null;
}
const snap = v => Math.round(v * 20) / 20; // 5 cm 단위
let drag = null;
function overDrawer(y) { const r = $('drawer').getBoundingClientRect(); return y > r.top - 6; }

async function startDrawerDrag(e, type) {
  if (mode !== 'edit') { toast('멈춤을 누른 뒤에 놓을 수 있어요'); return; }
  if (stage.moves != null && movesUsed() >= stage.moves) { movesToast(); return; }
  e.preventDefault(); hideTip();
  audio.unlockAudio();
  const pl = { type, x: 0, z: 1, y: 0, rot: type === 'fan' ? 4 : 0, opt: PROPS[type].options ? PROPS[type].options[0][0] : undefined, power: type === 'fan' ? 2 : undefined };
  drag = { pl, item: null, fromDrawer: true, pending: true, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId };
  const it = await makeItem(pl, false);
  if (tapPending && tapPending.pl === pl) { tapPending = null; items.push(it); tapPlace(it); return; } // 끌기 전에 손을 뗐어요(누르기)
  if (!drag || drag.pl !== pl) { removeItem(it); return; }
  drag.item = it; drag.pending = false; it.group.visible = false; items.push(it);
  moveDrag(drag.x, drag.y);
}
function moveDrag(x, y) {
  if (!drag || !drag.item) return;
  drag.x = x; drag.y = y;
  const it = drag.item;
  const p = groundAt(x, y);
  const onDrawer = overDrawer(y);
  $('drawer').classList.toggle('drop', onDrawer && !drag.fromDrawer);
  if (!p || (onDrawer && drag.fromDrawer)) { it.group.visible = false; return; }
  it.group.visible = true;
  const off = drag.offset || [0, 0];
  it.pl.x = snap(p.x + off[0]); it.pl.z = snap(p.z + off[1]);
  const base = baseUnder(it, it.pl.x, it.pl.z);
  if (base) { [it.pl.x, it.pl.z] = seatOf(base.pl); it.pl.y = base.def.top; } else it.pl.y = 0;
  drag.base = base;
  applyPose(it);
  for (const r of drag.riders || []) seatRider(it, r);
  const ok = canPlace(it.pl, it) && (drag.riders || []).every(r => canPlace(r.pl, r));
  it.ring.visible = true;
  it.ring.children.forEach(m => { m.material = ok ? ghostMat : badMat; });
  drag.ok = ok && !onDrawer;
}
// 14차 B1: 서랍 소품을 누르기만 해도(끌지 않아도) 마당 빈자리에 바로 놓아요. 휴대폰에서 "눌러도 반응 없음"을 풀어요.
let tapPending = null;
const isTap = d => d.fromDrawer && d.x0 != null && Math.hypot(d.x - d.x0, d.y - d.y0) < 12 && overDrawer(d.y);
function freeSpot(it) {
  // 화면 가운데 아래 마당 지점부터 나선형으로 5cm 격자를 돌며 놓을 수 있는 첫 자리를 찾아요.
  const c = groundAt(innerWidth / 2, innerHeight * .48) || { x: 0, z: .8 };
  const cx = Math.max(YARD.minX + .6, Math.min(YARD.maxX - .6, c.x)), cz = Math.max(YARD.minZ + .5, Math.min(YARD.maxZ - .5, c.z));
  for (let r = 0; r <= 4; r += .25) for (let k = 0, n = Math.max(1, Math.round(r * 10)); k < n; k++) {
    const a = k / n * Math.PI * 2, x = snap(cx + Math.cos(a) * r), z = snap(cz + Math.sin(a) * r);
    Object.assign(it.pl, { x, z, y: 0 });
    if (canPlace(it.pl, it)) return true;
  }
  return false;
}
function tapPlace(it) {
  if (overMoves()) { removeItem(it); selectItem(null); movesToast(); return; }
  if (!freeSpot(it)) { removeItem(it); selectItem(null); toast('마당에 빈자리가 없어요'); return; }
  it.group.visible = true; applyPose(it); it.ring.children.forEach(m => { m.material = ghostMat; });
  audio.sfx('place'); selectItem(it); saveLayout(); updateMeters(); briefPlaced();
  toast(`${it.def.name} 놓았어요. 끌어서 옮길 수 있어요`, 2000);
}
function endDrag(cancel) {
  if (!drag) return;
  const d = drag; drag = null;
  $('drawer').classList.remove('drop');
  const it = d.item;
  if (!cancel && isTap(d)) { if (it) tapPlace(it); else tapPending = d; return; }
  if (!it) return;
  it.ring.children.forEach(m => { m.material = ghostMat; });
  if (cancel || overDrawer(d.y) || !d.ok) {
    if (d.fromDrawer || overDrawer(d.y)) { removeItem(it); if (!d.fromDrawer) audio.sfx('remove'); selectItem(null); }
    else { Object.assign(it.pl, d.orig); applyPose(it); for (const r of d.riders || []) seatRider(it, r); toast('여기에는 놓을 수 없어요'); }
    saveLayout();
    return;
  }
  if (overMoves()) {
    if (d.fromDrawer) { removeItem(it); selectItem(null); } else { Object.assign(it.pl, d.orig); applyPose(it); for (const r of d.riders || []) seatRider(it, r); }
    movesToast(); saveLayout(); updateMeters(); return;
  }
  audio.sfx('place'); if (d.base) { kick(d.base, -1.5, 2); toast(`${d.base.def.name} 위에 올렸어요`); }
  selectItem(it); saveLayout(); updateMeters(); if (d.fromDrawer) briefPlaced();
}
addEventListener('pointermove', e => {
  if (rotDrag && e.pointerId === rotDrag.id) { rotDragMove(e.clientX, e.clientY); return; }
  if (drag && e.pointerId === drag.id) { if (drag.pending) { drag.x = e.clientX; drag.y = e.clientY; } else moveDrag(e.clientX, e.clientY); }
  if (pinch && pinch.ids.has(e.pointerId)) pinchMove(e);
  if (camPinch && camPinch.ids.has(e.pointerId)) camPinchMove(e);
  else if (camPress && e.pointerId === camPress.id) camPressMove(e);
});
addEventListener('pointerup', e => {
  if (rotDrag && e.pointerId === rotDrag.id) { rotDrag = null; gizmo.userData.glow.material.opacity = 0; canvas.style.cursor = 'default'; saveLayout(); return; }
  if (camPinch && camPinch.ids.has(e.pointerId)) { camPinch = null; camPress = null; return; }
  if (camPress && e.pointerId === camPress.id) {
    const cp = camPress; camPress = null;
    if (!cp.moved && mode === 'edit') selectItem(null);
    canvas.style.cursor = 'default';
    return;
  }
  if (pinch && pinch.ids.has(e.pointerId)) { pinch = null; return; }
  if (canvasPress && e.pointerId === canvasPress.id) {
    const cp = canvasPress; canvasPress = null;
    if (!cp.moved) { selectItem(cp.item); if (cp.item) audio.sfx('click'); if (cp.item?.fixed) toast(cp.item.def.name + '은(는) 고정 소품이에요'); }
    else endDrag(false);
    return;
  }
  if (drag && e.pointerId === drag.id) endDrag(false);
});
addEventListener('pointercancel', () => { rotDrag = null; endDrag(true); canvasPress = null; pinch = null; camPress = null; camPinch = null; });

// 캔버스에서 소품 집기 / 두 손가락 비틀기
let canvasPress = null, pinch = null;
const activePointers = new Map();
canvas.addEventListener('pointerdown', e => {
  audio.unlockAudio();
  activePointers.set(e.pointerId, e);
  if (mode === 'idle') return;
  if (activePointers.size === 2) {
    const [a, b] = [...activePointers.values()];
    const pts = { [a.pointerId]: [a.clientX, a.clientY], [b.pointerId]: [b.clientX, b.clientY] };
    if (mode === 'edit' && selected && canvasPress?.item) {
      // 소품을 잡은 채 두 손가락 비틀기 = 소품 돌리기
      pinch = { ids: new Set([a.pointerId, b.pointerId]), pts, acc: 0, last: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) };
      canvasPress = null; endDrag(true);
    } else {
      // 빈 곳에서 두 손가락 = 확대·축소와 옮기기
      camPress = null; canvasPress = null; endDrag(true);
      camPinch = { ids: new Set([a.pointerId, b.pointerId]), pts, dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), mid: [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2] };
    }
    return;
  }
  // 오른쪽 클릭으로 소품을 45도 돌려요(심즈 방식). 빈 곳 오른쪽 끌기는 화면 옮기기예요.
  if (e.button === 2 && mode === 'edit') { const r = itemAt(e.clientX, e.clientY); if (r && !r.fixed) { if (r !== selected) selectItem(r); rotateSelected(-1); return; } }
  if (e.button === 0 && nearGizmo(e.clientX, e.clientY)) { rotDrag = { id: e.pointerId }; canvas.style.cursor = 'grabbing'; gizmo.userData.glow.material.opacity = .5; return; }
  const panBtn = e.button === 2 || e.button === 1 || e.shiftKey;
  const it = mode === 'edit' && !panBtn ? itemAt(e.clientX, e.clientY) : null;
  if (it) { canvasPress = { id: e.pointerId, item: it, x: e.clientX, y: e.clientY, moved: false }; return; }
  camPress = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, pan: panBtn, moved: false };
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
let camPress = null, camPinch = null;
function camPressMove(e) {
  const cp = camPress;
  if (!cp.moved && Math.hypot(e.clientX - cp.x, e.clientY - cp.y) < 5) return;
  cp.moved = true; canvas.style.cursor = cp.pan ? 'move' : 'grabbing';
  const dx = e.clientX - cp.lx, dy = e.clientY - cp.ly; cp.lx = e.clientX; cp.ly = e.clientY;
  const sc = camera.userData.pxScale || .01;
  if (cp.pan) nudgeView({ panX: viewGoal.panX - dx * sc, panY: viewGoal.panY + dy * sc }, true);
  else nudgeView({ yaw: viewGoal.yaw - dx * .006, pitch: viewGoal.pitch + dy * .004 }, true);
}
function camPinchMove(e) {
  const cp = camPinch; cp.pts[e.pointerId] = [e.clientX, e.clientY];
  const [a, b] = Object.values(cp.pts);
  const dist = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const sc = camera.userData.pxScale || .01;
  nudgeView({ zoom: viewGoal.zoom * dist / Math.max(1, cp.dist), panX: viewGoal.panX - (mid[0] - cp.mid[0]) * sc, panY: viewGoal.panY + (mid[1] - cp.mid[1]) * sc }, true);
  cp.dist = dist; cp.mid = mid;
}
canvas.addEventListener('pointerup', e => activePointers.delete(e.pointerId));
canvas.addEventListener('pointercancel', e => activePointers.delete(e.pointerId));
addEventListener('pointerup', e => activePointers.delete(e.pointerId));
canvas.addEventListener('pointermove', e => {
  if (canvasPress && e.pointerId === canvasPress.id && !canvasPress.moved && Math.hypot(e.clientX - canvasPress.x, e.clientY - canvasPress.y) > 6) {
    canvasPress.moved = true;
    const it = canvasPress.item;
    if (it && !it.fixed) {
      selectItem(it);
      const p = groundAt(canvasPress.x, canvasPress.y) || new THREE.Vector3(it.pl.x, 0, it.pl.z);
      drag = { pl: it.pl, item: it, fromDrawer: false, id: e.pointerId, orig: { ...it.pl }, offset: [it.pl.x - p.x, it.pl.z - p.z], x: e.clientX, y: e.clientY, riders: ridersOf(it) };
    } else if (it?.fixed) toast(it.def.name + '은(는) 움직일 수 없어요');
  }
  if (!drag && !canvasPress && e.pointerType === 'mouse' && mode === 'edit') {
    const it = itemAt(e.clientX, e.clientY), ng = nearGizmo(e.clientX, e.clientY);
    canvas.style.cursor = ng ? 'grab' : it ? (it.fixed ? 'help' : 'grab') : 'default';
    gizmo.userData.glow.material.opacity = ng ? .3 : 0;
  }
});
function pinchMove(e) {
  pinch.pts[e.pointerId] = [e.clientX, e.clientY];
  const [a, b] = Object.values(pinch.pts);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  let d = ang - pinch.last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
  pinch.acc += d; pinch.last = ang;
  if (Math.abs(pinch.acc) > Math.PI / 6) { rotateSelected(pinch.acc > 0 ? -1 : 1); pinch.acc = 0; }
}
canvas.addEventListener('wheel', e => {
  if (mode === 'idle') return;
  e.preventDefault();
  // 소품 위에서 굴리면 소품을 돌리고, 빈 곳에서 굴리면 확대·축소해요.
  const it = mode === 'edit' ? itemAt(e.clientX, e.clientY) : null;
  if (it && !it.fixed) { if (it !== selected) selectItem(it); rotateSelected(e.deltaY > 0 ? -1 : 1); return; }
  nudgeView({ zoom: viewGoal.zoom * (e.deltaY > 0 ? 1 / 1.15 : 1.15) });
}, { passive: false });
$('cam-left').onclick = () => nudgeView({ yaw: viewGoal.yaw + Math.PI / 4 });
$('cam-right').onclick = () => nudgeView({ yaw: viewGoal.yaw - Math.PI / 4 });
$('cam-in').onclick = () => nudgeView({ zoom: viewGoal.zoom * 1.25 });
$('cam-out').onclick = () => nudgeView({ zoom: viewGoal.zoom / 1.25 });
$('cam-home').onclick = () => resetView();
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('settings').classList.contains('hidden')) closeSettings(); else if (!cut.on && $('loading').classList.contains('hidden')) openSettings(); e.preventDefault(); return; }
  if (!$('settings').classList.contains('hidden')) return;
  if (cut.on) { if (e.target === $('cut-fix') && (e.key === 'Enter' || e.key === ' ')) return; skipCut(); e.preventDefault(); return; }
  if (e.target.closest?.('input,textarea')) return;
  if (e.code === 'Space' && !$('hud').classList.contains('hidden') && $('result').classList.contains('hidden')) { e.preventDefault(); togglePlay(); }
  if ((e.key === 'r' || e.key === 'R') && selected) rotateSelected(e.shiftKey ? 1 : -1);
  if (e.key === ',' && selected) rotateSelected(1);
  if (e.key === '.' && selected) rotateSelected(-1);
  if ((e.key === 'Delete' || e.key === 'Backspace') && selected && mode === 'edit') $('sel-remove').click();
  if (e.key === 'Escape') selectItem(null);
  if (e.key === 'q' || e.key === 'Q') $('cam-left').click();
  if (e.key === 'e' || e.key === 'E') $('cam-right').click();
  if (e.key === '+' || e.key === '=') $('cam-in').click();
  if (e.key === '-' || e.key === '_') $('cam-out').click();
  if (e.key === 'Home' || e.key === '0') resetView();
});

// ── 재생 ──
$('play').onclick = () => togglePlay();
$('speed').onclick = () => { speed = speed === 1 ? 2 : 1; $('speed').setAttribute('aria-pressed', speed === 2); };
$('clear').onclick = () => {
  if (mode !== 'edit') return;
  for (const it of items.filter(i => !i.fixed && !i.rig)) removeItem(it);
  for (const it of items.filter(i => i.rig)) { Object.assign(it.pl, it.home); applyPose(it); } // 철수 장치는 처음 자리로
  for (const it of items.filter(i => i.tipRider)) applyPose(it);
  selectItem(null); saveLayout(); updateMeters(); audio.sfx('remove');
};
function syncMute() {
  const m = audio.isMuted();
  $('title-mute').innerHTML = m ? UI.mute : UI.sound; $('title-mute').setAttribute('aria-pressed', m); $('title-mute').title = m ? '소리 꺼짐' : '소리 켜짐';
  $('set-mute').textContent = m ? '끔' : '켬'; $('set-mute').setAttribute('aria-pressed', !m);
}
// ── 설정 ──
const PREFS_KEY = 'gw-prefs';
const prefs = { shake: true, chainCam: true };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); } catch { /* 기억 못 해도 돼요 */ }
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* 무시 */ } };
let paused = false; // 재생 중에 설정을 열면 시뮬레이션을 잠깐 멈춰요
function syncToggle(id, on) { $(id).setAttribute('aria-pressed', on); $(id).textContent = on ? '켬' : '끔'; }
function renderThemeRow() {
  const tr = $('theme-row'); tr.innerHTML = '';
  for (const k of THEME_ORDER) {
    const b = document.createElement('button'); b.className = 'theme-btn'; b.setAttribute('aria-pressed', k === theme);
    b.innerHTML = `<i>${THEMES[k].chips.slice(0, 4).map(c => `<s style="background:${c}"></s>`).join('')}</i>${THEMES[k].name}`;
    b.onclick = () => { applyTheme(k); save.theme = k; writeSave(); audio.sfx('click'); renderThemeRow(); };
    tr.appendChild(b);
  }
}
function setTab(name) {
  document.querySelectorAll('.set-tabs [role=tab]').forEach(t => t.setAttribute('aria-selected', t.dataset.tab === name));
  document.querySelectorAll('.set-pane').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== name));
}
function openSettings(tab) {
  audio.unlockAudio();
  const v = audio.getVolume();
  $('set-music').value = Math.round(v.music * 100); $('set-music-v').textContent = $('set-music').value;
  $('set-sfx').value = Math.round(v.sfx * 100); $('set-sfx-v').textContent = $('set-sfx').value;
  syncMute(); syncQualityButton(); syncToggle('set-shake', prefs.shake); syncToggle('set-chaincam', prefs.chainCam); renderThemeRow();
  if (tab) setTab(tab);
  paused = mode === 'play';
  $('settings').classList.remove('hidden'); audio.sfx('click');
  $('set-done').textContent = paused ? '이어서 재생' : '닫기';
  setTimeout(() => $('set-done').focus(), 30);
}
function closeSettings() { if ($('settings').classList.contains('hidden')) return; $('settings').classList.add('hidden'); paused = false; clock.update(); audio.sfx('click'); }
document.querySelectorAll('.set-tabs [role=tab]').forEach(t => { t.onclick = () => { setTab(t.dataset.tab); audio.sfx('click'); }; });
$('set-close').innerHTML = UI.close; $('set-close').onclick = closeSettings; $('set-done').onclick = closeSettings;
$('settings').addEventListener('pointerdown', e => { if (e.target === $('settings')) closeSettings(); });
$('set-mute').onclick = () => { audio.setMuted(!audio.isMuted()); syncMute(); };
$('set-music').oninput = () => { audio.setVolume('music', $('set-music').value / 100); $('set-music-v').textContent = $('set-music').value; };
$('set-sfx').oninput = () => { audio.setVolume('sfx', $('set-sfx').value / 100); $('set-sfx-v').textContent = $('set-sfx').value; };
$('set-sfx').onchange = () => audio.sfx('clang', null, .6);
$('set-shake').onclick = () => { prefs.shake = !prefs.shake; savePrefs(); syncToggle('set-shake', prefs.shake); };
$('set-chaincam').onclick = () => { prefs.chainCam = !prefs.chainCam; savePrefs(); syncToggle('set-chaincam', prefs.chainCam); };
for (const id of ['title-settings', 'select-settings']) { $(id).insertAdjacentHTML('afterbegin', UI.gear); $(id).onclick = () => openSettings(); }
$('brief-toggle').innerHTML = UI.chev;
$('brief-toggle').onclick = () => { const open = prefs.briefOpen || briefForce; briefForce = false; prefs.briefOpen = !open; savePrefs(); syncBrief(); audio.sfx('click'); };
$('brief-more').onclick = () => $('brief-toggle').click();
$('goal-replay').onclick = () => { audio.sfx('click'); replayGoal(); };
// 14차 B4: 처음 들어온 판은 안내를 펼친 채 시작하고, 소품을 처음 놓으면 원래 설정대로 접어요.
let briefForce = false;
function syncBrief() { const open = prefs.briefOpen || briefForce; $('brief').classList.toggle('collapsed', !open); $('brief').classList.toggle('first', briefForce); $('brief-toggle').setAttribute('aria-expanded', !!open); $('brief-toggle').title = open ? '안내 접기' : '안내 펼치기'; requestAnimationFrame(resize); }
function briefFirstVisit() {
  briefForce = !!stage && !save.briefSeen.includes(stage.id) && !tutWanted();
  if (briefForce) { save.briefSeen.push(stage.id); writeSave(); }
  syncBrief();
}
function briefPlaced() { if (briefForce) { briefForce = false; syncBrief(); } }
syncBrief();
$('sel-info-btn').innerHTML = UI.info; $('sel-remove').innerHTML = UI.trash;
$('sel-info-btn').onclick = () => { const on = !$('select-tools').classList.contains('info-open'); $('select-tools').classList.toggle('info-open', on); $('sel-info-btn').setAttribute('aria-pressed', on); audio.sfx('click'); };
$('hud-settings').innerHTML = UI.gear; $('hud-settings').onclick = () => openSettings();
$('menu').innerHTML = UI.map;
$('rot-left').innerHTML = UI.rotL; $('rot-right').innerHTML = UI.rotR;
syncMute();
$('hint-btn').onclick = () => { const h = $('stage-hint'); h.classList.toggle('hidden'); $('hint-btn').textContent = h.classList.contains('hidden') ? '힌트 보기' : '힌트 숨기기'; };
$('menu').onclick = () => { stopPlay(true); tutStop(); showSelect(); };

// 14차 B2: 소품을 하나도 안 놓고 재생하면 14초 동안 아무 일이 없어요. 대신 서랍을 흔들어 첫 행동을 알려 줘요.
// 리어카 같은 장치를 옮기는 판(stage.moves)은 놓지 않아도 풀 수 있어서 막지 않아요.
function nothingPlaced() { return stage.moves == null && !items.some(i => !i.fixed && !i.rig); }
function nudgeDrawer() {
  const d = $('drawer'); d.classList.remove('nudge'); void d.offsetWidth; d.classList.add('nudge');
  toast('먼저 아래 서랍의 소품을 마당에 놓아요', 2400); audio.sfx('click');
}
function togglePlay() {
  audio.unlockAudio();
  if (mode === 'edit') { if (nothingPlaced()) { nudgeDrawer(); return; } stepsDone.play = true; startPlay(); } else if (mode === 'play') { stopPlay(); audio.sfx('rewind'); }
}
function placements() { return items.map(i => ({ ...i.pl, fixed: i.fixed })); }
let reactState = null;
function startPlay() {
  noiseBy.clear(); clearDiag(); if (tut.ghostFor === -2) tutGhost(-1);
  selectItem(null);
  sim = createSim(stage, placements());
  sim.processed = 0;
  mode = 'play'; simAcc = 0; playStart = performance.now();
  reactState = { last: -9, level: 0, propSaid: new Set(), lastLine: 0 };
  slowmo = { until: 0, used: false }; Object.assign(near, { peak: 0, lastRise: 0, shown: false }); chainCam.endT = chainCam.last = 0; camEase = 12; clearMood();
  for (const it of items) { it.overlay.visible = false; it.ring.visible = false; if (it.pin) it.pin.visible = false; }
  tension.used = false; renderScore(0); planRandomEvent(); mosq.lastBuzz = -9; if (mosq.marker) mosq.marker.visible = false;
  for (const v of buildingVis) v.overlay.visible = false;
  halmae.say('');
  setPip(true); updatePip(0);
  player?.planHands(items, TUNE.dropHeight); // 손 쓰는 물건이 있으면 그 순간에 소년이 나와요
  document.body.classList.add('playing');
  { const c = $('clap'); c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); clearTimeout(startPlay.t); startPlay.t = setTimeout(() => c.classList.remove('on'), 900); }
  audio.sfx('start'); audio.setTempo(120);
  updatePlayButton();
}
function stopPlay(silent) {
  if (sim) { sim.dispose(); sim = null; }
  if (mode === 'play' || mode === 'result') mode = 'edit';
  document.body.classList.remove('playing');
  $('result').classList.add('hidden');
  for (const it of items) {
    applyPose(it); it.inner.position.set(0, 0, 0); it.inner.rotation.set(0, 0, 0); it.fallT = it.flingT = null;
    if (it.pl.type === 'bike' && it.asset.parts?.load) it.asset.parts.load.visible = true;
    it.group.visible = true; it.asset.root.visible = true;
    it.overlay.visible = true; if (it.pin) it.pin.visible = true;
    if (it.flyer) { scene.remove(it.flyer); it.flyer = null; it.asset.parts.pants.visible = true; }
    if (it.pl.type === 'fan') it.asset.idleEnabled = false;
    if (it.pl.type === 'mompe') it.asset.idleEnabled = true;
    if (it.pl.type === 'stove') { if (it.asset.parts?.ember) it.asset.parts.ember.visible = true; if (it.asset.parts?.steam) it.asset.parts.steam.visible = true; }
  }
  resetBuildings();
  player?.stopHands();
  for (const it of items) { if (it.asset.parts?.stem) it.asset.parts.stem.visible = true; it.asset.reset?.(); }
  if (mosq.marker) mosq.marker.visible = true;
  for (const fx of effects) fx.dispose(); effects.length = 0; clearJiggles(); hitStopUntil = 0;
  rain.visible = false;
  slowmo = { until: 0, used: false }; chainCam.endT = 0; camEase = 12; clearMood(); endTension(); clearRandomEvent(); hideMosq(); if (stage) renderScore(0); if (ringMesh) ringMesh.visible = false; for (const m of jugMeshes) m.visible = false; setCrisis(false); endCine(); setPip(false);
  if (halmae && stage) { halmae.stand(); layHalmae(halmae); halmae.say(''); }
  audio.setTempo(90); audio.duckBgm(false); if (!silent) { audio.startBgm(90); if (stage) audio.setAmbience(stage.sunset ? 'dusk' : 'day'); }
  if (stage) { updateMeters(); updatePlayButton(); }
}

// 몸빼가 날아갈 때 바지만 떼어서 물리 몸체를 따라가게 해요.
function makeFlyer(it) {
  const pants = it.asset.parts.pants;
  it.inner.updateMatrixWorld(true);
  const pantsBox = new THREE.Box3().setFromObject(pants);
  const center = pantsBox.getCenter(new THREE.Vector3());
  const holder = new THREE.Group();
  const clone = pants.clone(true);
  clone.traverse(o => { if (o.isMesh) o.castShadow = true; });
  // 바지의 월드 자세를, 몸체 중심(center)과 같은 방향(소품 회전)을 기준으로 옮겨요.
  const groupQ = it.group.getWorldQuaternion(new THREE.Quaternion());
  const inv = groupQ.clone().invert();
  const wp = pants.getWorldPosition(new THREE.Vector3()), wq = pants.getWorldQuaternion(new THREE.Quaternion()), ws = pants.getWorldScale(new THREE.Vector3());
  clone.position.copy(wp.sub(center).applyQuaternion(inv));
  clone.quaternion.copy(inv.multiply(wq)); clone.scale.copy(ws);
  holder.add(clone); scene.add(holder);
  pants.visible = false;
  return holder;
}

// ── 효과 (물결, 연기, 숫자) ──
const effects = [];
// ── 보이는 물리(손맛): 부딪히고 뛰고 내려앉을 때 통통 찌그러지고 흔들려요. 그림만 바뀌고 판정에는 영향이 없어요. ──
const jiggles = new Map();
function kick(it, squash = 0, wobble = 0) {
  if (!it) return;
  const j = jiggles.get(it) || { s: 0, vs: 0, r: 0, vr: 0 };
  j.vs += squash; j.vr += wobble * (j.r >= 0 ? 1 : -1); jiggles.set(it, j);
}
function tickJiggles(dt) {
  for (const [it, j] of jiggles) {
    const h = Math.min(dt, 1 / 30);
    j.vs += (-220 * j.s - 10 * j.vs) * h; j.s += j.vs * h;
    j.vr += (-140 * j.r - 6 * j.vr) * h; j.r += j.vr * h;
    const root = it.asset.root, s = Math.max(-.35, Math.min(.35, j.s));
    root.scale.set(1 + s * .55, 1 - s, 1 + s * .55); root.rotation.z = j.r * .3;
    if (Math.abs(j.s) + Math.abs(j.vs) + Math.abs(j.r) + Math.abs(j.vr) < 2e-3) { root.scale.set(1, 1, 1); root.rotation.z = 0; jiggles.delete(it); }
  }
}
function clearJiggles() { for (const [it] of jiggles) { it.asset.root.scale.set(1, 1, 1); it.asset.root.rotation.z = 0; } jiggles.clear(); }
// 큰 충격 순간 아주 짧게 멈춰서(히트 스톱) 힘이 느껴지게 해요.
let hitStopUntil = 0;
function hitStop(ms) { hitStopUntil = Math.max(hitStopUntil, performance.now() + ms); }
// 던진 물건 뒤로 남는 꼬리
function trail(it, color = '#fff6d8', life = .9) {
  const dots = [], g = new THREE.Group(); scene.add(g);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .7, depthWrite: false });
  const geo = new THREE.SphereGeometry(.05, 8, 6);
  let acc = 0;
  const fx = { t: 0, update(dt) {
    this.t += dt; acc += dt;
    if (this.t < life && acc > .03) { acc = 0; const m = new THREE.Mesh(geo, mat.clone()); m.position.copy(it.group.position); m.position.y += .15; g.add(m); dots.push([m, 0]); }
    for (const d of dots) { d[1] += dt; d[0].material.opacity = Math.max(0, .6 * (1 - d[1] / .45)); d[0].scale.setScalar(Math.max(.01, 1 - d[1] / .45)); }
    return this.t < life + .5;
  }, dispose() { scene.remove(g); for (const [m] of dots) m.material.dispose(); geo.dispose(); mat.dispose(); } };
  effects.push(fx);
}
function ripple(x, z, r, color = '#f97316', life = .9, y = .03) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 3; scene.add(m);
  const fx = { t: 0, update(dt) { this.t += dt; const k = this.t / life; m.scale.setScalar(.05 + k * r); m.material.opacity = .8 * (1 - k); return k < 1; }, dispose() { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } };
  effects.push(fx);
}
// 14차: 떠오르는 글자는 동시에 3개까지만 보여요. 가까이 있는 글자가 있으면 위로 밀어 올려 겹치지 않게 해요.
const floatLive = [];
function floatText(text, x, y, z, color = '#2d2a22') {
  while (floatLive.length >= 3) { const old = floatLive.shift(); old.t = 9; }
  for (const o of floatLive) if (Math.hypot(o.s.position.x - x, o.s.position.z - z) < 1.2 && Math.abs(o.s.position.y - y) < .4) y = o.s.position.y + .42;
  const s = label(text, color); s.position.set(x, y, z); scene.add(s);
  const fx = { t: 0, s, update(dt) { this.t += dt; s.position.y += dt * .5; s.material.opacity = Math.max(0, 1 - this.t / 1.4); return this.t < 1.4; }, dispose() { const i = floatLive.indexOf(fx); if (i >= 0) floatLive.splice(i, 1); scene.remove(s); s.material.map.dispose(); s.material.dispose(); } };
  floatLive.push(fx); effects.push(fx);
}
function puff(x, y, z, color = '#f5f0e6', n = 14, spread = 1.4, life = 1.2) {
  const g = new THREE.Group(); scene.add(g);
  const r = rng(Math.floor(x * 1000 + z * 77) + 9);
  const parts = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(.06 + r() * .06, 6, 5), new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true }));
    m.position.set(x, y, z); g.add(m);
    parts.push([m, new THREE.Vector3((r() - .5) * spread, r() * spread * 1.2, (r() - .5) * spread)]);
  }
  const fx = { t: 0, update(dt) { this.t += dt; for (const [m, v] of parts) { v.y -= 3 * dt; m.position.addScaledVector(v, dt); if (m.position.y < .04) { m.position.y = .04; v.multiplyScalar(.5); } m.material.opacity = Math.min(1, 2 * (1 - this.t / life)); } return this.t < life; },
    dispose() { scene.remove(g); for (const [m] of parts) { m.geometry.dispose(); m.material.dispose(); } } };
  effects.push(fx);
}
// 소나기
const rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#7aa6c2', transparent: true, opacity: .6 }));
{ const p = [], r = rng(21); for (let i = 0; i < 700; i++) { const x = (r() - .5) * 12, y = r() * 6, z = (r() - .5) * 9 + .5; p.push(x, y, z, x - .05, y - .35, z + .02); } rain.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); }
rain.visible = false; scene.add(rain);

// ── 판 바람(4장): 풍향계(바람 자루), 마당을 가로지르는 바람 줄, 위쪽 바람 표시 ──
const WIND_DIR_NAMES = ['앞쪽', '앞·오른쪽', '오른쪽', '집·오른쪽', '집 쪽', '집·왼쪽', '왼쪽', '앞·왼쪽']; // 바람이 불어 가는 쪽
const windFx = { group: new THREE.Group(), sock: null, streaks: null, pts: [], on: false, last: '' };
scene.add(windFx.group); windFx.group.visible = false;
{
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .04, 2.1, 8), new THREE.MeshStandardMaterial({ color: '#8b8f94', metalness: .4, roughness: .5 }));
  pole.position.y = 1.05; pole.castShadow = true; windFx.group.add(pole);
  const sock = new THREE.Group(); sock.position.y = 2.05; windFx.group.add(sock); windFx.sock = sock;
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(.13, .012, 6, 16), new THREE.MeshStandardMaterial({ color: '#4b5563' })); sock.add(ringM);
  const tube = new THREE.Group(); sock.add(tube); windFx.tube = tube;
  for (let i = 0; i < 4; i++) { // 빨강·하양 줄무늬 자루. 끝으로 갈수록 가늘어요
    const r0 = .13 - i * .022, r1 = .13 - (i + 1) * .022;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, .18, 14, 1, true), new THREE.MeshStandardMaterial({ color: i % 2 ? '#f8fafc' : '#e2483d', roughness: .8, side: THREE.DoubleSide }));
    seg.rotation.x = Math.PI / 2; seg.position.z = .09 + i * .18; seg.castShadow = true; tube.add(seg);
  }
  const N = 36, pos = new Float32Array(N * 6), r = rng(77);
  for (let i = 0; i < N; i++) windFx.pts.push({ x: YARD.minX + r() * (YARD.maxX - YARD.minX), y: .12 + r() * 1.1, z: YARD.minZ + r() * (YARD.maxZ - YARD.minZ), len: .16 + r() * .22, ph: r() * 6 });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  windFx.streaks = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, depthWrite: false }));
  windFx.streaks.frustumCulled = false; windFx.streaks.renderOrder = 5; scene.add(windFx.streaks); windFx.streaks.visible = false;
}
function setWind(st) {
  const on = !!st?.wind?.speed; windFx.on = on;
  windFx.group.visible = windFx.streaks.visible = on; $('wind-chip').classList.toggle('hidden', !on);
  if (on) windFx.group.position.set(YARD.minX + .25, 0, YARD.maxZ - .25);
}
const _w0 = new THREE.Vector3(), _w1 = new THREE.Vector3();
function tickWind(dt) {
  if (!windFx.on || !stage?.wind) return;
  const W = windAt(stage, mode === 'play' && sim ? sim.t : performance.now() / 1000);
  const yaw = Math.atan2(W.dx, W.dz), k = Math.min(1, W.speed / 3), now = performance.now() / 1000;
  windFx.sock.rotation.y = yaw + Math.sin(now * 3.1) * .08 * k;
  windFx.tube.rotation.x = (1 - k) * .9 + Math.sin(now * 7) * .04; // 약하면 축 처지고, 세면 쭉 펴져요
  const a = windFx.streaks.geometry.attributes.position;
  for (let i = 0; i < windFx.pts.length; i++) {
    const p = windFx.pts[i];
    p.x += W.dx * W.speed * 1.4 * dt; p.z += W.dz * W.speed * 1.4 * dt;
    if (p.x > YARD.maxX + .5) p.x -= YARD.maxX - YARD.minX + 1; if (p.x < YARD.minX - .5) p.x += YARD.maxX - YARD.minX + 1;
    if (p.z > YARD.maxZ + .5) p.z -= YARD.maxZ - YARD.minZ + 1; if (p.z < YARD.minZ - .5) p.z += YARD.maxZ - YARD.minZ + 1;
    const y = p.y + Math.sin(now * 2 + p.ph) * .06, L = p.len * (.5 + k);
    a.setXYZ(i * 2, p.x, y, p.z); a.setXYZ(i * 2 + 1, p.x - W.dx * L, y, p.z - W.dz * L);
  }
  a.needsUpdate = true; windFx.streaks.material.opacity = .18 + .22 * k;
  // 위쪽 표시: 지금 시점에서 화면 위 바람 방향으로 화살표를 돌려요
  _w0.set(0, .5, .5).project(camera); _w1.set(W.dx, .5, .5 + W.dz).project(camera);
  const ang = Math.atan2(_w1.x - _w0.x, _w1.y - _w0.y) * 180 / Math.PI;
  const txt = `바람 ${WIND_DIR_NAMES[stage.wind.dir | 0]}으로 ${W.speed.toFixed(1)} m/s`;
  if (txt !== windFx.last) { $('wind-text').textContent = txt; windFx.last = txt; }
  const deg = Math.round(ang);
  if (deg !== windFx.lastDeg) { (windFx.arrow ??= document.querySelector('#wind-chip .wind-arrow')).style.transform = `rotate(${deg}deg)`; windFx.lastDeg = deg; }
  $('wind-chip').classList.toggle('gust', W.speed > stage.wind.speed * 1.12);
}

// ── 시뮬레이션 이벤트 → 화면·소리·할매 ──
function itemById(id) { return typeof id === 'string' && id[0] === 'b' ? buildingVis[+id.slice(1)] : items[id]; }
const lvOf = e => e.speed ? audio.hitLevel(e.speed) : .7; // 충돌 세기(0~1). 세기가 없는 이벤트는 보통 세기로 봐요.
function handleEvent(e) {
  const it = e.id != null ? itemById(e.id) : null;
  switch (e.kind) {
    case 'activate': {
      const c = it ? it.group.position : new THREE.Vector3();
      floatText(`연쇄 ${e.chain}!`, c.x, 1.6, c.z, '#c2410c');
      showCombo(e.chain, it ? it.def.name : '');
      audio.sfx('chain', e.chain); if (it) kick(it, 1.2, 1.5);
      chainCamTo(it);
      break;
    }
    case 'fan': it.asset.idleEnabled = true; it.asset.playGag(); audio.sfx('fan', it.group.position, [0, .6, 1, 1.5][e.power || 2]); kick(it, .4 + .4 * (e.power || 2), 1.2); break;
    case 'release': it.flyer = makeFlyer(it); it.asset.idleEnabled = false; audio.sfx('release', it.group.position); break;
    case 'cover': { const tgt = e.target === 'halmae' ? null : itemById(e.targetId); const p = tgt ? tgt.group.position : new THREE.Vector3(HALMAE_HEAD.x, 0, HALMAE_HEAD.z); floatText(e.target === 'halmae' ? '할매 얼굴에 덮음!' : e.by === 'darai' ? '다라이 속: 소리 0' : '덮음! 소리 절반', p.x, 1.2, p.z, '#2f6b4f'); audio.sfx('cover'); break; }
    case 'hop': audio.sfx('hop', it?.group.position); kick(it, -3.2, 0); if (it) puff(it.group.position.x, .05, it.group.position.z, '#e2d2ae', 6, .7, .5); break;
    case 'overturn': { audio.sfx('thud'); floatText('엎어짐! 쉿', e.x, 1.1, e.z, '#2f6b4f'); ripple(e.x, e.z, .9, '#22c55e', .6); puff(e.x, .1, e.z, '#d8c29a', 14, 1.2, .9); break; }
    case 'throw': { audio.sfx('throw', it.group.position); kick(it, -2.5, 0); trail(it); const c = it.group.position; floatText('휙!', c.x, .9, c.z, '#c2410c'); break; }
    case 'clang': { const l = lvOf(e); audio.sfx('clang', it.group.position, .45 + .7 * l); audio.impact('tin', 'dirt', e.speed || 3, it.group.position, .8); kick(it, 1 + 2 * l, 5); if (l > .45) hitStop(40 + 50 * l); const c = it.group.position; floatText('깡!', c.x, 1.0, c.z, '#475569'); ripple(c.x, c.z, 1.2, '#94a3b8', .5); break; }
    case 'shatter': {
      audio.sfx('shatter', it?.group.position); audio.impact('glass', 'stone', 6, it?.group.position, .9); audio.impact('brass', 'dirt', 5, it?.group.position, .7); hitStop(110); floatText('쨍그랑!', e.x, 1.1, e.z, '#b45309');
      puff(e.x, .2, e.z, '#e6c25a', 22, 2.2, 1.3); ripple(e.x, e.z, 1.8, '#f59e0b', .6);
      it.group.visible = false; shakeScreen(.25);
      if (stage.goal === 'sabotage' && it?.pl.tag === 'goal') setTimeout(() => halmae.say(LINES.shattered, true), 250);
      break;
    }
    case 'land': { const l = lvOf(e); audio.sfx('land', it?.group.position, .35 + .75 * l); audio.impact('rubber', 'dirt', e.speed || 3, it?.group.position); kick(it, 1.2 + 3 * l, 1); if (it) puff(it.group.position.x, .05, it.group.position.z, '#d8c29a', 3 + Math.round(9 * l), .5 + .6 * l, .6); break; }
    case 'thud': { const l = lvOf(e); audio.sfx('thud', it.group.position, .35 + .75 * l); audio.impact('basin', 'dirt', e.speed || 3, it.group.position); kick(it, 1 + 2.4 * l, 3); puff(it.group.position.x, .1, it.group.position.z, '#d8c29a', 3 + Math.round(8 * l), .5 + .6 * l, .8); break; }
    case 'rattle': it.asset.playGag(); audio.sfx('rattle', it.group.position); audio.impact('clay', 'dirt', e.speed || 2, it.group.position, .8); kick(it, .6, 3.5); break;
    case 'break': shakeScreen(.4); hitStop(140); audio.sfx('break', it.group.position); audio.impact('clay', 'stone', 6, it.group.position); audio.impact('glass', 'dirt', 4, it.group.position, .5); puff(it.pl.x, .5, it.pl.z, '#7a4a2a', 26, 2.4, 1.6); it.asset.root.visible = false; halmae.say(LINES.broken, true); break;
    case 'whisper': { const d = e.digit; whisperHeard[e.n - 1] = d; halmae.say(e.n === 1 ? `음냐… 외상 장부…\n…${d}…` : e.n === 2 ? `…${d}… 그라고…` : `…${d}… 드르렁…`, false); floatText(`${e.n}번째 숫자: ${d}`, HALMAE_HEAD.x, 1.9, HALMAE_HEAD.z, '#7c3aed'); audio.sfx('mumble'); break; }
    case 'whisper-lost': floatText('잠꼬대가 끊겼어요', HALMAE_HEAD.x, 1.7, HALMAE_HEAD.z, '#64748b'); break;
    case 'exit': floatText('아치 밖으로 나감!', it.group.position.x, 1.4, it.group.position.z, '#2f6b4f'); audio.sfx('cover'); break;
    case 'offhook': it.asset.playGag?.(); audio.sfx('click', it.group.position); floatText('덜컥! 수화기 내림', it.group.position.x, 2.4, it.group.position.z, '#2f6b4f'); ripple(it.group.position.x, it.group.position.z, 1, '#22c55e', .7); break;
    case 'ring': audio.sfx('bell', it.group.position); setTimeout(() => audio.sfx('bell', it.group.position), 450); shakeScreen(.3); floatText('따르르르릉!', it.group.position.x, 2.6, it.group.position.z, '#b91c1c'); break;
    case 'dash': audio.sfx('trot', it.group.position, .35); kick(it, .8, 4); { const c = it.group.position; floatText('덜컹덜컹!', c.x, 1.3, c.z, '#7c2d12'); } break;
    case 'crash': shakeScreen(.15); audio.sfx('thud', it.group.position); kick(it, 2, 6); floatText('쾅! 급정거', e.x, 1.4, e.z, '#b91c1c'); puff(e.x, .2, e.z, '#d8c29a', 10, 1, .9); break;
    case 'fling': floatText('휙!', it.group.position.x, 1.2, it.group.position.z, '#c2410c'); trail(it); break;
    case 'roll': floatText('데굴', it.group.position.x, 1.2, it.group.position.z, '#ea580c'); break;
    case 'sorted': { audio.sfx('cover'); ripple(e.x, e.z, .6, '#22c55e', .7); floatText({ darai: '다라이 쏙!', walker: '장바구니 쏙!', shoe: '신발 자리 착!' }[e.into] || '쏙!', e.x, 1.1, e.z, '#2f6b4f'); break; }
    case 'wrong-sort': { floatText('그기 아이다!', e.x, 1.3, e.z, '#d6342c'); shakeScreen(.2); setTimeout(() => { if (mode === 'play') halmae.say(pick(LINES.wrongSort, sim?.wrong || 0), true); }, 250); break; }
    case 'mill': { market.mill?.playGag?.(); audio.sfx('mill'); shakeScreen(.12); const z = stage.mill?.zone; if (z) ripple((z.minX + z.maxX) / 2, (z.minZ + z.maxZ) / 2, 1.8, '#e8a33a', 1); floatText(`쿵더쿵! ${stage.mill.len}초 동안 소리 숨김`, -1.2, 2.2, -2.2, '#b45309'); break; }
    case 'masked': { const now = performance.now(); if (now - (handleEvent.lastMask || 0) > 600 && e.x != null) { handleEvent.lastMask = now; floatText('쿵더쿵에 묻힘', e.x, 1.3, e.z, '#b45309'); } break; }
    case 'tiller': it.asset.playGag?.(); audio.sfx('engine', it.group.position); kick(it, 1.5, 6); { const c = it.group.position; floatText('부르릉!', c.x, 1.3, c.z, '#7c2d12'); puff(c.x, .4, c.z, '#6b7280', 12, 1, 1.2); } break;
    case 'putt': audio.sfx('putt', it.group.position); kick(it, .5, 8); puff(it.group.position.x, .6, it.group.position.z, '#9ca3af', 3, .5, .8); break;
    case 'park': floatText('끼익', it.group.position.x, 1.1, it.group.position.z, '#475569'); break;
    case 'broadcast': it.asset.playGag(); audio.sfx('broadcast', it.group.position); kick(it, 1, 2); break;
    case 'wave': ripple(e.x, e.z, e.r, '#f97316', 1.1); audio.sfx('wave'); break;
    case 'lid': it.asset.playGag(); audio.sfx('clang', it.group.position, .5); kick(it, 1.2, 3); break;
    case 'rice': it.asset.playGag(); audio.sfx('rice', it.group.position); kick(it, 1.4, 4); { const c = it.group.position; puff(c.x, .3, c.z + .3, '#fffaf0', 26, .9, 1.2); floatText('쏴아아', c.x, 1.2, c.z, '#92400e'); } break;
    case 'ring': { audio.sfx('ding'); setTimeout(() => audio.sfx('star'), 180); floatText('금가락지!', e.x, 1.5, e.z, '#b45309'); ripple(e.x, e.z, 1.2, '#facc15', .7); makeRingMesh(); break; }
    case 'wrong': { floatText('텅 비었다!', e.x, 1.3, e.z, '#d6342c'); shakeScreen(.25); setTimeout(() => { if (mode === 'play') halmae.say(pick(LINES.wrongBox, sim?.wrong || 0), true); }, 300); break; }
    case 'steam': it.asset.playGag(); audio.sfx('steam', it.group.position); kick(it, -1.5, 0); break;
    case 'pop': {
      it.asset.playGag(); audio.sfx('pop', it.group.position); shakeScreen(.6); hitStop(160); kick(it, 4, 0);
      for (const o of items) if (o !== it && o.group.position.distanceTo(it.group.position) < TUNE.blastRadius + .5) kick(o, 2, 4);
      { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
      ripple(e.x, e.z, TUNE.blastRadius, '#ef4444', .7);
      puff(e.x, .8, e.z, '#fff7dc', 60, 4, 1.8);
      break;
    }
    case 'noise': {
      if (e.type) { const k = e.id ?? e.type; const n = noiseBy.get(k) || { type: e.type, id: e.id, sum: 0 }; n.sum += e.amount; noiseBy.set(k, n); }
      if (e.amount >= 2) ripple(e.x, e.z, Math.min(2.2, .4 + e.amount / 25), '#eab308', .7, .035);
      halmaeReact(e);
      break;
    }
    case 'hit': { // 규칙 소리가 없는 일반 충돌: 재질과 세기에 맞는 녹음을 내요
      audio.impact(e.a, e.b, e.speed, e);
      const l = audio.hitLevel(e.speed);
      if (it && l > .25) kick(it, .6 + 1.6 * l, 2);
      if (l > .4 && (e.a === 'dirt' || e.b === 'dirt') && e.y < .4) puff(e.x, .04, e.z, '#d8c29a', Math.round(2 + 6 * l), .4 + .5 * l, .5);
      break;
    }
    case 'drop': { const c = it.group.position; audio.sfx('swoosh', c, .7); floatText('툭!', c.x, c.y + .35, c.z, '#c2410c'); trail(it, '#fff6d8', .5); break; } // 소년이 손을 놓아요
    case 'lever': { // 널뛰기: 널이 출렁이며 얹은 물건이 휙
      const c = it.group.position; it.asset.playGag?.(e.ratio || 1);
      audio.impact('wood', 'wood', 5, c); audio.sfx('hop', c, .9); hitStop(60);
      floatText(`널뛰기! ×${e.ratio}`, c.x, 1.0, c.z, '#b45309'); puff(c.x, .05, c.z, '#d8c29a', 10, .9, .6);
      for (const l of e.launched || []) { const tg = itemById(l.id); if (tg) trail(tg, '#fde68a', 1.2); }
      break;
    }
    case 'gam-drop': { // 홍시를 맞혔어요
      if (it.asset.parts?.stem) it.asset.parts.stem.visible = false;
      const c = it.group.position; audio.sfx('pop', c, .25); floatText('맞혔다!', c.x, c.y + .45, c.z, '#c2410c');
      for (let i = 0; i < 3; i++) setTimeout(() => puff(c.x, c.y + .3, c.z, '#6f9a3a', 4, .8, .8), i * 60); // 잎이 떨어져요
      break;
    }
    case 'splat': { const ok = e.into === 'basket'; audio.impact('cloth', ok ? 'wood' : 'dirt', 2, it.group.position); floatText(ok ? '쏙!' : '철퍼덕', e.x, .6, e.z, ok ? '#15803d' : '#b45309'); if (!ok) puff(e.x, .05, e.z, '#e8551a', 6, .5, .5); kick(it, 2, 0); break; }
    case 'kick': { // 호족반이 들썩이며 튕김
      it.asset.playGag?.(); kick(it, -2.6, 4); const c = it.group.position;
      audio.impact('wood', 'dirt', 4, c); audio.sfx('hop', c, .7);
      floatText('들썩!', c.x, .9, c.z, '#15803d'); puff(c.x, .05, c.z, '#d8c29a', 8, .8, .6);
      const tg = itemById(e.target); if (tg) trail(tg);
      break;
    }
    case 'pump': { it.asset.playGag?.(); audio.sfx('pump', it.group.position); kick(it, .8, 2); floatText('펌프질!', it.handleAt.x, 1.6, it.handleAt.z, '#1d4ed8'); break; }
    case 'water': { it.stream.visible = true; it.flowEnd = e.t + TUNE.waterTime; audio.sfx('splash', it.target); ripple(e.x, e.z, .9, '#38bdf8', .8); break; }
    case 'douse': {
      audio.sfx('sizzle', it.group.position); floatText('치익! 불 꺼짐', e.x, 1.1, e.z, '#0369a1');
      puff(e.x, .6, e.z, '#f1f5f9', 26, 1.4, 1.6); ripple(e.x, e.z, 1.1, '#38bdf8', .7);
      if (it.asset.parts?.ember) it.asset.parts.ember.visible = false;
      if (it.asset.parts?.steam) it.asset.parts.steam.visible = false;
      halmae.say(LINES.douse); kick(it, 1.4, 2);
      break;
    }
    case 'whistle': {
      it.asset.playGag?.(); audio.sfx('whistle', it.group.position, e.covered ? .5 : 1); shakeScreen(e.covered ? .15 : .35); kick(it, 2, 6);
      const c = it.group.position; floatText(e.covered ? '삐이익… (덮어서 절반)' : '삐이이익!!', c.x, 1.3, c.z, '#dc2626'); ripple(c.x, c.z, 2.4, '#ef4444', .9);
      if (e.covered) halmae.say(LINES.whistle);
      break;
    }
    case 'topple': { // 짐자전거가 쓰러지며 말통이 굴러가요
      it.fallT = e.t; if (it.asset.parts?.load) it.asset.parts.load.visible = false;
      const c = it.group.position; audio.sfx('thud', c); audio.impact('metal', 'dirt', 5, c); hitStop(70);
      floatText('와장창!', c.x, 1.2, c.z, '#7c2d12'); puff(c.x, .1, c.z - .3, '#d8c29a', 16, 1.4, .9); shakeScreen(.15);
      break;
    }
    case 'fling': { // 리어카 손잡이가 솟아요
      it.flingT = e.t; const c = it.group.position;
      audio.impact('metal', 'wood', 5, c); audio.sfx('hop', c, .8); kick(it, 1.5, 0);
      const [tx, tz] = toWorld(it.pl, 0, TUNE.cartHandle); floatText('번쩍!', tx, 1.2, tz, '#c2410c'); puff(c.x, .05, c.z, '#d8c29a', 10, 1, .7);
      for (const o of items) if (o.riderOf === it) trail(o, '#fde68a', 1.2);
      break;
    }
    case 'bang': { it.asset.playGag(); const c = it.group.position; audio.sfx('clang', c, 1); audio.impact('metal', 'metal', 6, c); shakeScreen(.2); floatText('쾅!', c.x, 1.9, c.z, '#334155'); ripple(c.x, c.z, 1.6, '#64748b', .6); break; }
    case 'catch': { audio.sfx('ding'); setTimeout(() => audio.sfx('star'), 160); floatText('쏙! 소쿠리에', e.x, 1.1, e.z, '#15803d'); ripple(e.x, e.z, 1, '#22c55e', .7); if (it) kick(it, 1.5, 3); break; }
    case 'bell': { const c = it.group.position; audio.sfx('bell', c); kick(it, .8, 3); floatText('따르릉!', c.x, 1.4, c.z, '#0369a1'); ripple(c.x, c.z, 1.1, '#38bdf8', .5); break; }
    case 'tv': {
      it.asset.playGag?.(); const c = it.group.position; kick(it, 1.2, 3);
      if (e.channel === 'trot') { audio.sfx('trot', c); floatText('♪ 뽕짝 트로트', c.x, 1.4, c.z, '#be185d'); ripple(c.x, c.z, 1.6, '#f472b6', 1.2); }
      else { audio.sfx('tvstatic', c); floatText('지지지직…', c.x, 1.4, c.z, '#475569'); shakeScreen(.12); }
      break;
    }
    case 'note': { renderScore(e.idx); const n = $('score').children[e.idx - 1]; if (n) n.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1.08)' }], { duration: 260 }); audio.sfx('star'); break; }
    case 'note-reset': { renderScore(sim?.melody.idx || 0); const s = $('score'); s.classList.remove('reset'); void s.offsetWidth; s.classList.add('reset'); floatText('악보 처음부터!', HALMAE_HEAD.x, 1.5, HALMAE_HEAD.z, '#d6342c'); break; }
    case 'melody': { renderScore(4, true); setTimeout(() => { if (mode === 'play' || mode === 'result') halmae.say(LINES.lullaby, false); }, 200); focusHalmae(1.5); ripple(HALMAE_HEAD.x, HALMAE_HEAD.z, 2, '#f9a8d4', 1.4); break; }
    case 'hum': { const c = it.group.position; it.asset.playGag(); audio.sfx('hum', (e.n || 1) - 1); kick(it, .5, 2); floatText(e.n >= 2 ? `우웅~ (${e.n}/3)` : '우웅~', c.x, 1.4, c.z, '#92400e'); ripple(c.x, c.z, 1.3, '#f59e0b', 1.2); break; }
    case 'harmony': {
      audio.sfx('harmony'); ripple(HALMAE_HEAD.x, HALMAE_HEAD.z, 2.4, '#fbbf24', 1.6); floatText('장독 화음! 스르르…', HALMAE_HEAD.x, 1.7, HALMAE_HEAD.z, '#b45309');
      setTimeout(() => { if (mode === 'play' || mode === 'result') halmae.say(LINES.harmony, false); }, 300); focusHalmae(1.3); wackyToast('harmony'); break;
    }
    case 'sniff': { const c = it.group.position; kick(it, .6, 3); floatText('킁킁?', c.x, 1.2, c.z, '#92400e'); break; }
    case 'fetch': { const c = it.group.position; it.asset.playGag(); audio.sfx('woof', c); kick(it, 1, 3); floatText('덥석! 휙~', c.x, 1.3, c.z, '#b45309'); wackyToast('fetch'); break; }
    case 'bark': { const c = it.group.position; it.asset.playGag(); audio.sfx('bark', c); kick(it, 1.2, 4); shakeScreen(.1); floatText('멍멍멍!', c.x, 1.4, c.z, '#7c2d12'); ripple(c.x, c.z, 1.4, '#f97316', .7); break; }
    case 'mosquito': showMosq(); floatText('앵~', e.x, 1.5, e.z, '#334155'); break;
    case 'buzz': audio.sfx('mosquito', new THREE.Vector3(HALMAE_HEAD.x, .9, HALMAE_HEAD.z)); doFlinch(.3); setTimeout(() => { if (mode === 'play' && sim && sim.gauge < 60) halmae.say(LINES.mosquito, false); }, 500); break;
    case 'shoo': audio.sfx('swoosh'); floatText(e.by === 'steam' ? '김에 휙! 모기 퇴치' : e.by === 'pop' ? '뻥! 모기 퇴치' : '바람에 휙! 모기 퇴치', e.x, e.y + .5, e.z, '#0f766e'); wackyToast('shoo'); break;
    case 'mosq-leave':
      if (e.why === 'bite') { floatText('따끔! +' + TUNE.mosqBite, HALMAE_HEAD.x, 1.2, HALMAE_HEAD.z, '#d6342c'); doFlinch(.6); setTimeout(() => { if (mode === 'play') halmae.say(LINES.mosquitoBite, false); }, 300); hideMosq(); }
      else if (e.why === 'covered') { floatText('덮여서 못 무네', HALMAE_HEAD.x, 1.2, HALMAE_HEAD.z, '#0f766e'); hideMosq(); }
      else hideMosq();
      break;
    case 'bump-halmae': floatText('할매를 건드림!', HALMAE_HEAD.x, 1.3, HALMAE_HEAD.z, '#d6342c'); break;
    case 'rain': rain.visible = true; audio.sfx('rain'); break;
    case 'wake': break;
    case 'end': onEnd(e); break;
  }
}
// 화면 연출: 큰 연쇄 글자, 화면 흔들림, 판 시작 배너, 게이지 얼굴
let comboTimer = 0;
function showCombo(n, name) {
  const el = $('combo');
  el.innerHTML = `<b>연쇄 ${n}!</b>${name ? `<small>${name}</small>` : ''}`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  el.style.setProperty('--hue', Math.min(n, 8) * 9);
  clearTimeout(comboTimer); comboTimer = setTimeout(() => el.classList.remove('on'), 1100);
}
let shake = 0;
function shakeScreen(amount) { if (prefs.shake) shake = Math.max(shake, amount); }
function showBanner() {
  if (briefForce) return; // 14차: 안내를 펼쳐 보여 주는 첫 방문에는 같은 내용의 가운데 배너를 생략해요
  const el = $('banner');
  const fresh = stage.unlock.map(t => PROPS[t].name).join(', ');
  el.innerHTML = `<small>${stage.id}판</small><b>${stage.name}</b><p>${stage.brief}</p>` +
    `<div class="banner-tags">${fresh ? `<span>새 소품: ${fresh}</span>` : ''}${stage.hands ? `<span>${UI.hand} 던지기 ${stage.hands}번</span>` : ''}${(stage.obstacles || []).length ? `<span>고정 장애물 ${stage.obstacles.length}개</span>` : ''}</div>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(showBanner.t); showBanner.t = setTimeout(() => el.classList.remove('on'), 2600);
}
const FACES = [[99.95, 'wake'], [90, 'hot'], [60, 'warn'], [30, 'stir'], [0, 'calm']];
// 게이지 얼굴: 할매 표정 레퍼런스 시트(9표정 × A·C)에서 얼굴만 잘라서 보여 줘요.
const FACE_COL = { calm: 1, stir: 2, warn: 3, hot: 6, wake: 4 }; // 잠, 뒤척, 오잉?, 투덜, 놀람
function setFacePhoto(el, f) {
  const base = A.assetBase();
  if (!base) { el.innerHTML = FACES_SVG[f]; return; }
  const size = el.clientWidth || 42, crop = 176, k = size / crop;
  const row = (save.variant || 'A') === 'C' ? 1 : 0;
  const x0 = FACE_COL[f] * 200 + 12, y0 = row ? 446 : 148;
  el.classList.add('photo'); el.innerHTML = '';
  el.style.backgroundImage = `url(${base}characters/halmae/renders/halmae-expressions.webp)`;
  el.style.setProperty('--fs', `${1800 * k}px`); el.style.setProperty('--fx', `${-x0 * k}px`); el.style.setProperty('--fy', `${-y0 * k}px`);
}
function setGaugeFace(g) {
  const f = FACES.find(([v]) => g >= v)[1], el = $('gauge-face');
  if (el.dataset.f !== f) { el.dataset.f = f; setFacePhoto(el, f); }
  document.querySelector('.meters').classList.toggle('shaky', g >= 60 && g < 99.95);
  if (mode === 'play') setCrisis(g >= 90 && g < 99.95);
  updatePip(g);
}
// 위기 연출: 게이지가 처음 90을 넘으면 1.5초 동안 느리게 흐르고 할매 쪽으로 다가가요.
let slowmo = { until: 0, used: false }, crisis = false;
function setCrisis(on) {
  $('vignette').classList.toggle('on', on);
  if (on !== crisis) audio.duckAmbience(on);
  if (on && !crisis && !slowmo.used && stage?.goal !== 'wake') {
    slowmo.used = true; slowmo.until = performance.now() + 1500; chainCam.endT = 0; camEase = 12;
    focusHalmae(1.35); audio.sfx('heartbeat');
    setTimeout(() => { if (mode === 'play') endCine(); }, 1700);
  }
  if (!on && crisis && mode === 'play') endCine();
  crisis = on;
}

function pick(list, n) { return list[n % list.length]; }
// 할매 움찔: 소리가 클수록 몸이 더 크게 들썩이고 비틀려요. 크게 움찔하면 얼굴 캠이 커지며 바짝 다가가요.
const flinch = { y: 0, vy: 0, r: 0, vr: 0, base: null, side: 1 };
function doFlinch(s) {
  if (!halmae || !flinch.base) return;
  flinch.vy += 1.1 + 1.6 * s; flinch.side = -flinch.side; flinch.vr += flinch.side * (4 + 9 * s);
  if (s > .15) { const h = HALMAE_HEAD; floatText(s > .55 ? '움찔!!' : '움찔', h.x, 1.15 + s * .3, h.z, s > .55 ? '#d6342c' : '#b45309'); }
}
function tickFlinch(dt) {
  if (!halmae || !flinch.base) return;
  const h = Math.min(dt, 1 / 30);
  flinch.vy += (-9.8 * 3) * h * (flinch.y > 0 ? 1 : 0) - flinch.y * 120 * h * (flinch.y < 0 ? 1 : 0); flinch.y += flinch.vy * h;
  if (flinch.y < 0) { flinch.y = 0; flinch.vy = Math.abs(flinch.vy) > .6 ? -flinch.vy * .25 : 0; }
  flinch.vr += (-180 * flinch.r - 9 * flinch.vr) * h; flinch.r += flinch.vr * h;
  if (flinch.y === 0 && Math.abs(flinch.r) + Math.abs(flinch.vr) < 1e-3) { flinch.r = flinch.vr = 0; }
  const busy = mode !== 'play' && !(cut.on && mode === 'edit'); // 판 시작 잠꼬대 컷씬에서는 몸 들썩도 보여요
  halmae.root.position.y = flinch.base.y + (busy ? 0 : flinch.y * .5);
  halmae.root.rotation.x = flinch.base.rx + (busy ? 0 : flinch.r * .1);
}
// ── 할매 머리 위 표시 ──
// 잠잘 때는 Z가 떠오르고, 게이지가 오르면 땀방울이 맺혀 흘러요. 85를 넘으면 이마에 빨간 핏대가 뛰어요.
// 이모지 대신 캔버스에 직접 그린 그림이에요.
function markTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#3a2412'; g.lineWidth = 9;
  if (kind === 'z') {
    g.beginPath(); g.moveTo(22, 20); g.lineTo(106, 20); g.lineTo(106, 38); g.lineTo(52, 90); g.lineTo(108, 90); g.lineTo(108, 110); g.lineTo(20, 110); g.lineTo(20, 92); g.lineTo(74, 40); g.lineTo(22, 40); g.closePath();
    g.fillStyle = '#d9efff'; g.fill(); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.moveTo(30, 29); g.lineTo(96, 29); g.stroke();
  } else if (kind === 'sweat') {
    g.beginPath(); g.moveTo(64, 10); g.bezierCurveTo(80, 44, 102, 64, 102, 84); g.arc(64, 84, 38, 0, Math.PI); g.bezierCurveTo(26, 64, 48, 44, 64, 10); g.closePath();
    g.fillStyle = '#7cc8ff'; g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(50, 82, 8, 14, -.3, 0, 7); g.fill();
  } else { // 핏대: 네 갈래로 꺾인 빨간 표시
    g.lineWidth = 22; g.strokeStyle = '#3a2412';
    const arms = () => { for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(64 + sx * 14, 64 + sy * 44); g.quadraticCurveTo(64 + sx * 14, 64 + sy * 14, 64 + sx * 44, 64 + sy * 14); g.stroke(); } };
    arms(); g.lineWidth = 11; g.strokeStyle = '#e23b3b'; arms();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const MARK_TEX = {};
const mood = { list: [], zT: 0, sweatT: 0, vein: null, head: new THREE.Vector3() };
function spawnMark(kind, size, life, vel, off = [0, 0, 0], grav = 0) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: MARK_TEX[kind] ??= markTex(kind), transparent: true, depthTest: false, depthWrite: false }));
  m.renderOrder = 6; m.scale.setScalar(size);
  m.position.copy(mood.head).add(new THREE.Vector3(...off)); scene.add(m);
  mood.list.push({ m, t: 0, life, vel: new THREE.Vector3(...vel), grav, size, kind, phase: Math.random() * 6 });
}
function clearMood() { for (const k of mood.list) { scene.remove(k.m); k.m.material.dispose(); } mood.list.length = 0; if (mood.vein) mood.vein.visible = false; }
function sweatBurst(n) { for (let i = 0; i < n; i++) { const sd = i % 2 ? 1 : -1; spawnMark('sweat', .13 + Math.random() * .06, 1.1, [sd * (.5 + Math.random() * .6), .9 + Math.random() * .6, (Math.random() - .5) * .4], [sd * .18, .22, 0], 3.2); } }
function tickMood(dt) {
  const live = halmae && !cut.on && (mode === 'edit' || mode === 'play');
  if (halmae) { halmae.bones.head.getWorldPosition(mood.head); mood.head.y += .18; }
  const g = mode === 'play' && sim ? sim.gauge : 0;
  if (live) {
    mood.zT -= dt;
    if (g < 30 && mood.zT <= 0) { mood.zT = g < 10 ? 1.1 : 1.7; spawnMark('z', .22, 2.4, [.12, .32, .05], [.12, .12, 0]); }
    mood.sweatT -= dt;
    if (g >= 30 && mood.sweatT <= 0) {
      mood.sweatT = g >= 85 ? .22 : g >= 60 ? .5 : 1.2;
      const sd = Math.random() < .5 ? -1 : 1, big = g >= 60 ? .17 : .12;
      spawnMark('sweat', big, 1.2, [sd * .15, .35, 0], [sd * (.12 + Math.random() * .08), .16 + Math.random() * .06, .04], 1.6);
    }
  }
  const showVein = live && g >= 85 && g < 99.95;
  if (showVein && !mood.vein) { mood.vein = new THREE.Sprite(new THREE.SpriteMaterial({ map: MARK_TEX.vein ??= markTex('vein'), transparent: true, depthTest: false, depthWrite: false })); mood.vein.renderOrder = 6; mood.vein.layers.set(1); scene.add(mood.vein); }
  if (mood.vein) {
    mood.vein.visible = showVein;
    if (showVein) { const p = performance.now() / 1000; mood.vein.position.copy(mood.head).add(new THREE.Vector3(-.12, .14, .05)); mood.vein.scale.setScalar(.17 * (1 + .22 * Math.max(0, Math.sin(p * 14)))); }
  }
  for (let i = mood.list.length - 1; i >= 0; i--) {
    const k = mood.list[i]; k.t += dt;
    k.vel.y -= k.grav * dt; k.m.position.addScaledVector(k.vel, dt);
    if (k.kind === 'z') { k.m.position.x += Math.sin(k.t * 3 + k.phase) * .003; k.m.scale.setScalar(k.size * (1 + k.t * .55)); k.m.material.rotation = Math.sin(k.t * 2 + k.phase) * .25; }
    else k.m.scale.set(k.size * (1 - k.t * .2), k.size * (1 + k.t * .25), 1);
    k.m.material.opacity = Math.min(1, k.t * 6, (k.life - k.t) * 3);
    if (k.t >= k.life) { scene.remove(k.m); k.m.material.dispose(); mood.list.splice(i, 1); }
  }
}

// ── 아슬아슬! ──
// 게이지가 85를 넘었다가 0.45초 동안 더 오르지 않으면, 잠깐 느려지며 "아슬아슬!" 도장이 찍혀요. 판마다 한 번이에요.
const near = { peak: 0, lastRise: 0, shown: false };
function tickNearMiss() {
  if (mode !== 'play' || !sim || sim.result || stage?.goal === 'wake') return;
  const g = sim.gauge;
  if (g > near.peak + .01) { near.peak = g; near.lastRise = sim.t; }
  if (near.shown || near.peak < 85 || g >= 99.95 || sim.t - near.lastRise < .45) return;
  near.shown = true;
  slowmo.until = performance.now() + 1200;
  const el = $('nearmiss'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(tickNearMiss.t); tickNearMiss.t = setTimeout(() => el.classList.remove('on'), 1500);
  audio.sfx('phew'); sweatBurst(7); doFlinch(.5); pipZoom(1800);
  chainCam.endT = 0; focusHalmae(1.5);
  setTimeout(() => { if (mode === 'play' && !crisis) endCine(); }, 1500);
}

// ── 연쇄 카메라 ──
// 연쇄가 이어지면 카메라가 방금 움직인 소품 쪽으로 부드럽게 따라가요. 1.4초 동안 다음 연쇄가 없으면 원래 시점으로 돌아와요.
const chainCam = { last: 0, endT: 0 };
function chainCamTo(it) {
  if (!it || cut.on || crisis || mode !== 'play' || !prefs.chainCam) return;
  const now = sim ? sim.t : 0; // 시뮬레이션 시각 기준이라 느린 기기나 슬로모션에서도 박자가 같아요
  chainCam.endT = now + 1.4;
  // 15차: 연쇄가 빠르게 이어질 때 카메라가 이리저리 흔들렸어요. 다시 겨누는 간격을 0.35초→0.6초로, 따라가는 속도와 확대를 낮췄어요.
  if (chainCam.last && now - chainCam.last < .6) return;
  chainCam.last = now; camEase = 3.2;
  const p = it.group.position.clone(); p.y += .3;
  if (halmae) p.lerp(mood.head, .25); // 할매도 화면 안에 남게 조금 당겨요
  focusAt(p, 1.2);
}
function tickChainCam() {
  if (!chainCam.endT || !sim || sim.t < chainCam.endT) return;
  chainCam.endT = 0; if (!crisis) endCine();
  setTimeout(() => { if (!chainCam.endT) camEase = 12; }, 900);
}
let pipZoomT = 0;
function pipZoom(ms) {
  if (!pip.on) return;
  const el = pip.el;
  if (!el.classList.contains('zoom')) { el.classList.add('zoom'); audio.sfx('rec'); requestAnimationFrame(placeFaceCam); }
  clearTimeout(pipZoomT); pipZoomT = setTimeout(() => el.classList.remove('zoom'), ms);
}
function halmaeReact(e) {
  const g = e.gauge, rs = reactState;
  if (g >= 99.95) return;
  if (e.amount >= 1.5) doFlinch(Math.min(1, e.amount / 25));
  if (e.amount >= 12 || g >= 60) pipZoom(g >= 85 ? 2600 : 1700);
  const now = sim.t;
  const lvl = g >= 90 ? 3 : g >= 60 ? 2 : g >= 30 ? 1 : 0;
  if (lvl === 0) return;
  if (now - rs.last < 1.3 && lvl <= rs.level) return;
  rs.last = now; rs.level = lvl;
  let line;
  const propLine = e.type && LINES.prop[e.type] && !rs.propSaid.has(e.type) ? LINES.prop[e.type] : null;
  if (lvl === 3) { halmae.react(2); halmae.expr('angry', .2); line = pick(LINES.brink, rs.lastLine++); audio.sfx('oing'); }
  else if (lvl === 2) { halmae.react(2); line = propLine || pick(LINES.annoyed, rs.lastLine++); }
  else { halmae.react(1); line = propLine || pick(LINES.stir, rs.lastLine++); }
  if (propLine) rs.propSaid.add(e.type);
  setTimeout(() => { if (mode === 'play') halmae.say(line, lvl === 3); }, 350);
  audio.duckBgm(g >= 60);
}

let lastWakeLine = '';
// 13판: 판이 끝나면 자물쇠 다이얼에 들은 번호 3개를 넣어요.
const whisperHeard = [];
function askCode() {
  return new Promise(res => {
    const box = document.createElement('div'); box.className = 'code-dial';
    const fill = params.has('solution') ? stage.code : [0, 0, 0];
    box.innerHTML = `<div class="code-card"><b>외상 장부 자물쇠</b><p>할매가 잠꼬대로 말한 번호를 맞춰요.</p><div class="dials">${fill.map((d, i) => `<div class="dial"><button data-i="${i}" data-d="1">▲</button><span>${d}</span><button data-i="${i}" data-d="-1">▼</button></div>`).join('')}</div><button class="primary open">열기</button></div>`;
    const v = [...fill];
    box.querySelectorAll('.dial button').forEach(b => b.onclick = () => { const i = +b.dataset.i; v[i] = (v[i] + +b.dataset.d + 10) % 10; b.parentElement.querySelector('span').textContent = v[i]; audio.sfx('click'); });
    box.querySelector('.open').onclick = () => { box.remove(); res(v.join('') === stage.code.join('')); };
    document.body.appendChild(box);
    if (params.has('solution') && !params.has('dialshot')) setTimeout(() => box.querySelector('.open').click(), 1200);
  });
}
async function onEnd(e) {
  let earlyDiag = null;
  if (stage.goal === 'whisper' && e.ok) { const right = await askCode(); if (!right) e = { ...e, ok: false, reason: 'wrongCode' }; else audio.sfx('clear'); }
  const result = { ok: e.ok, reason: e.reason };
  const stats = sim.stats();
  mode = 'result';
  updatePlayButton();
  const sigs = save.sigs[stage.id] || [];
  const { stars, signature } = starsFor(stage, result, stats, sigs);
  let msg = '';
  const variant = save.variant;
  const wakeLines = LINES.wake[variant];
  if (e.reason === 'woke' || e.reason === 'woke-without-pop') {
    audio.stopBgm();
    // 기상 컷씬: 5판(깨우기)은 판 대사 그대로, 나머지 판은 기상 컷씬 목록에서 돌려 가며 골라요.
    const scene = stage.goal === 'wake' ? WAKE_SCENES[0] : drawWake();
    const line = stage.goal === 'wake'
      ? (e.ok ? (stats.chainTypes.length >= 8 ? LINES.stage5Win8 : stats.chain >= 6 ? LINES.stage5Win6 : LINES.stage5Win) : wakeLines[0])
      : lineFor(scene.line, variant);
    const after = stage.goal === 'wake' ? '' : lineFor(scene.after, variant);
    lastWakeLine = [line, after].filter(Boolean).join('\n'); cut.wakeId = scene.id;
    audio.sfx('wake'); setCrisis(false); updatePip(100); audio.setAmbience(null);
    // 과감한 깸 연출: 검은 띠 + 번쩍 + 얼굴 클로즈업(깜짝) → 마당으로 빠져서 벌떡 일어나는 개그
    const tk = ++cut.token; cut.on = true; cut.skipped = false; cut.wakers = [];
    document.body.classList.add('cutting'); $('cut').classList.remove('hidden'); cutBars(true, '', true);
    setPip(false);
    // 이슈 #40 1단계: 실패가 확정되면 컷 도중에도 「고쳐서 다시」를 눌러 바로 편집으로 돌아가요.
    // 진단·실패 횟수는 지금 한 번만 계산해요(컷을 끊어도 한 번만 세요).
    if (!(stage.goal === 'wake' && e.ok)) { earlyDiag = diagnose(false, e); armCutFix(tk, scene.id); }
    if (scene.pre) { faceShot(1.3, 1.0); await playBeats(scene.pre, () => tk === cut.token, true); }
    if (tk !== cut.token) return;
    faceShot(1.05, .8); shakeScreen(.9); audio.sfx('cutin');
    const gag = halmae.playGag(line); startWakeMoves(scene, after);
    if (player) { player.stopHands(); placeBoyOts(); } // 할매가 일어나며 소년 쪽으로 돌아봐요
    setTimeout(() => { if (tk !== cut.token) return; if (player) { otsOn('halmae'); player.pose(stage.goal === 'wake' && e.ok ? 'cheer' : 'flinch'); } else { cut.shot = 'yard'; focusHalmae(1.9); } cutBars(true, line, !(stage.goal === 'wake' && e.ok)); audio.sfx('drum'); }, 1100);
    await Promise.race([Promise.all([gag, wait(4100 + (scene.hold || 0))]), cutFix.aborted]);
    if (tk !== cut.token) return; // 컷 도중 「고쳐서 다시」를 눌렀어요. 이 시도의 결과창은 띄우지 않아요.
    disarmCutFix();
    { cut.on = false; cut.shot = 'yard'; otsOff(); cutBars(false); document.body.classList.remove('cutting'); setTimeout(() => { if (!cut.on) $('cut').classList.add('hidden'); }, 400); }
    if (stage.goal === 'wake' && e.ok) { halmae.expr('smug', .3); setTimeout(() => halmae.expr('pleased', .3), 1400); }
    msg = stage.goal === 'wake' ? (e.ok ? '할매가 저녁 드시러 일어나셨어요!' : '할매는 깼지만 뻥튀기가 안 터졌어요.\n뻥튀기를 터뜨려서 깨워야 해요.') : lastWakeLine.replace(/\n/g, ' ');
  } else if (e.ok) {
    setCrisis(false); focusHalmae(1.6);
    msg = pick(LINES.clear, stage.id);
    halmae.expr('pleased', .4);
    audio.sfx('clear');
    if (player) { // 소년 등 뒤에서: 할매는 계속 쿨쿨, 소년은 조용히 주먹을 불끈
      player.stopHands(); setPip(false);
      const tk = ++cut.token; cut.on = true; cut.skipped = false; cut.wakers = [];
      document.body.classList.add('cutting'); $('cut').classList.remove('hidden');
      otsOn(); player.pose('peek', true); cutBars(true, msg, false);
      setTimeout(() => { if (tk === cut.token) player.pose('cheer'); }, 700);
      await cutWait(2100);
      if (tk === cut.token) { cut.on = false; cut.shot = 'yard'; otsOff(); cutBars(false); document.body.classList.remove('cutting'); setTimeout(() => { if (!cut.on) $('cut').classList.add('hidden'); }, 400); }
    } else { halmae.say(msg, false); await wait(1600); }
  } else {
    setCrisis(false);
    audio.sfx('fail');
    await wait(e.reason === 'rain' ? 1800 : 900);
  }
  const quote = (e.reason === 'woke' || e.reason === 'woke-without-pop' || e.ok) && msg && !/할매가 저녁|뻥튀기가 안/.test(msg) ? msg : (e.reason === 'woke' || e.reason === 'woke-without-pop') ? lastWakeLine : '';
  if (mode !== 'result') return;
  const reasonText = {
    goal: '', broken: '장독이 깨졌어요. 세게 부딪히지 않게 해 보세요.',
    timeout: stage.goal === 'melody' ? `악보를 ${sim?.melody.best || 0}칸까지 채웠어요. 깡 → 따르릉 → 쨍 → 노래 순서를 맞춰 보세요.` : '시간이 다 됐어요. 연쇄가 목표까지 닿지 않았어요.',
    rain: '소나기가 왔는데 아직 처마 밑에 안 들어간 물건이 있어요.',
    melody: '',
    restless: '번호는 들었지만 15초 안에 할매를 다시 재우지 못했어요. TV 트로트를 켜 보세요.',
    wrongCode: `자물쇠가 안 열려요. 할매가 말한 번호는 ${stage.code ? stage.code.join(' ') : ''}였어요.`,
    budget: '엽전이 모자라요.',
    shattered: '놋주발이 떨어져 깨졌어요. 리어카가 던지는 쪽을 바꾸거나, 떨어지는 길을 막아 보세요.',
  }[e.reason];
  if (reasonText) msg = reasonText;
  if (msg === quote) msg = '';
  msg = [msg, earlyDiag ?? diagnose(result.ok, e)].filter(Boolean).join('\n');
  tutResult(result.ok);
  showResult(result.ok, stars, msg, signature, stats, quote, e);
}
const wait = ms => new Promise(r => setTimeout(r, ms));

function showResult(ok, stars, msg, signature, stats, quote = '', e = {}) {
  const q = $('result-quote');
  q.textContent = quote; q.classList.toggle('hidden', !quote);
  q.classList.toggle('angry', !ok || (e.reason === 'woke' && stage.goal !== 'wake'));
  $('result-score').innerHTML = [`연쇄 ${stats.chain}`, `소품 ${stats.chainTypes.length}종`, `게이지 최고 ${Math.round(stats.maxGauge)}`, `${(sim?.t ?? 0).toFixed(1)}초`].map(t => `<span>${t}</span>`).join('');
  const best = save.stars[stage.id] || [];
  if (ok) {
    const merged = [...new Set([...best, ...stars])].sort();
    save.stars[stage.id] = merged;
    const sigs = save.sigs[stage.id] || [];
    if (signature && !sigs.includes(signature)) sigs.push(signature);
    save.sigs[stage.id] = sigs;
    save.open = Math.max(save.open, Math.min(STAGES.length, stage.id + 1));
    writeSave();
  }
  const wk = ok ? (stats.wacky || []).filter(k => WACKY[k]) : [];
  if (wk.length) { save.wacky[stage.id] = [...new Set([...(save.wacky[stage.id] || []), ...wk])]; writeSave(); }
  const st = $('result-wacky'); st.classList.toggle('hidden', !wk.length);
  if (wk.length) { st.innerHTML = `<b>기상천외 클리어!</b><small>${wk.map(k => WACKY[k]).join(' · ')}</small>`; st.classList.remove('stamp-in'); void st.offsetWidth; st.classList.add('stamp-in'); setTimeout(() => audio.sfx('drum'), 500); }
  $('result-title').textContent = ok ? (stage.goal === 'wake' ? '뻥이요! 성공' : '성공!') : (stage.goal === 'wake' ? '아직이에요' : '할매가… 깼어요?');
  if (!ok && !/woke/.test(String(msg)) && msg && !msg.includes('문디') && !msg.includes('서래이') && !msg.includes('시끼') && !msg.includes('할배')) $('result-title').textContent = '실패';
  const total = ok ? save.stars[stage.id] : best;
  $('result-stars').innerHTML = [1, 2, 3].map(n => `<span class="${stars.includes(n) ? 'on' : ''}">★</span>`).join('');
  const s3 = stage.star3.text;
  $('result-list').innerHTML = [
    ['목표를 이뤄요', 1], ['처음 풀이와 다른 연쇄로 한 번 더 성공해요', 2], [s3, 3],
  ].map(([t, n]) => `<li class="${total.includes(n) ? 'on' : ''}">${t}</li>`).join('');
  let extra = ok ? `\n이번 연쇄: ${stats.order.map(t => PROPS[t]?.name || ({ mill: '방앗간 쿵더쿵', whisper: '할매 잠꼬대' })[t] || t).join(' → ')}` : '';
  const tutNote = tut.justDone; if (tut.justDone) { tut.justDone = false; extra += '\n잘했어요! 할매 잠 게이지가 낮을수록 할매가 푹 자요. 별 3개는 서로 다른 연쇄로 모아요.'; }
  $('result-msg').classList.toggle('tut-note', tutNote);
  $('result-msg').classList.toggle('diag', !ok && !!msg);
  $('result-msg').textContent = [msg, extra.trim()].filter(Boolean).join('\n');
  const next = $('result-next');
  next.classList.toggle('hidden', !ok);
  next.textContent = stage.id < STAGES.length ? '다음 판' : '스테이지 목록';
  $('result').classList.remove('hidden');
  stars.forEach((n, i) => setTimeout(() => audio.sfx('star'), 200 + i * 220));
}
$('result-retry').onclick = () => { stopPlay(); showDiag(); };
$('result-peek').onclick = () => { stopPlay(); showDiag(); peekHint(); };
$('result-next').onclick = async () => {
  $('result').classList.add('hidden');
  if (stage.id < STAGES.length) await loadStage(stage.id + 1);
  else { stopPlay(true); showSelect(); }
};

// ── 화면 전환 ──
// 스테이지 카드마다 목표 아이콘과 한 줄 목표를 붙여요.
const STAGE_LOOK = {
  basket: { goal: '몸빼 → 소쿠리' },
  stone: { goal: '고무신 → 댓돌' },
  broadcast: { goal: '방송 끝까지 잠 지키기' },
  eave: { goal: '빨래·고무신 → 처마 밑' },
  wake: { goal: '뻥튀기로 할매 깨우기' },
  defuse: { goal: '주전자 끓기 전 불 끄기' },
  find: { goal: '잠꼬대 듣고 가락지 찾기' },
  sabotage: { goal: '철수 장치 1수로 고치기' },
  melody: { goal: '깡 → 따르릉 → 쨍 → 노래' },
  mask: { goal: '쿵더쿵에 숨겨 쌀자루 옮기기' },
  sort: { goal: '김치·감·고무신 제자리' },
  phone: { goal: '8냥으로 전화벨 막기' },
  whisper: { goal: '잠꼬대로 번호 듣고 다시 재우기' },
  exit: { goal: '유모차 내보내고 전화벨 막기' },
  gam: { goal: '널뛰기로 홍시 맞히기' },
};
let selChapter = null;
function showSelect() {
  mode = 'idle'; setWind(null);
  $('hud').classList.add('hidden'); $('title').classList.add('hidden'); $('result').classList.add('hidden');
  const list = $('stage-list'); list.innerHTML = '';
  let total = 0;
  for (const s of STAGES) total += (save.stars[s.id] || []).length;
  // 장(chapter) 칸: 열린 판이 있는 마지막 장을 먼저 보여 줘요
  const chs = [...new Set(STAGES.map(s => s.chapter || 1))];
  const openCh = s => STAGES.some(x => (x.chapter || 1) === s && x.id <= save.open);
  if (!selChapter || !openCh(selChapter)) selChapter = chs.filter(openCh).pop() || 1;
  const tabs = $('chapter-tabs'); tabs.innerHTML = '';
  for (const c of chs) {
    const st = STAGES.filter(x => (x.chapter || 1) === c), got = st.reduce((n, x) => n + (save.stars[x.id] || []).length, 0);
    const t = document.createElement('button'); t.className = 'ch-tab'; t.setAttribute('aria-pressed', c === selChapter); t.disabled = !openCh(c);
    t.innerHTML = `${openCh(c) ? '' : '<i class="ch-lock">' + ICONS.lock + '</i>'}${CHAPTERS[c] || c + '장'} <small>★ ${got}/${st.length * 3}</small>`;
    t.onclick = () => { selChapter = c; audio.sfx('click'); showSelect(); };
    tabs.appendChild(t);
  }
  const shown = STAGES.filter(x => (x.chapter || 1) === selChapter);
  const soon = COMING.filter(x => x.chapter === selChapter && !STAGES.some(y => y.id === x.id));
  list.style.gridTemplateColumns = `repeat(${shown.length + soon.length}, 1fr)`;
  for (const s of shown) {
    const b = document.createElement('button');
    const got = save.stars[s.id] || [];
    const locked = s.id > save.open;
    const fresh = !locked && got.length === 0;
    const g = STAGE_LOOK[s.goal] || STAGE_LOOK.basket;
    b.className = `stage-btn st-${s.id}${locked ? ' locked' : ''}${fresh ? ' fresh' : ''}${got.length === 3 ? ' perfect' : ''}`;
    b.style.setProperty('--i', shown.indexOf(s));
    b.disabled = locked;
    b.innerHTML = `<span class="st-art" aria-hidden="true"><i class="st-icon">${stageArt(locked ? 'lock' : s.goal)}</i>${s.sunset ? '<i class="st-sun"></i>' : ''}${s.rainAt ? '<i class="st-rain"></i>' : ''}</span>`
      + `<span class="st-num">${s.id}</span>${fresh ? (s.id === 1 && !Object.keys(save.stars).length ? '<span class="st-new first">여기부터!</span>' : '<span class="st-new">도전!</span>') : ''}${(save.wacky[s.id] || []).length ? `<span class="st-wacky" title="${save.wacky[s.id].map(k => WACKY[k]).join(', ')}">기상천외</span>` : ''}`
      + `<span class="st-body"><b>${s.name}</b><em class="st-goal">${locked ? '앞 판을 깨면 열려요' : g.goal}</em><small>${locked ? '' : s.brief}</small></span>`
      + `<span class="s">${[1, 2, 3].map(n => `<i class="${got.includes(n) ? 'on' : ''}">★</i>`).join('')}</span>`;
    b.onmouseenter = () => { if (!locked) audio.sfx('tick'); };
    b.onclick = async () => { audio.sfx('click'); $('select').classList.add('hidden'); $('hud').classList.remove('hidden'); audio.unlockAudio(); await loadStage(s.id); };
    list.appendChild(b);
  }
  for (const s of soon) { // 만드는 중인 판
    const b = document.createElement('button');
    b.className = `stage-btn st-${s.id} locked soon`; b.disabled = true; b.style.setProperty('--i', shown.length + soon.indexOf(s));
    b.innerHTML = `<span class="st-art" aria-hidden="true"><i class="st-icon dim">${stageArt(s.goal)}</i><i class="st-soon">${stageArt('soon')}</i></span><span class="st-num">${s.id}</span>`
      + `<span class="st-body"><b>${s.name}</b><em class="st-goal">만드는 중이에요</em><small></small></span><span class="s"><i>★</i><i>★</i><i>★</i></span>`;
    list.appendChild(b);
  }
  $('star-total').innerHTML = `<i>★</i> ${total} <small>/ ${STAGES.length * 3}</small>`;
  $('select').classList.remove('hidden');
}
// ── 인트로 화면 ──
// 로고 글자를 하나씩 통통 튀며 들어오게 나눠요.
{ const el = document.querySelector('.logo-txt'); el.innerHTML = [...el.textContent].map((c, i) => c === ' ' ? '<span class="sp"></span>' : `<span class="ch" style="--i:${i}">${c}</span>`).join(''); }
let titleOrbit = false, titlePick = 'A';
function showTitle() {
  titlePick = save.variant || 'A';
  document.querySelectorAll('.halmae-card').forEach(b => b.setAttribute('aria-checked', b.dataset.variant === titlePick));
  $('title').classList.remove('hidden'); titleOrbit = true; syncMute();
}
const titleV = new THREE.Vector3();
function tickTitleView(now) { // 할매 평상이 화면 오른쪽에 오도록 맞추고 천천히 좌우로 돌아요
  const t = now / 1000;
  viewGoal.yaw = VIEW0.yaw + Math.sin(t * Math.PI * 2 / 40) * .55;
  viewGoal.pitch = VIEW0.pitch - .08; viewGoal.zoom = innerHeight < 520 ? 1.3 : 1.45;
  titleV.set(PYEONGSANG.x - .2, .5, PYEONGSANG.z).applyMatrix4(camera.matrixWorldInverse);
  const wx = camera.left + (camera.right - camera.left) * .72, wy = camera.bottom + (camera.top - camera.bottom) * .42;
  viewGoal.panX += (titleV.x - wx) * .2; viewGoal.panY += (titleV.y - wy) * .2;
  clampView(viewGoal);
}
async function previewHalmae(variant) {
  const h = await getHalmae(variant);
  if (halmae && halmae !== h) scene.remove(halmae.root);
  halmae = h; scene.add(h.root); layHalmae(h);
}
async function chooseHalmae(variant) {
  save.variant = variant; writeSave(); $('gauge-face').dataset.f = ''; // 게이지 얼굴도 고른 할매로
  titleOrbit = false; resetView();
  $('title').classList.add('hidden');
  if (!halmaes[variant]) { $('loading').classList.remove('hidden'); $('load-msg').textContent = '할매가 평상에 눕는 중이에요…'; }
  await previewHalmae(variant);
  $('loading').classList.add('hidden');
  showSelect();
}
document.querySelectorAll('.halmae-card').forEach(b => b.onclick = () => {
  audio.unlockAudio(); audio.sfx('click');
  titlePick = b.dataset.variant;
  document.querySelectorAll('.halmae-card').forEach(c => c.setAttribute('aria-checked', c === b));
  previewHalmae(titlePick);
});
$('cut').addEventListener('pointerdown', e => { if (e.target.closest('#cut-fix')) return; e.preventDefault(); skipCut(); });
$('cut-fix').onclick = e => { e.stopPropagation(); audio.sfx('click'); cutFixNow(); };
$('start').onclick = () => { audio.unlockAudio(); audio.sfx('start'); chooseHalmae(titlePick); };
$('title-mute').onclick = () => { audio.unlockAudio(); audio.setMuted(!audio.isMuted()); syncMute(); };
$('change-halmae').onclick = () => { $('select').classList.add('hidden'); showTitle(); };

// ── 메인 루프 ──
const clock = new THREE.Timer(); let snoreT = 0;
function frame() {
  clock.update(); const rawDt = clock.getDelta(), dt = Math.min(rawDt, .1);
  probeQuality(rawDt);
  if (quality.level === 'mid') renderer.shadowMap.needsUpdate = (quality.tick = (quality.tick || 0) + 1) % 2 === 0;
  if (window.__freeze) { tickCamera(dt); placeBubble(); renderer.render(scene, camera); if (pip.on && halmae) renderPip(0); requestAnimationFrame(frame); return; } // 시안 캡처용 정지
  if (mode === 'play' && sim && !paused) {
    const slow = performance.now() < slowmo.until;
    $('slowmo').classList.toggle('on', slow);
    simAcc += performance.now() < hitStopUntil ? 0 : dt * speed * (slow ? .3 : 1);
    let n = 0;
    while (simAcc >= DT && n < 8 && !sim.result) { sim.step(); simAcc -= DT; n++; }
    if (n >= 8) simAcc = 0;
    while (sim.processed < sim.events.length) handleEvent(sim.events[sim.processed++]);
    syncBodies();
    updateMeters();
    tickNearMiss(); tickChainCam(); tickTension(); tickRandomEvent(); tickMosq();
  } else if (mode === 'result' && sim) {
    while (sim.processed < sim.events.length) handleEvent(sim.events[sim.processed++]);
  }
  const adt = dt * (mode === 'play' ? speed * (performance.now() < slowmo.until ? .3 : 1) : 1);
  for (const it of items) it.asset.update(adt);
  tickRig();
  for (const v of buildingVis) { v.asset.update?.(adt, performance.now() / 1000); if (v.stream.visible) { v.stream.material.opacity = .75 + Math.sin(performance.now() / 50) * .1; if (!sim || (mode === 'play' && sim.t > v.flowEnd)) v.stream.visible = false; else if (Math.random() < .3) puff(v.target.x, .05, v.target.z, '#bfe3f7', 2, .5, .4); } }
  tickJiggles(dt); tickFlinch(dt); tickMood(dt); ambient.update(dt);
  for (const it of items) if (it.blob) { const p = it.group.position, k = Math.max(.25, 1 - p.y * .5); it.blob.position.set(p.x, .007, p.z); it.blob.scale.set(it.blobR * 2.3 * (2 - k), it.blobR * 2.3 * (2 - k), 1); it.blob.material.opacity = .5 * k; it.blob.visible = it.group.visible; }
  tickMission(dt, performance.now());
  tutTick();
  { const show = mode === 'edit' && !titleOrbit && $('select').classList.contains('hidden'); for (const l of worldLabels) l.visible = show; }
  gizmo.visible = !!selected && mode === 'edit' && !(drag && drag.item);
  if (gizmo.visible) { const k = 1 + Math.sin(performance.now() / 220) * .04; gizmo.userData.knob.scale.setScalar(rotDrag ? 1.25 : k); }
  if (sim && (mode === 'play' || mode === 'result')) for (const e of sim.ents) { // 선풍기 머리는 실제 바람 방향을 따라가요
    if (e.type !== 'fan') continue; const head = items[e.id]?.asset.parts?.head;
    if (head) head.rotation.y = e.mode === 'swing' && e.on ? e.swing * Math.PI / 4 : 0;
  }
  house?.update?.(dt); updateMarket(dt);
  snoreT += dt;
  if (snoreT > 3.6 && halmae && (mode === 'edit' || mode === 'play') && (!sim || sim.gauge < 30)) { snoreT = 0; audio.sfx('snore'); }
  halmae?.update(dt); tickWakeMoves(dt);
  if (player) { if (mode === 'play' && sim) player.tickHands(sim.t); player.update(dt); }
  tickWind(dt);
  for (let i = effects.length - 1; i >= 0; i--) if (!effects[i].update(adt)) { effects[i].dispose(); effects.splice(i, 1); }
  if (titleOrbit) tickTitleView(performance.now());
  tickCamera(dt);
  if (shake > 0) {
    shake = Math.max(0, shake - dt * 1.6);
    const s = shake * .12 * Math.sin(performance.now() * .09);
    camera.position.x += s; camera.position.y += s * .6; camera.updateMatrixWorld();
    if (shake === 0) updateCamera();
  }
  placeBubble();
  if (rain.visible) { rain.position.y = -((performance.now() / 1000 * 6) % 2); }
  const now = performance.now();
  if (cut.on && cut.shot === 'face' && halmae) { // 컷씬 클로즈업: 얼굴 캠을 화면 전체에 그리며 천천히 다가가요
    const k = Math.min(1, (now - cut.faceT0) / 1600), e = 1 - Math.pow(1 - k, 3);
    aimFaceCam(cut.faceFrom + (cut.faceTo - cut.faceFrom) * e, innerWidth / innerHeight, now / 1000);
    if (shake > 0) { faceCam.position.x += shake * .05 * Math.sin(now * .09); faceCam.position.y += shake * .03 * Math.cos(now * .11); }
    renderer.render(scene, faceCam);
  } else if (cut.on && cut.shot === 'ots' && player) { // 어깨너머 컷씬
    if (ots.follow === 'halmae' && halmae) { halmae.bones.head.getWorldPosition(ots.target); ots.target.y -= .15; }
    otsAim(otsCam, player.root.position, ots.target, { drift: Math.min(.3, (now - ots.t0) / 1000 * .12), aspect: innerWidth / innerHeight });
    renderer.render(scene, otsCam);
  } else renderer.render(scene, camera);
  if (pip.on && halmae) renderPip(now / 1000);
  requestAnimationFrame(frame);
}
const Y_OFFSET = { gomusin: .1, darai: .16, fan: 0, cooker: 0, dosirak: .09, bowl: .1 };
const TUMBLE = new Set(['dosirak', 'bowl', 'gomusin', 'darai']); // 던지면 굴러가는 작은 물건은 회전도 따라가요
const offV = new THREE.Vector3();
// 7판 금가락지: 시뮬레이션의 가락지 몸체를 따라가는 금빛 고리예요.
let ringMesh = null;
function makeRingMesh() {
  if (!ringMesh) {
    ringMesh = new THREE.Mesh(new THREE.TorusGeometry(.1, .03, 10, 24), new THREE.MeshStandardMaterial({ color: '#ffcf3a', metalness: .9, roughness: .22, emissive: '#7a5200', emissiveIntensity: .35 }));
    ringMesh.castShadow = true; scene.add(ringMesh);
  }
  ringMesh.visible = true;
}
function syncRing() {
  if (!ringMesh) return;
  const r = sim?.ring;
  if (!r) { ringMesh.visible = false; return; }
  const t = r.body.translation(), q = r.body.rotation();
  ringMesh.position.set(t.x, t.y, t.z); ringMesh.quaternion.set(q.x, q.y, q.z, q.w); ringMesh.rotateX(Math.PI / 2);
  if (Math.random() < .2) puff(t.x, t.y + .05, t.z, '#fff3a0', 1, .3, .4); // 반짝
}
// ── 숨죽임: 목표 물건이 목표 자리로 날아드는 마지막 순간, 판마다 1번 화면이 느려지고 숨을 죽여요 ──
const tension = { used: false, timer: 0 };
function tensionPair() {
  if (!sim) return null;
  const goalEnt = t => sim.ents.find(e => e.tag === 'goal' && e.type === t);
  switch (stage.goal) {
    case 'basket': { const m = goalEnt('mompe'); return m?.pants && !m.pants.pinned ? [m.pants.body, { ...stage.basket }] : null; }
    case 'sabotage': { const b = goalEnt('bowl'); return b && !b.broken ? [b.body, { ...stage.basket }] : null; }
    case 'stone': { const g = goalEnt('gomusin'); return g ? [g.body, { x: STONE.x, z: STONE.z, r: .45 }] : null; }
    case 'find': return sim.ring ? [sim.ring.body, { x: sim.ring.body.translation().x, z: sim.ring.body.translation().z, r: 0, ring: true }] : null;
  }
  return null;
}
function tickTension() {
  if (tension.used || mode !== 'play' || !sim || sim.result || cut.on || crisis) return;
  const pr = tensionPair(); if (!pr) return;
  const [body, tg] = pr, p = body.translation(), v = body.linvel();
  if (tg.ring) { if (v.y < -.5 && p.y < 1) startTension(new THREE.Vector3(p.x, .3, p.z)); return; }
  const dx = tg.x - p.x, dz = tg.z - p.z, d = Math.hypot(dx, dz), sp = Math.hypot(v.x, v.y, v.z);
  if (d < 1.5 && d > tg.r * .5 && sp > 1 && dx * v.x + dz * v.z > 0 && p.y > .2) startTension(new THREE.Vector3(tg.x, .3, tg.z));
}
function startTension(at) {
  tension.used = true;
  slowmo.until = performance.now() + 1100;
  document.body.classList.add('tense'); $('tension').classList.add('on');
  audio.sfx('heartbeat'); audio.duckBgm(true);
  chainCam.endT = 0; focusAt(at, 1.7);
  clearTimeout(tension.timer); tension.timer = setTimeout(endTension, 1250);
}
function endTension() {
  clearTimeout(tension.timer);
  if (!document.body.classList.contains('tense')) return;
  document.body.classList.remove('tense'); $('tension').classList.remove('on');
  audio.duckBgm(false);
  if (mode === 'play' && !crisis && !cut.on) endCine();
}
// ── 마당 돌발 손님: 재생 중 가끔 지나가는 작은 사건이에요. 그림과 소리만 바뀌고 판정에는 영향이 없어요. ──
// ── 모기 (12차): 위치는 시뮬레이션이 정하고, 여기서는 그림과 날갯짓만 그려요 ──
const mosq = { mesh: null, marker: null, lastBuzz: -9 };
function makeMosqMesh() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: .6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.018, .07, 3, 6), dark); body.rotation.z = Math.PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(.003, .003, .06, 4), dark); nose.rotation.z = Math.PI / 2; nose.position.x = .07; g.add(nose);
  const wingMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false });
  g.userData.wings = [-1, 1].map(k => { const w = new THREE.Mesh(new THREE.CircleGeometry(.045, 8), wingMat); w.position.set(0, .02, k * .03); w.rotation.x = -Math.PI / 2; g.add(w); return w; });
  g.scale.setScalar(3); // 화면에서 보이게 크게 그려요
  return g;
}
function showMosq() { if (!mosq.mesh) { mosq.mesh = makeMosqMesh(); scene.add(mosq.mesh); } mosq.mesh.visible = true; }
function hideMosq() { if (mosq.mesh) mosq.mesh.visible = false; }
function tickMosq() {
  const q = sim?.mosq;
  if (!q || !mosq.mesh || q.state === 'gone') return;
  const t = sim.t, j = q.state === 'buzz' ? .06 : .02;
  mosq.mesh.position.set(q.x + Math.sin(t * 23) * j, q.y + Math.sin(t * 31) * j * .6, q.z + Math.cos(t * 19) * j);
  mosq.mesh.rotation.y = Math.sin(t * 3) * 1.2;
  for (const [i, w] of mosq.mesh.userData.wings.entries()) w.rotation.y = Math.sin(t * 90 + i * Math.PI) * .8;
  if (q.state === 'buzz' && t - mosq.lastBuzz > 1.1) { mosq.lastBuzz = t; audio.sfx('mosquito', mosq.mesh.position); }
}
function setMosqMarker() { // 편집할 때 모기가 올 시각과 자리를 미리 보여 줘요
  if (mosq.marker) { scene.remove(mosq.marker); mosq.marker = null; }
  if (!stage.mosquito) return;
  const g = new THREE.Group();
  const l = label(`${stage.mosquito.at}초 모기 앵~`, '#334155'); l.scale.multiplyScalar(.75); l.position.set(0, .55, 0); g.add(l);
  const m = makeMosqMesh(); g.add(m);
  const r = new THREE.Mesh(new THREE.RingGeometry(.2, .24, 24), new THREE.MeshBasicMaterial({ color: '#64748b', transparent: true, opacity: .7, depthTest: false, side: THREE.DoubleSide }));
  r.rotation.x = -Math.PI / 2; r.renderOrder = 5; g.add(r);
  g.position.set(HALMAE_HEAD.x - .1, HALMAE_HEAD.y + .42, HALMAE_HEAD.z + .38);
  scene.add(g); mosq.marker = g;
}
// 기상천외 상호작용이 처음 일어나면 화면 위에 작은 도장을 띄워요
function wackyToast(k) { if (!WACKY[k]) return; toast(`기상천외! ${WACKY[k]}`, 1600); }
const randEv = { at: 0, done: true, fx: null };
function planRandomEvent() { randEv.done = Math.random() < .35; randEv.at = 2.5 + Math.random() * 6; randEv.kind = pick(['tofu', 'fly', 'gust', 'rooster'], Math.floor(Math.random() * 4)); }
function clearRandomEvent() { randEv.done = true; if (randEv.fx) { scene.remove(randEv.fx); randEv.fx = null; } ambient.setWind(0); }
function tickRandomEvent() {
  if (randEv.done || !sim || sim.result || cut.on || sim.t < randEv.at) return;
  randEv.done = true;
  const say = (t, ms = 900) => setTimeout(() => { if (mode === 'play' && sim && sim.gauge < 60) halmae.say(t, false); }, ms);
  switch (randEv.kind) {
    case 'tofu': audio.sfx('handbell', new THREE.Vector3(-4, 1, 1.5)); floatText('두부 사이소~ 딸랑딸랑', -3.6, 1.8, 1.4, '#92400e'); say('음냐… 두부…\n저녁에 지지자…', 1300); break;
    case 'rooster': audio.sfx('rooster', new THREE.Vector3(-3, 2, -2)); floatText('꼬끼오~!', -2.6, 2.6, -1.9, '#b91c1c'); say('저 장닭을 고마…\n백숙을 해 뿌까…', 1100); break;
    case 'gust': ambient.setWind(1); floatText('휘이잉~', 0, 2, 1, '#0f766e'); setTimeout(() => ambient.setWind(0), 2200); for (let i = 0; i < 5; i++) puff(-3 + i * 1.4, .1, 2.5 - i * .3, '#e2d2ae', 4, 1.2, .8); break;
    case 'fly': {
      const g = new THREE.Mesh(new THREE.SphereGeometry(.025, 6, 4), new THREE.MeshBasicMaterial({ color: '#111' })); scene.add(g); randEv.fx = g;
      audio.sfx('buzz', new THREE.Vector3(HALMAE_HEAD.x, .8, HALMAE_HEAD.z)); doFlinch(.35); say('(코 찡긋) …저리 가라…', 1400);
      const t0 = performance.now();
      const fx = { t: 0, update(dt) { this.t += dt; const a = (performance.now() - t0) / 1000; g.position.set(HALMAE_HEAD.x + Math.cos(a * 7) * .25, HALMAE_HEAD.y + .25 + Math.sin(a * 11) * .08, HALMAE_HEAD.z + Math.sin(a * 7) * .2); return this.t < 2.4; }, dispose() { scene.remove(g); g.geometry.dispose(); g.material.dispose(); if (randEv.fx === g) randEv.fx = null; } };
      effects.push(fx); break;
    }
  }
}
// 8판: 짐자전거 넘어짐과 리어카 손잡이 솟음(그림만), 굴러가는 막걸리 말통
function tickRig() { // 시뮬레이션 시각을 따라가서 슬로모션·느린 컴퓨터에서도 물리와 맞아요
  if (!sim) return;
  const now = sim.t;
  for (const it of items) {
    if (it.fallT != null) { const k = Math.min(1, (now - it.fallT) / .45); it.inner.rotation.x = -1.45 * k * k; }
    const cart = it.flingT != null && it.asset.parts?.cart;
    if (cart) { const s = now - it.flingT, up = s < .12 ? s / .12 : s < .7 ? 1 : Math.exp(-3 * (s - .7)) * Math.cos(7 * (s - .7)); cart.rotation.x -= .62 * Math.max(0, up); } // 솟은 채 잠깐 버티다 출렁이며 내려와요
  }
}
const jugMeshes = [];
function makeJugMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(.26, .34, .2), new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: .55 }));
  const band = new THREE.Mesh(new THREE.BoxGeometry(.265, .08, .205), new THREE.MeshStandardMaterial({ color: '#c2352b', roughness: .6 }));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .05, 10), new THREE.MeshStandardMaterial({ color: '#2f6b4f', roughness: .5 }));
  const grip = new THREE.Mesh(new THREE.TorusGeometry(.06, .015, 6, 12, Math.PI), body.material);
  band.position.y = .02; cap.position.set(.07, .195, 0); grip.position.set(-.05, .17, 0);
  for (const m of [body, band, cap, grip]) { m.castShadow = true; g.add(m); }
  scene.add(g); return g;
}
function syncJugs() {
  const js = sim?.jugs || [];
  for (let i = 0; i < js.length; i++) {
    const m = jugMeshes[i] || (jugMeshes[i] = makeJugMesh());
    const t = js[i].body.translation(), v = js[i].body.linvel();
    m.visible = true; m.position.set(t.x, t.y, t.z);
    m.rotation.z = Math.max(-.5, Math.min(.5, -v.x * .12)); // 굴러가며 앞으로 기울어요
  }
}
function syncBodies() {
  syncRing(); syncJugs();
  for (const e of sim.ents) {
    const it = items[e.id];
    if (e.body) {
      const t = e.body.translation();
      if (TUMBLE.has(e.type)) {
        const q = e.body.rotation();
        it.group.quaternion.set(q.x, q.y, q.z, q.w);
        offV.set(0, -(Y_OFFSET[e.type] || 0), 0).applyQuaternion(it.group.quaternion);
        it.group.position.set(t.x + offV.x, t.y + offV.y, t.z + offV.z);
      } else it.group.position.set(t.x, t.y - (Y_OFFSET[e.type] || 0), t.z);
    }
    if (e.pants && it.flyer) {
      const t = e.pants.body.translation(), q = e.pants.body.rotation();
      it.flyer.position.set(t.x, t.y, t.z); it.flyer.quaternion.set(q.x, q.y, q.z, q.w);
    }
  }
}

// ── 시작 ──
async function boot() {
  applyTheme(theme);
  resize();
  const bar = $('load-bar');
  try {
    bar.style.width = '10%';
    await A.resolveAssetBase();
    document.querySelectorAll('.pic').forEach(p => { p.style.backgroundImage = `url(${A.halmaeSheetUrl()})`; });
    bar.style.width = '25%';
    await initPhysics();
    bar.style.width = '45%';
    await Promise.all([buildHouse(), buildDecor(), loadCritters()]);
    bar.style.width = '70%';
    await Promise.all(PROP_ORDER.filter(t => !PROPS[t].proc).map(t => A.loadPropModule(t)));
    player = await createPlayer(scene, A.assetBase(), { puff }); // 소년 모델이 없어도 게임은 돼요
    bar.style.width = '100%';
  } catch (err) {
    console.error(err);
    $('load-msg').textContent = '불러오지 못했어요: ' + err.message;
    return;
  }
  requestAnimationFrame(frame);
  const v = params.get('halmae') || save.variant;
  const st = +params.get('stage');
  if (v && st) {
    save.variant = v;
    halmae = await getHalmae(v); scene.add(halmae.root); layHalmae(halmae);
    $('loading').classList.add('hidden'); $('hud').classList.remove('hidden');
    await loadStage(st);
    if (params.has('autoplay')) startPlay();
  } else {
    await previewHalmae(save.variant || 'A'); // 인트로 뒤 마당에도 할매가 누워 있어요
    $('loading').classList.add('hidden');
    showTitle();
  }
  window.__game = { cut, get player() { return player; }, ots, otsOn, select: it => selectItem(it), get halmae() { return halmae; }, drawTalk, drawWake, faceCam, aimFaceCam, renderer, get sim() { return sim; }, get mode() { return mode; }, items: () => items, get selected() { return selected; }, tut, buildings: buildingVis, startPlay, stopPlay, loadStage, camera, scene, say: showBubble, combo: showCombo, focusHalmae, applyTheme };
}
// ── 15차 A1: 1판 따라 하기 ──
// 처음 하는 사람이 1판에서 "놓기 → 돌리기 → (하나 더) → 재생"을 손으로 한 번씩 해 봐요.
// 지금 할 곳만 밝히고(나머지 HUD는 흐리게), 놓을 자리와 방향은 반투명 소품(유령)으로 보여 줘요.
const tut = { on: false, step: 0, steps: [], ghost: null, ghostFor: -1, made: [], justDone: false };
function tutWanted() { return !!stage?.tutorial && !save.tutDone && !params.has('solution'); }
function tutStart() {
  tutStop();
  if (!tutWanted()) return;
  const steps = [];
  stage.tutorial.forEach((t, i) => { steps.push({ k: 'place', i }); steps.push({ k: 'rot', i }); });
  steps.push({ k: 'play' });
  Object.assign(tut, { on: true, step: 0, steps, made: [], justDone: false });
  document.body.classList.add('tut');
  tutShow();
}
function tutStop() {
  tut.on = false; document.body.classList.remove('tut');
  $('coach').classList.add('hidden');
  document.querySelectorAll('.tut-focus').forEach(e => e.classList.remove('tut-focus'));
  tutGhost(-1);
}
async function tutGhost(i) {
  if (tut.ghostFor === i) return;
  tut.ghostFor = i;
  if (tut.ghost) { removeItem(tut.ghost); tut.ghost = null; }
  if (i < 0) return;
  const t = stage.tutorial[i];
  const g = await makeItem({ ...t, y: 0, opt: PROPS[t.type].options?.[0][0] }, false);
  if (tut.ghostFor !== i || !tut.on) { removeItem(g); return; }
  g.group.traverse(o => { if (o.isMesh) { o.material = (Array.isArray(o.material) ? o.material[0] : o.material).clone(); o.material.transparent = true; o.material.opacity = .55; o.material.emissive?.set?.("#ffd23f"); if (o.material.emissiveIntensity != null) o.material.emissiveIntensity = .35; o.material.depthWrite = false; o.castShadow = false; } });
  applyPose(g); g.ring.visible = true; tut.ghost = g; // items 배열에는 넣지 않아요(물리·배치 검사에서 빠져요)
}
const TUT_TEXT = {
  place: (t, n) => `${PROPS[t.type].name}를 ${n ? '하나 더 ' : ''}눌러요. 반투명한 자리에 놓여요.`,
  rot: () => '⟳ 버튼으로 돌려서, 반투명 선풍기와 같은 쪽을 보게 해요.',
  play: () => '▶ 재생을 눌러요. 바람이 몸빼를 소쿠리로 보내는지 지켜봐요.',
};
function tutShow() {
  const st = tut.steps[tut.step]; if (!st) return;
  $('coach-step').textContent = `따라 하기 ${tut.step + 1} / ${tut.steps.length}`;
  $('coach-text').textContent = TUT_TEXT[st.k](stage.tutorial[st.i] || {}, st.i);
  document.querySelectorAll('.tut-focus').forEach(e => e.classList.remove('tut-focus'));
  const target = tutTarget(st); if (target) target.classList.add('tut-focus');
  tutGhost(st.k === 'play' ? -1 : st.i);
  if (st.k === 'rot' && tut.made[st.i] && selected !== tut.made[st.i]) selectItem(tut.made[st.i]);
}
function tutTarget(st) {
  if (st.k === 'place') return document.querySelector(`#drawer .card[data-type="${stage.tutorial[st.i].type}"]`) || document.querySelector('#drawer .card');
  if (st.k === 'rot') return $('select-tools');
  return $('play');
}
function tutPlace() { // 코치 말풍선을 지금 할 곳 바로 위에 붙여요
  const el = $('coach'), st = tut.steps[tut.step];
  const tg = st && tutTarget(st); if (!tg) return;
  const r = tg.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  let x = r.left + r.width / 2 - w / 2; x = Math.max(8, Math.min(innerWidth - w - 8, x));
  let y = r.top - h - 12; if (y < 8) y = r.bottom + 12;
  el.style.left = x + 'px'; el.style.top = y + 'px';
}
function tutTick() {
  if (!tut.on) { tipTick(); return; }
  const hide = mode !== 'edit' || cut.on || !$('select').classList.contains('hidden');
  $('coach').classList.toggle('hidden', hide);
  if (hide) return;
  tutPlace();
  const st = tut.steps[tut.step];
  if (st.k === 'place') {
    const t = stage.tutorial[st.i];
    const it = items.find(x => !x.fixed && x.pl.type === t.type && !tut.made.includes(x) && x.group.visible && (!drag || drag.item !== x));
    if (it) { // 어디에 놓든 추천 자리로 옮기고, 방향은 일부러 두 칸 틀어 둬요(돌리기를 해 보게)
      Object.assign(it.pl, { x: t.x, z: t.z, y: 0, rot: (t.rot + 2) % 8 }); applyPose(it);
      tut.made[st.i] = it; tut.step++; audio.sfx('ding'); tutShow();
    }
  } else if (st.k === 'rot') {
    const it = tut.made[st.i];
    if (!it || !items.includes(it)) { tut.step--; tut.made[st.i] = null; tutShow(); return; } // 치웠으면 다시 놓기부터
    if (it.pl.rot === stage.tutorial[st.i].rot) { tut.step++; audio.sfx('ding'); tutGhost(-1); tutShow(); }
  }
}
function tutResult(ok) {
  if (!tut.on) return;
  tutStop(); save.tutDone = true; writeSave(); tut.justDone = ok;
}
$('coach-skip').onclick = () => { if (activeTip) { activeTip.done(); return; } audio.sfx('click'); save.tutDone = true; writeSave(); tutStop(); if (stage) { briefForce = true; syncBrief(); } };
$('tut-again').onclick = () => { save.tutDone = false; writeSave(); toast('1판에 들어가면 따라 하기가 다시 나와요', 2200); };
// ── 16차: 실패했을 때 돕기 ──
// C1 목표 물건이 멈춘 자리와 남은 거리, C3 할매를 깨운 소품, C2 같은 판 실패 횟수에 따라 힌트를 키워요.
const noiseBy = new Map();
const failCount = {};
let diag = null; // { x, z, text } 되감은 뒤 마당에 남길 표시
const diagFx = new THREE.Group(); scene.add(diagFx);
function clearDiag() { for (const o of [...diagFx.children]) { diagFx.remove(o); o.traverse(m => { m.geometry?.dispose(); if (m.material) { m.material.map?.dispose(); m.material.dispose(); } }); } }
function diagnose(ok, e) {
  diag = null;
  if (ok) { failCount[stage.id] = 0; $('hint-btn').classList.remove('pulse'); $('result-peek').classList.add('hidden'); return ''; }
  const n = failCount[stage.id] = (failCount[stage.id] || 0) + 1;
  const lines = [];
  if (e.reason === 'woke' || e.reason === 'woke-without-pop') {
    if (stage.goal !== 'wake') {
      let top = null; for (const v of noiseBy.values()) if (!top || v.sum > top.sum) top = v;
      if (top && PROPS[top.type]) {
        lines.push(`가장 시끄러웠던 소품: ${PROPS[top.type].name}(소음 ${Math.round(top.sum)})`);
        const it = (typeof top.id === 'number' && items[top.id]?.pl.type === top.type ? items[top.id] : null) || items.find(i => i.pl.type === top.type); // 시뮬레이션 id = 배치 순서
        if (it) diag = { x: it.pl.x, z: it.pl.z, text: '시끄러운 곳', color: '#dc2626' };
      }
    }
  } else if (stage.goal === 'gam') {
    if (sim?.gamHit == null) {
      lines.push(stage.wind ? '홍시를 아직 못 맞혔어요. 바람을 감안해 널뛰기 널을 옮겨 보세요.' : '홍시를 아직 못 맞혔어요. 널뛰기 널을 홍시 쪽으로 맞추고 무거운 물건을 떨어뜨려 보세요.');
    } else {
      const g = items.find(i => i.pl.type === 'gam' && i.pl.tag === 'goal');
      if (g && stage.basket) {
        const p = g.group.position, d = Math.hypot(p.x - stage.basket.x, p.z - stage.basket.z);
        lines.push(`홍시가 소쿠리까지 ${d.toFixed(1)} m 빗나갔어요.`);
        diag = { x: p.x, z: p.z, text: '여기서 멈춤', color: '#ea580c' };
      }
    }
  } else if (['basket', 'stone', 'sabotage'].includes(stage.goal)) {
    const ms = missionOf(stage);
    if (ms.length === 2) {
      const d = Math.hypot(ms[0].p.x - ms[1].p.x, ms[0].p.z - ms[1].p.z);
      const goal = stage.goal === 'stone' ? '댓돌' : '소쿠리';
      const what = { basket: '몸빼', stone: '고무신', sabotage: '놋주발' }[stage.goal];
      lines.push(`${what}가 ${goal}까지 ${d.toFixed(1)} m 모자랐어요.`);
      diag = { x: ms[0].p.x, z: ms[0].p.z, text: '여기서 멈춤', color: '#ea580c' };
    }
  }
  if (n >= 2) { $('hint-btn').classList.add('pulse'); lines.push(n >= 3 ? '어렵다면 "한 수 보기"로 소품 하나의 자리를 볼 수 있어요.' : '안내 칸의 "힌트 보기"를 눌러 보세요.'); }
  $('result-peek').classList.toggle('hidden', n < 3);
  return lines.join('\n');
}
function showDiag() {
  clearDiag(); if (!diag || mode !== 'edit') return;
  const ring = new THREE.Mesh(new THREE.RingGeometry(.34, .44, 36), new THREE.MeshBasicMaterial({ color: diag.color, transparent: true, opacity: .85, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(diag.x, .06, diag.z); ring.renderOrder = 6; diagFx.add(ring);
  const l = label(diag.text, diag.color); l.scale.multiplyScalar(.75); l.position.set(diag.x, .75, diag.z); diagFx.add(l);
}
async function peekHint() {
  const { SOLUTIONS } = await import('../tools/solutions.js');
  const sol = SOLUTIONS[stage.id]?.[0]; if (!sol) return;
  // 아직 안 맞춘 소품 하나만 보여 줘요(정답을 통째로 주지 않아요)
  const t = sol.props.find(p => !items.some(i => !i.fixed && i.pl.type === p.type && Math.hypot(i.pl.x - p.x, i.pl.z - p.z) < .3)) || sol.props[0];
  if (!t) { toast('이 판은 장치를 옮겨서 풀어요. 힌트를 열어 보세요', 2600); return; }
  await tutGhostAt(t);
  toast(`${PROPS[t.type].name}를 반투명한 자리에, 같은 방향으로 놓아 보세요`, 3200);
}
async function tutGhostAt(t) {
  if (tut.ghost) { removeItem(tut.ghost); tut.ghost = null; }
  const g = await makeItem({ ...t, y: 0, opt: t.opt || PROPS[t.type].options?.[0][0] }, false);
  g.group.traverse(o => { if (o.isMesh) { o.material = (Array.isArray(o.material) ? o.material[0] : o.material).clone(); o.material.transparent = true; o.material.opacity = .55; o.material.depthWrite = false; o.castShadow = false; } });
  applyPose(g); g.ring.visible = true; tut.ghost = g; tut.ghostFor = -2;
}
// 16차 A2: 2·3판처럼 새 장치가 처음 나오는 판에서는, 그 장치 단추가 보일 때 한 번만 짧게 알려 줘요.
let activeTip = null;
function clearTip() {
  if (!activeTip) return;
  activeTip.target.classList.remove('tut-focus');
  activeTip.target.removeEventListener('pointerdown', activeTip.done);
  activeTip = null;
  $('coach').classList.add('hidden');
  $('coach-skip').textContent = '따라 하기 건너뛰기';
}
function tipTick() {
  const t = stage?.tip, el = $('coach');
  const seen = !t || (save.tipSeen ||= []).includes(stage.id);
  const tg = seen ? null : document.querySelector(t.target);
  const vis = tg && tg.offsetParent && !tg.classList.contains('hidden') && mode === 'edit' && !cut.on && $('select').classList.contains('hidden');
  // 안내가 떠 있는 중에 판을 바꾸거나 재생하면, 이전 단추의 강조와 이벤트를 함께 거둬요.
  if (activeTip && (!vis || activeTip.target !== tg)) clearTip();
  if (!vis) return;
  if (!activeTip) {
    const id = stage.id;
    const done = () => { save.tipSeen.push(id); writeSave(); clearTip(); };
    activeTip = { target: tg, done };
    $('coach-step').textContent = '새 장치'; $('coach-text').textContent = t.text; $('coach-skip').textContent = '알겠어요';
    el.classList.remove('hidden'); tg.classList.add('tut-focus');
    tg.addEventListener('pointerdown', done, { once: true });
  }
  const r = tg.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  el.style.top = (r.top - h - 12 < 8 ? r.bottom + 12 : r.top - h - 12) + 'px';
}
boot();
