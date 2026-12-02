// 할머니 낮잠 대작전 — 화면, 배치 조작, 재생 흐름이에요.
// 규칙과 물리는 sim.js, 소리는 audio.js, 스테이지 데이터는 stages.js에 있어요.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { initPhysics, createSim, DT, toWorld, starsFor, obstacleRect } from './sim.js';
import { PROPS, PROP_ORDER, DIRS, yawOf, TUNE } from './defs.js';
import { STAGES, YARD, PYEONGSANG, HALMAE_HEAD, STONE, EAVE, LINES } from './stages.js';
import * as A from './assets.js';
import * as audio from './audio.js';
import { THEMES, THEME_ORDER, DEFAULT_THEME } from './themes.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ── 저장 (진행 상황은 이 브라우저에만 남아요) ──
const SAVE_KEY = 'grandma-wakeup-v1';
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.stars) return s; } catch { /* 처음 */ }
  return { variant: null, stars: {}, sigs: {}, open: 1 };
}
const save = loadSave();
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* 저장 못 해도 게임은 돼요 */ } }
if (params.has('unlock')) save.open = 5;

// ── 렌더러와 장면 ──
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: params.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
const scene = new THREE.Scene();

// 하늘: 위는 맑은 하늘색, 지평선은 옅은 안개색인 세로 그라데이션 배경이에요.
function skyTexture(top, mid, low) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(.55, mid); gr.addColorStop(1, low);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const SKY = {
  day: { tex: skyTexture('#8cc4e8', '#cfe6ea', '#eef0dc'), fog: '#dfe9de' },
  dusk: { tex: skyTexture('#5d5a8f', '#e9967a', '#ffd49a'), fog: '#e8b994' },
};
scene.background = SKY.day.tex;
scene.fog = new THREE.Fog(SKY.day.fog, 34, 62);
const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, .1, 120);
const CAM_TARGET = new THREE.Vector3(0, .4, .55);

const hemi = new THREE.HemisphereLight(0xfff4e0, 0x9c8a62, .75);
const sun = new THREE.DirectionalLight(0xffe2b8, 2.6);
sun.position.set(-6, 8, 6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
const fill = new THREE.DirectionalLight(0xc9dcff, .5); fill.position.set(6, 5, -4);
scene.add(hemi, sun, sun.target, fill);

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
  const h = innerHeight, narrow = innerWidth < 720;
  let topPx = narrow ? 150 : 20, botPx = narrow ? 175 : 130;
  if (!$('hud').classList.contains('hidden')) {
    const top = document.querySelector('#hud .top').getBoundingClientRect();
    const bottom = document.querySelector('#hud .bottom').getBoundingClientRect();
    topPx = narrow ? top.bottom + 4 : h < 520 ? top.bottom - 24 : 20;
    botPx = h - bottom.top + 4;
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
  const scale = Math.max((maxX - minX) / w, (maxY - minY) / usableH) / view.zoom; // 화면 1px당 월드 단위
  const cx = (minX + maxX) / 2 + view.panX, cy = (minY + maxY) / 2 + view.panY;
  const centerPx = hudInset.top + usableH / 2;
  camera.left = cx - w * scale / 2; camera.right = cx + w * scale / 2;
  camera.top = cy + centerPx * scale; camera.bottom = cy - (h - centerPx) * scale;
  camera.updateProjectionMatrix();
  camera.userData.pxScale = scale;
}
function tickCamera(dt) {
  const k = 1 - Math.exp(-dt * 12);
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
function focusHalmae(zoom = 1.7) {
  if (!halmae) return;
  if (!viewBeforeCine) viewBeforeCine = { ...viewGoal };
  halmae.bones.head.getWorldPosition(cineV); cineV.y += .2;
  cineV.applyMatrix4(camera.matrixWorldInverse);
  const sc = camera.userData.pxScale;
  const usableH = innerHeight - hudInset.top - hudInset.bottom;
  const cx = (camera.left + camera.right) / 2, cy = camera.top - (hudInset.top + usableH / 2) * sc;
  nudgeView({ panX: view.panX + (cineV.x - cx), panY: view.panY + (cineV.y - cy), zoom: Math.max(view.zoom, zoom) });
}
function endCine() { if (viewBeforeCine) { Object.assign(viewGoal, viewBeforeCine); viewBeforeCine = null; } }
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  measureHud();
  updateCamera();
}
addEventListener('resize', resize);

// ── 바닥과 고정 무대 ──
function canvasTexture(w, h, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4;
  return t;
}
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const dirtTex = canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#d8c29a'; g.fillRect(0, 0, w, h);
  const r = rng(11);
  for (let i = 0; i < 2600; i++) { const s = r() * 5 + 1; g.fillStyle = `rgba(${120 + r() * 60},${95 + r() * 50},${60 + r() * 30},${.08 + r() * .14})`; g.fillRect(r() * w, r() * h, s, s); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(110,85,55,.12)'; g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - .5) * 80, y + (r() - .5) * 20); g.stroke(); }
}, 3);
const grassTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#8fb26a'; g.fillRect(0, 0, w, h);
  const r = rng(5);
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${60 + r() * 50},${110 + r() * 60},${40 + r() * 30},.35)`; g.fillRect(r() * w, r() * h, 1.5, 3 + r() * 4); }
}, 30);

const world = new THREE.Group(); scene.add(world);
const grass = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
grass.rotation.x = -Math.PI / 2; grass.position.y = -.01; grass.receiveShadow = true; world.add(grass);
const yardW = YARD.maxX - YARD.minX + 1.2, yardD = YARD.maxZ - EAVE.minZ + .8;
const dirt = new THREE.Mesh(new THREE.PlaneGeometry(yardW, yardD), new THREE.MeshStandardMaterial({ map: dirtTex, roughness: .95 }));
dirt.rotation.x = -Math.PI / 2; dirt.position.set(0, 0, (YARD.maxZ + .4 + EAVE.minZ - .4) / 2); dirt.receiveShadow = true; world.add(dirt);

// 놓을 수 있는 자리: 옅은 점선
function dashedRect(minX, maxX, minZ, maxZ, color, y = .012) {
  const g = new THREE.BufferGeometry().setFromPoints([[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ], [minX, minZ]].map(([x, z]) => new THREE.Vector3(x, y, z)));
  const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color, dashSize: .18, gapSize: .14, transparent: true, opacity: .55 }));
  l.computeLineDistances(); return l;
}
world.add(dashedRect(YARD.minX, YARD.maxX, YARD.minZ, YARD.maxZ, 0x7a5b34));

// 평상
const wood = new THREE.MeshStandardMaterial({ color: '#a8743f', roughness: .75 });
const woodDark = new THREE.MeshStandardMaterial({ color: '#7a522b', roughness: .8 });
const bench = new THREE.Group(); bench.position.set(PYEONGSANG.x, 0, PYEONGSANG.z);
for (let i = 0; i < 9; i++) {
  const plank = new THREE.Mesh(new THREE.BoxGeometry(PYEONGSANG.hx * 2, .06, PYEONGSANG.hz * 2 / 9 - .012), i % 2 ? wood : woodDark.clone());
  if (!(i % 2)) plank.material.color.set('#b07c47');
  plank.position.set(0, PYEONGSANG.h - .03, -PYEONGSANG.hz + (i + .5) * PYEONGSANG.hz * 2 / 9); plank.castShadow = plank.receiveShadow = true; bench.add(plank);
}
const benchFrame = new THREE.Mesh(new THREE.BoxGeometry(PYEONGSANG.hx * 2 + .06, .1, PYEONGSANG.hz * 2 + .06), woodDark);
benchFrame.position.y = PYEONGSANG.h - .11; benchFrame.castShadow = true; bench.add(benchFrame);
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(.1, PYEONGSANG.h - .1, .1), woodDark);
  leg.position.set(sx * (PYEONGSANG.hx - .08), (PYEONGSANG.h - .1) / 2, sz * (PYEONGSANG.hz - .08)); leg.castShadow = true; bench.add(leg);
}
const mat = new THREE.Mesh(new THREE.BoxGeometry(1.5, .03, .9), new THREE.MeshStandardMaterial({ color: '#d9b45a', roughness: .9 }));
mat.position.set(.15, PYEONGSANG.h + .015, 0); mat.receiveShadow = true; bench.add(mat);
const pillow = new THREE.Mesh(new THREE.CapsuleGeometry(.11, .3, 4, 10), new THREE.MeshStandardMaterial({ color: '#3d7a6b', roughness: .8 }));
pillow.rotation.x = Math.PI / 2; pillow.position.set(HALMAE_HEAD.x - PYEONGSANG.x - .12, PYEONGSANG.h + .1, 0); bench.add(pillow);
world.add(bench);

// 댓돌
const stoneMesh = new THREE.Mesh(new THREE.BoxGeometry(STONE.hx * 2, STONE.h, STONE.hz * 2, 3, 1, 2), new THREE.MeshStandardMaterial({ color: '#9a9488', roughness: .95, flatShading: true }));
{ const p = stoneMesh.geometry.attributes.position, r = rng(3); for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0) { p.setX(i, p.getX(i) * (.92 + r() * .06)); p.setZ(i, p.getZ(i) * (.85 + r() * .1)); } } stoneMesh.geometry.computeVertexNormals(); }
stoneMesh.position.set(STONE.x, STONE.h / 2, STONE.z); stoneMesh.castShadow = stoneMesh.receiveShadow = true; world.add(stoneMesh);

function label(text, color = '#2d2a22') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 80;
  const g = c.getContext('2d'); g.font = '700 40px "Apple SD Gothic Neo","Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = 'rgba(255,250,240,.95)'; g.strokeText(text, 128, 40); g.fillStyle = color; g.fillText(text, 128, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.25, .39, 1); s.renderOrder = 5;
  return s;
}
const stoneLabel = label('댓돌'); stoneLabel.position.set(STONE.x, .55, STONE.z + .2); world.add(stoneLabel);

// ── 고정 장애물 (감나무, 장작더미, 돌담) ──
const barkMat = new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: .95 });
const leafMats = ['#4f7a3a', '#5f8c42', '#3f6a33'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9, flatShading: true }));
const persimmonMat = new THREE.MeshStandardMaterial({ color: '#f07a1a', roughness: .5 });
const stoneMats = ['#a59f92', '#8e887c', '#b7b0a1', '#9b9283'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .95, flatShading: true }));
// 움직이지 않는 작은 메시 수백 개를 재질별로 한 덩어리로 합쳐 그리기 횟수를 줄여요.
function bakeStatic(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), buckets = new Map(), drop = [];
  group.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.material.transparent) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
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
function shadowAll(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }
function buildTree(seed = 1, size = 1, fruit = true) {
  const g = new THREE.Group(), r = rng(Math.abs(seed * 97 + 13) + 1);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.1 * size, .17 * size, 1.5 * size, 8), barkMat);
  trunk.position.y = .75 * size; trunk.rotation.z = (r() - .5) * .12; g.add(trunk);
  for (const a of [-.6, .7]) { const br = new THREE.Mesh(new THREE.CylinderGeometry(.04 * size, .07 * size, .7 * size, 6), barkMat); br.position.set(a * .25 * size, 1.45 * size, 0); br.rotation.z = -a; g.add(br); }
  for (let i = 0; i < 9; i++) {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry((.4 + r() * .22) * size, 1), leafMats[i % 3]);
    const a = i / 9 * Math.PI * 2, rr = i ? (.35 + r() * .2) * size : 0;
    blob.position.set(Math.cos(a) * rr, (1.85 + r() * .45 + (i ? 0 : .3)) * size, Math.sin(a) * rr); g.add(blob);
  }
  if (fruit) for (let i = 0; i < 11; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(.07 * size, 8, 6), persimmonMat);
    const a = r() * Math.PI * 2, rr = (.45 + r() * .3) * size;
    f.position.set(Math.cos(a) * rr, (1.55 + r() * .7) * size, Math.sin(a) * rr); g.add(f);
  }
  return shadowAll(g);
}
function buildWoodpile(axis) {
  const g = new THREE.Group(), r = rng(7);
  const logMat = new THREE.MeshStandardMaterial({ color: '#8a5d36', roughness: .9 });
  const endMat = new THREE.MeshStandardMaterial({ color: '#d9b27a', roughness: .8 });
  const rows = [[-.18, 0, -.06], [0, 0, .06], [.18, 0, -.03], [-.09, 1, .04], [.09, 1, -.05], [0, 2, 0]];
  for (const [ox, row, jit] of rows) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 1.05 + jit, 9), [logMat, endMat, endMat]);
    log.rotation.x = Math.PI / 2; log.position.set(ox * 1.1, .1 + row * .17, jit + (r() - .5) * .04); g.add(log);
  }
  const block = new THREE.Mesh(new THREE.CylinderGeometry(.2, .22, .3, 10), [logMat, endMat, endMat]);
  block.position.set(.42, .15, .3); g.add(block);
  if (axis !== 'z') g.rotation.y = Math.PI / 2;
  return shadowAll(g);
}
function buildStoneWall(len, height = .7, seed = 3, thick = .32) {
  // 납작한 돌을 엇갈려 쌓은 돌담이에요. 가운데를 0으로 x축을 따라 놓여요.
  const g = new THREE.Group(), r = rng(seed);
  const geo = new THREE.DodecahedronGeometry(.5, 0);
  const rows = Math.max(2, Math.round(height / .2));
  for (let row = 0; row < rows; row++) {
    let x = -len / 2 + (row % 2 ? .12 : 0);
    while (x < len / 2 - .05) {
      const w = .22 + r() * .14;
      const m = new THREE.Mesh(geo, stoneMats[(r() * 4) | 0]);
      m.scale.set(Math.min(w, len / 2 - x + .02), .15 + r() * .05, thick * (.85 + r() * .25));
      m.position.set(x + w / 2, .09 + row * height / rows, (r() - .5) * .05);
      m.rotation.set((r() - .5) * .3, (r() - .5) * .4, (r() - .5) * .3);
      g.add(m); x += w;
    }
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(len, .06, thick * .9), new THREE.MeshStandardMaterial({ color: '#7c8a5c', roughness: 1 }));
  cap.position.y = height + .02; g.add(cap);
  return shadowAll(g);
}
function buildObstacle(o) {
  let g;
  if (o.kind === 'tree') g = buildTree(Math.round(o.x * 10 + o.z * 3) + 5, .95);
  else if (o.kind === 'wood') g = buildWoodpile(o.axis);
  else { g = buildStoneWall(o.len || 2, .7, 9); if (o.axis === 'z') g.rotation.y = Math.PI / 2; }
  bakeStatic(g);
  g.position.set(o.x, 0, o.z);
  const name = { tree: '감나무', wood: '장작더미', wall: '돌담' }[o.kind];
  const l = label(name, '#5b4a2e'); l.position.set(0, o.kind === 'tree' ? 2.9 : 1.15, 0); l.scale.multiplyScalar(.8); l.material.opacity = .85;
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
  for (const sx of [-1, 1]) { // 대문 기둥
    const post = new THREE.Mesh(new THREE.BoxGeometry(.34, 1.0, .34), stoneMats[2]); post.position.set(sx * 1.05, .5, F); post.castShadow = true; scenery.add(post);
    const capS = new THREE.Mesh(new THREE.BoxGeometry(.42, .08, .42), new THREE.MeshStandardMaterial({ color: '#5b5048' })); capS.position.set(sx * 1.05, 1.04, F); scenery.add(capS);
  }
  // 바깥 감나무와 대숲
  for (const [x, z, s, seed] of [[-7.2, 2.4, 1.5, 1], [7.4, .6, 1.35, 2], [-7.8, -2.6, 1.2, 3], [7.8, 5.6, 1.1, 4], [-4.2, 6.8, 1.25, 6]]) { const t = buildTree(seed, s, seed !== 3); t.position.set(x, 0, z); scenery.add(t); }
  const bambooMat = new THREE.MeshStandardMaterial({ color: '#6f9a4a', roughness: .7 });
  const bambooLeaf = new THREE.MeshStandardMaterial({ color: '#3f7a3a', roughness: .9, flatShading: true });
  for (const [cx, cz, seed] of [[-6.8, -5.6, 2], [6.9, -5.2, 5]]) {
    const r = rng(seed * 31);
    for (let i = 0; i < 16; i++) {
      const h = 3.2 + r() * 1.8, x = cx + (r() - .5) * 2.2, z = cz + (r() - .5) * 1.6;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, h, 6), bambooMat); c.position.set(x, h / 2, z); c.rotation.z = (r() - .5) * .1; c.castShadow = true; scenery.add(c);
      const lf = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.4, 6), bambooLeaf); lf.position.set(x, h, z); lf.castShadow = true; scenery.add(lf);
    }
  }
  // 바깥 길과 밭고랑
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 2.2), new THREE.MeshStandardMaterial({ color: '#cdb68c', roughness: 1 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, .004, 6.2); road.receiveShadow = true; scenery.add(road);
  const furrowMat = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 1 }), cropMat = new THREE.MeshStandardMaterial({ color: '#6aa84f', roughness: .9, flatShading: true });
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(5, .16, .42), furrowMat); f.position.set(sx * 11, .08, 8.5 + i * .9); f.receiveShadow = true; scenery.add(f);
    for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(.18, 0), cropMat); c.position.set(sx * 11 - 2.2 + k * .55, .25, 8.5 + i * .9); scenery.add(c); }
  }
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
      a.root.position.set(x, 0, z); a.root.rotation.y = yaw; shadowAll(a.root); scenery.add(a.root);
    } catch (e) { console.warn('장식 소품을 못 불러왔어요', name, e); }
  }));
}
// 해 질 녘 등불: 대문 가로등과 집 앞 백열등
const lamps = new THREE.Group(); scene.add(lamps);
{
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, 2.6, 8), new THREE.MeshStandardMaterial({ color: '#555', roughness: .6, metalness: .3 }));
  pole.position.set(5.9, 1.3, 4.7); pole.castShadow = true; scenery.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .05), pole.material); arm.position.set(5.7, 2.55, 4.7); scenery.add(arm);
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff2c4', emissive: '#ffcf7a', emissiveIntensity: 0 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), bulbMat); bulb.position.set(5.5, 2.45, 4.7); scenery.add(bulb);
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
  const l = label('소쿠리'); l.position.set(0, .6, .3); g.add(l);
  return g;
}
function buildEave() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(EAVE.maxX - EAVE.minX, EAVE.maxZ - EAVE.minZ), new THREE.MeshBasicMaterial({ color: '#4f8fb8', transparent: true, opacity: .22, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set((EAVE.minX + EAVE.maxX) / 2, .015, (EAVE.minZ + EAVE.maxZ) / 2); g.add(m);
  g.add(dashedRect(EAVE.minX, EAVE.maxX, EAVE.minZ, EAVE.maxZ, 0x2f6d96, .02));
  const l = label('처마 밑', '#1f4e6e'); l.position.set(EAVE.minX + .7, .5, EAVE.maxZ - .2); g.add(l);
  return g;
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
  halmae.bones.head.getWorldPosition(headV); headV.y += .35;
  headV.project(camera);
  const x = (headV.x + 1) / 2 * innerWidth, y = (1 - headV.y) / 2 * innerHeight;
  const bw = el.offsetWidth, bh = el.offsetHeight;
  const left = Math.max(8, Math.min(innerWidth - bw - 8, x - bw * .72));
  const top = Math.max(hudInset.top + 4, Math.min(innerHeight - hudInset.bottom - bh - 8, y - bh - 18));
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
  h.root.position.set(HALMAE_HEAD.x - head2.x + .05, PYEONGSANG.h + .02, HALMAE_HEAD.z - head2.z);
  h.nap();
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
  const R = TUNE.windRange, half = Math.acos(TUNE.windCos);
  switch (type) {
    case 'fan': { const s = add(new THREE.CircleGeometry(R, 24, -Math.PI / 2 - half, half * 2), '#38bdf8', .22); s.rotation.z = 0; break; }
    case 'speaker': add(new THREE.RingGeometry(TUNE.waveRadius - .04, TUNE.waveRadius, 64), '#f97316', .5); break;
    case 'popper': { const [lx, lz] = [.05, .1]; const r = add(new THREE.RingGeometry(TUNE.blastRadius - .04, TUNE.blastRadius, 64), '#ef4444', .5); r.position.set(lx, .02, lz); break; }
    case 'gomusin': { const a = add(new THREE.PlaneGeometry(.12, TUNE.hopForward * .9), '#a855f7', .45); a.position.set(0, .02, TUNE.hopForward * .45 + .2); const tip = add(new THREE.CircleGeometry(.16, 3), '#a855f7', .55); tip.rotation.z = Math.PI / 2; tip.position.set(0, .02, TUNE.hopForward + .2); break; }
    case 'cooker': { const c = new THREE.Mesh(new THREE.CylinderGeometry(TUNE.steamRadius, TUNE.steamRadius, TUNE.steamTop, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide })); c.position.y = TUNE.steamTop / 2 + .35; g.add(c); break; }
  }
  return g;
}

async function makeItem(pl, fixed) {
  const def = PROPS[pl.type];
  const asset = await A.createPropAsset(pl.type);
  asset.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const group = new THREE.Group();
  const inner = new THREE.Group(); inner.add(asset.root); group.add(inner);
  if (def.scale) inner.scale.setScalar(def.scale);
  if (pl.type === 'mompe') asset.idleEnabled = true; // 빨래는 바람에 살랑여요
  const it = { pl, fixed, group, inner, asset, def };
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
  if (def.throwable && !fixed) { it.arc = new THREE.Group(); it.overlay.add(it.arc); updateArc(it); }
  // 고르기 쉬운 투명 상자
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  it.pick = new THREE.Mesh(new THREE.BoxGeometry(Math.max(size.x, .5), Math.max(size.y, .4), Math.max(size.z, .5)), new THREE.MeshBasicMaterial({ visible: false }));
  it.pick.position.copy(ctr); it.pick.userData.item = it; group.add(it.pick);
  if (fixed) {
    const pin = label('고정', '#6b6352'); pin.scale.multiplyScalar(.75); pin.position.set(0, size.y + .25, 0); pin.material.opacity = .8; group.add(pin); it.pin = pin;
  }
  scene.add(group);
  applyPose(it);
  return it;
}
// 던지기 궤적 미리보기 (점선 포물선과 떨어지는 자리)
const arcMat = new THREE.LineDashedMaterial({ color: '#ea580c', dashSize: .12, gapSize: .08, transparent: true, opacity: .9, depthTest: false });
const POWER_NAMES = ['끔', '약', '중', '강'];
function updateArc(it) {
  if (!it.arc) return;
  for (const c of [...it.arc.children]) { it.arc.remove(c); if (c.isSprite) { c.material.map.dispose(); c.material.dispose(); } else c.geometry.dispose(); }
  const p = it.pl.throwPower | 0;
  if (!p) return;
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
  it.group.position.set(pl.x, 0, pl.z);
  it.group.rotation.set(0, yawOf(pl.rot), 0);
}
function removeItem(it) {
  scene.remove(it.group);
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
  return b;
}
function canPlace(pl, ignore) {
  for (const [x, z, r] of footprintCircles(pl)) {
    if (x - r < YARD.minX - .3 || x + r > YARD.maxX + .3 || z < YARD.minZ - .15 || z > YARD.maxZ + .1) return false;
    for (const [bx, bz, hx, hz] of staticBlocks()) if (Math.abs(x - bx) < hx + r * .8 && Math.abs(z - bz) < hz + r * .8) return false;
    for (const it of items) {
      if (it === ignore) continue;
      for (const [ox, oz, or] of footprintCircles(it.pl)) if (Math.hypot(x - ox, z - oz) < (r + or) * .82) return false;
    }
  }
  return true;
}

// ── 스테이지 시작 ──
async function loadStage(id) {
  stopPlay(true);
  for (const it of [...items]) removeItem(it);
  stage = STAGES.find(s => s.id === id);
  stageDeco.clear();
  if (stage.basket) stageDeco.add(buildBasket(stage.basket));
  if (stage.goal === 'eave') stageDeco.add(buildEave());
  for (const o of stage.obstacles || []) stageDeco.add(buildObstacle(o));
  setSunset(!!stage.sunset);
  for (const f of stage.fixtures) items.push(await makeItem({ ...f, fixed: true }, true));
  const saved = (() => { try { return JSON.parse(localStorage.getItem('gw-layout-' + id) || 'null'); } catch { return null; } })();
  if (params.has('solution')) {
    const { SOLUTIONS } = await import('../tools/solutions.js');
    const sol = SOLUTIONS[id]?.[+params.get('solution') || 0];
    if (sol) for (const p of sol.props) items.push(await makeItem({ opt: 'on', ...p }, false));
  } else if (saved) {
    let hands = 0;
    for (const p of saved) if (unlockedTypes(id).includes(p.type)) {
      if (p.throwPower) { if (hands >= (stage.hands || 0)) { p.throwPower = 0; p.throwAt = 0; } else hands++; }
      items.push(await makeItem(p, false));
    }
  }
  layHalmae(halmae);
  mode = 'edit';
  renderHud();
  showBanner();
  setTimeout(() => { if (mode === 'edit') halmae.say(stage.id === 5 ? LINES.stage5Start : (LINES.talk[save.variant] || LINES.talk.both)); }, 600);
  setTimeout(() => { if (mode === 'edit') halmae.say(''); }, 4200);
  audio.startBgm(90); audio.setTempo(90); audio.duckBgm(false);
}
function saveLayout() {
  const list = items.filter(i => !i.fixed).map(i => ({ type: i.pl.type, x: +i.pl.x.toFixed(3), z: +i.pl.z.toFixed(3), rot: i.pl.rot, opt: i.pl.opt, throwPower: i.pl.throwPower || 0, throwAt: i.pl.throwAt || 0 }));
  try { localStorage.setItem('gw-layout-' + stage.id, JSON.stringify(list)); } catch { /* 무시 */ }
}
// ── 색 테마 (컬러칩) ──
let theme = THEMES[params.get('theme')] ? params.get('theme') : THEMES[save.theme] ? save.theme : DEFAULT_THEME;
let sunsetOn = false;
function applyTheme(name) {
  theme = THEMES[name] ? name : DEFAULT_THEME;
  const T = THEMES[theme], root = document.documentElement.style;
  for (const [k, v] of Object.entries(T.ui)) root.setProperty('--' + k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', T.ui.page);
  SKY.day = { tex: skyTexture(...T.scene.sky), fog: T.scene.fog };
  grass.material.color.set(T.scene.grass); dirt.material.color.set(T.scene.dirt);
  hillNear.color.set(T.scene.hills[0]); hillFar.color.set(T.scene.hills[1]);
  leafMats.forEach((m, i) => m.color.set(T.scene.leaves[i]));
  setSunset(sunsetOn);
}
function setSunset(on) {
  sunsetOn = on;
  const T = THEMES[theme].scene;
  const sky = on ? SKY.dusk : SKY.day;
  scene.background = sky.tex; scene.fog.color.set(sky.fog);
  sun.color.set(on ? '#ff7a3a' : T.sun[0]); sun.intensity = on ? 2.3 : T.sun[1];
  renderer.toneMappingExposure = on ? .92 : T.exposure;
  sun.position.set(on ? -10 : -6, on ? 3.6 : 8, on ? 2 : 6);
  hemi.color.set(on ? '#c98a8a' : T.hemi[0]); hemi.groundColor.set(on ? '#4a3a5e' : T.hemi[1]); hemi.intensity = on ? .5 : T.hemi[2];
  fill.color.set(on ? '#8f8cd8' : T.fill);
  lamps.userData.lights.forEach(l => { l.intensity = on ? 7 : 0; });
  lamps.userData.bulbMat.emissiveIntensity = on ? 2.5 : 0;
}

// ── HUD ──
function renderHud() {
  $('stage-name').textContent = `${stage.id}. ${stage.name}`;
  $('stage-brief').textContent = stage.brief;
  $('stage-learn').textContent = stage.learn;
  $('stage-hint').textContent = stage.hint;
  $('stage-hint').classList.add('hidden');
  $('hint-btn').textContent = '힌트 보기';
  renderDrawer();
  updateMeters();
  updatePlayButton();
  selectItem(null);
  requestAnimationFrame(resize);
}
function renderDrawer() {
  const d = $('drawer'); d.innerHTML = '';
  for (const type of unlockedTypes(stage.id)) {
    const c = document.createElement('div');
    c.className = 'card' + (stage.unlock.includes(type) ? ' new' : '');
    c.dataset.type = type; c.title = PROPS[type].name;
    c.innerHTML = `<img alt="" src="${A.thumbUrl(type)}"><span>${PROPS[type].name}</span>`;
    c.addEventListener('pointerdown', e => startDrawerDrag(e, type));
    c.addEventListener('pointerenter', e => showTip(e, type));
    c.addEventListener('pointerleave', hideTip);
    d.appendChild(c);
  }
  const locked = PROP_ORDER.filter(t => !unlockedTypes(stage.id).includes(t)).length;
  if (locked) { const s = document.createElement('div'); s.className = 'drawer-empty'; s.textContent = `다음 판에서 소품 ${locked}종이 더 열려요`; d.appendChild(s); }
}
function gaugeInfo(g) {
  if (g >= 99.95) return ['깸!', 'var(--g3)'];
  if (g >= 90) return ['버럭 직전', 'var(--g3)'];
  if (g >= 60) return ['짜증', 'var(--g2)'];
  if (g >= 30) return ['뒤척임', 'var(--g1)'];
  return ['깊은 잠', 'var(--g0)'];
}
function updateMeters() {
  const g = sim ? sim.gauge : 0, t = sim ? sim.t : 0;
  $('gauge-num').textContent = Math.round(g);
  const [st, col] = gaugeInfo(g);
  $('gauge-fill').style.width = g + '%'; $('gauge-fill').style.background = col;
  $('gauge-state').textContent = st; $('gauge-state').style.color = col;
  $('chain').textContent = `연쇄 ${sim ? sim.chain.length : 0}`;
  const hc = $('hands-chip');
  hc.classList.toggle('hidden', !stage.hands);
  hc.textContent = `✋ 손 ${handsUsed()} / ${stage.hands || 0}`;
  setGaugeFace(g);
  $('timer').textContent = `${t.toFixed(1)} / ${stage.limit}초`;
  const ev = $('event-chip');
  let txt = '';
  if (stage.broadcastAt) txt = t < stage.broadcastAt ? `방송까지 ${(stage.broadcastAt - t).toFixed(1)}초` : '방송 중!';
  if (stage.rainAt) txt = `소나기까지 ${Math.max(0, stage.rainAt - t).toFixed(1)}초`;
  const hasCooker = items.some(i => i.pl.type === 'cooker');
  if (!txt && hasCooker) txt = t < TUNE.steamDelay ? `밥솥 김까지 ${(TUNE.steamDelay - t).toFixed(1)}초` : '';
  ev.textContent = txt; ev.classList.toggle('hidden', !txt);
}
function updatePlayButton() {
  const b = $('play');
  b.textContent = mode === 'play' ? '■ 멈춤·되감기' : '▶ 재생';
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
function selectItem(it) {
  if (selected) selected.ring.visible = false;
  selected = it && !it.fixed ? it : null;
  const tools = $('select-tools');
  if (!it || mode !== 'edit') { tools.classList.add('hidden'); return; }
  const d = it.def;
  $('sel-name').textContent = d.name + (it.fixed ? ' (고정)' : '');
  $('sel-info').textContent = `받으면: ${d.input}. 하는 일: ${d.output}. 소음 ${d.noise}.`;
  for (const id of ['rot-left', 'rot-right', 'sel-remove']) $(id).classList.toggle('hidden', !!it.fixed);
  const opt = $('opt-toggle');
  if (d.options && !it.fixed) { opt.classList.remove('hidden'); opt.textContent = (d.options.find(o => o[0] === (it.pl.opt || 'on')) || d.options[0])[1] + ' ⇄'; }
  else opt.classList.add('hidden');
  const canThrow = d.throwable && !it.fixed;
  $('throw-power').classList.toggle('hidden', !canThrow);
  $('throw-time').classList.toggle('hidden', !canThrow || !(it.pl.throwPower | 0));
  if (canThrow) {
    $('throw-power').textContent = `✋ 던지기: ${POWER_NAMES[it.pl.throwPower | 0]}`;
    $('throw-power').setAttribute('aria-pressed', (it.pl.throwPower | 0) > 0);
    $('throw-time').textContent = `⏱ ${it.pl.throwAt || 0}초에`;
  }
  tools.classList.remove('hidden');
  if (selected) selected.ring.visible = true;
}
function rotateSelected(dir) {
  if (!selected || mode !== 'edit') return;
  const pl = selected.pl, old = pl.rot;
  pl.rot = (pl.rot + dir + 8) % 8;
  if (!canPlace(pl, selected)) { pl.rot = old; toast('돌릴 자리가 없어요'); return; }
  applyPose(selected); audio.sfx('rotate'); saveLayout();
}
$('rot-left').onclick = () => rotateSelected(1);
$('rot-right').onclick = () => rotateSelected(-1);
$('sel-remove').onclick = () => { if (selected) { removeItem(selected); audio.sfx('remove'); selectItem(null); saveLayout(); } };
$('throw-power').onclick = () => {
  if (!selected) return;
  const pl = selected.pl, next = ((pl.throwPower | 0) + 1) % 4;
  if (next > 0 && !(pl.throwPower | 0) && handsUsed(selected) >= (stage.hands || 0)) {
    toast(stage.hands ? `이 판은 손으로 ${stage.hands}번만 던질 수 있어요` : '이 판에서는 던질 수 없어요', 1800);
    audio.sfx('fail'); return;
  }
  pl.throwPower = next; if (!next) pl.throwAt = 0;
  updateArc(selected); selectItem(selected); updateMeters(); audio.sfx('click'); saveLayout();
};
$('throw-time').onclick = () => {
  if (!selected) return;
  const ts = TUNE.throwTimes, pl = selected.pl;
  pl.throwAt = ts[(ts.indexOf(pl.throwAt || 0) + 1) % ts.length];
  updateArc(selected); selectItem(selected); audio.sfx('click'); saveLayout();
};
$('opt-toggle').onclick = () => {
  if (!selected) return;
  const opts = selected.def.options, cur = selected.pl.opt || opts[0][0];
  selected.pl.opt = opts[(opts.findIndex(o => o[0] === cur) + 1) % opts.length][0];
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
  e.preventDefault(); hideTip();
  audio.unlockAudio();
  const pl = { type, x: 0, z: 1, rot: type === 'fan' ? 4 : 0, opt: PROPS[type].options ? 'on' : undefined };
  drag = { pl, item: null, fromDrawer: true, pending: true, x: e.clientX, y: e.clientY, id: e.pointerId };
  const it = await makeItem(pl, false);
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
  applyPose(it);
  const ok = canPlace(it.pl, it);
  it.ring.visible = true;
  it.ring.children.forEach(m => { m.material = ok ? ghostMat : badMat; });
  drag.ok = ok && !onDrawer;
}
function endDrag(cancel) {
  if (!drag) return;
  const d = drag; drag = null;
  $('drawer').classList.remove('drop');
  const it = d.item;
  if (!it) return;
  it.ring.children.forEach(m => { m.material = ghostMat; });
  if (cancel || overDrawer(d.y) || !d.ok) {
    if (d.fromDrawer || overDrawer(d.y)) { removeItem(it); if (!d.fromDrawer) audio.sfx('remove'); selectItem(null); }
    else { Object.assign(it.pl, d.orig); applyPose(it); toast('여기에는 놓을 수 없어요'); }
    saveLayout();
    return;
  }
  audio.sfx('place');
  selectItem(it); saveLayout();
}
addEventListener('pointermove', e => {
  if (drag && e.pointerId === drag.id) { if (drag.pending) { drag.x = e.clientX; drag.y = e.clientY; } else moveDrag(e.clientX, e.clientY); }
  if (pinch && pinch.ids.has(e.pointerId)) pinchMove(e);
  if (camPinch && camPinch.ids.has(e.pointerId)) camPinchMove(e);
  else if (camPress && e.pointerId === camPress.id) camPressMove(e);
});
addEventListener('pointerup', e => {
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
addEventListener('pointercancel', () => { endDrag(true); canvasPress = null; pinch = null; camPress = null; camPinch = null; });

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
      drag = { pl: it.pl, item: it, fromDrawer: false, id: e.pointerId, orig: { ...it.pl }, offset: [it.pl.x - p.x, it.pl.z - p.z], x: e.clientX, y: e.clientY };
    } else if (it?.fixed) toast(it.def.name + '은(는) 움직일 수 없어요');
  }
  if (!drag && !canvasPress && e.pointerType === 'mouse' && mode === 'edit') {
    const it = itemAt(e.clientX, e.clientY);
    canvas.style.cursor = it ? (it.fixed ? 'help' : 'grab') : 'default';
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
  if (e.target.closest?.('input,textarea')) return;
  if (e.code === 'Space' && !$('hud').classList.contains('hidden') && $('result').classList.contains('hidden')) { e.preventDefault(); togglePlay(); }
  if ((e.key === 'r' || e.key === 'R') && selected) rotateSelected(e.shiftKey ? 1 : -1);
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
$('clear').onclick = () => { if (mode !== 'edit') return; for (const it of items.filter(i => !i.fixed)) removeItem(it); selectItem(null); saveLayout(); audio.sfx('remove'); };
$('mute').onclick = () => { audio.setMuted(!audio.isMuted()); syncMute(); };
function syncMute() { $('mute').textContent = audio.isMuted() ? '소리 끔' : '소리 켬'; $('mute').setAttribute('aria-pressed', audio.isMuted()); }
syncMute();
$('hint-btn').onclick = () => { const h = $('stage-hint'); h.classList.toggle('hidden'); $('hint-btn').textContent = h.classList.contains('hidden') ? '힌트 보기' : '힌트 숨기기'; };
$('menu').onclick = () => { stopPlay(true); showSelect(); };

function togglePlay() {
  audio.unlockAudio();
  if (mode === 'edit') startPlay(); else if (mode === 'play') { stopPlay(); audio.sfx('rewind'); }
}
function placements() { return items.map(i => ({ ...i.pl, fixed: i.fixed })); }
let reactState = null;
function startPlay() {
  selectItem(null);
  sim = createSim(stage, placements());
  sim.processed = 0;
  mode = 'play'; simAcc = 0; playStart = performance.now();
  reactState = { last: -9, level: 0, propSaid: new Set(), lastLine: 0 };
  slowmo = { until: 0, used: false };
  for (const it of items) { it.overlay.visible = false; it.ring.visible = false; if (it.pin) it.pin.visible = false; }
  halmae.say('');
  audio.sfx('start'); audio.setTempo(120);
  updatePlayButton();
}
function stopPlay(silent) {
  if (sim) { sim.dispose(); sim = null; }
  if (mode === 'play' || mode === 'result') mode = 'edit';
  $('result').classList.add('hidden');
  for (const it of items) {
    applyPose(it); it.inner.position.set(0, 0, 0);
    it.group.visible = true; it.asset.root.visible = true;
    it.overlay.visible = true; if (it.pin) it.pin.visible = true;
    if (it.flyer) { scene.remove(it.flyer); it.flyer = null; it.asset.parts.pants.visible = true; }
    if (it.pl.type === 'fan') it.asset.idleEnabled = false;
    if (it.pl.type === 'mompe') it.asset.idleEnabled = true;
  }
  for (const fx of effects) fx.dispose(); effects.length = 0;
  rain.visible = false;
  slowmo = { until: 0, used: false }; setCrisis(false); endCine();
  if (halmae && stage) { halmae.stand(); layHalmae(halmae); halmae.say(''); }
  audio.setTempo(90); audio.duckBgm(false); if (!silent) audio.startBgm(90);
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
function ripple(x, z, r, color = '#f97316', life = .9, y = .03) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 3; scene.add(m);
  const fx = { t: 0, update(dt) { this.t += dt; const k = this.t / life; m.scale.setScalar(.05 + k * r); m.material.opacity = .8 * (1 - k); return k < 1; }, dispose() { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } };
  effects.push(fx);
}
function floatText(text, x, y, z, color = '#2d2a22') {
  const s = label(text, color); s.position.set(x, y, z); scene.add(s);
  const fx = { t: 0, update(dt) { this.t += dt; s.position.y += dt * .5; s.material.opacity = 1 - this.t / 1.4; return this.t < 1.4; }, dispose() { scene.remove(s); s.material.map.dispose(); s.material.dispose(); } };
  effects.push(fx);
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

// ── 시뮬레이션 이벤트 → 화면·소리·할매 ──
function itemById(id) { return items[id]; }
function handleEvent(e) {
  const it = e.id != null ? itemById(e.id) : null;
  switch (e.kind) {
    case 'activate': {
      const c = it ? it.group.position : new THREE.Vector3();
      floatText(`연쇄 ${e.chain}!`, c.x, 1.6, c.z, '#c2410c');
      showCombo(e.chain, it ? it.def.name : '');
      audio.sfx('chain', e.chain);
      break;
    }
    case 'fan': it.asset.idleEnabled = true; it.asset.playGag(); audio.sfx('fan'); break;
    case 'release': it.flyer = makeFlyer(it); it.asset.idleEnabled = false; audio.sfx('release'); break;
    case 'cover': { const tgt = e.target === 'halmae' ? null : itemById(e.targetId); const p = tgt ? tgt.group.position : new THREE.Vector3(HALMAE_HEAD.x, 0, HALMAE_HEAD.z); floatText(e.target === 'halmae' ? '할매 얼굴에 덮음!' : '덮음! 소리 절반', p.x, 1.2, p.z, '#2f6b4f'); audio.sfx('cover'); break; }
    case 'hop': audio.sfx('hop'); break;
    case 'throw': { audio.sfx('throw'); const c = it.group.position; floatText('휙!', c.x, .9, c.z, '#c2410c'); break; }
    case 'clang': { audio.sfx('clang'); const c = it.group.position; floatText('깡!', c.x, 1.0, c.z, '#475569'); ripple(c.x, c.z, 1.2, '#94a3b8', .5); break; }
    case 'shatter': {
      audio.sfx('shatter'); floatText('쨍그랑!', e.x, 1.1, e.z, '#b45309');
      puff(e.x, .2, e.z, '#e6c25a', 22, 2.2, 1.3); ripple(e.x, e.z, 1.8, '#f59e0b', .6);
      it.group.visible = false; shakeScreen(.25);
      break;
    }
    case 'land': audio.sfx('land'); break;
    case 'thud': audio.sfx('thud'); puff(it.group.position.x, .1, it.group.position.z, '#d8c29a', 8, .9, .8); break;
    case 'rattle': it.asset.playGag(); audio.sfx('rattle'); break;
    case 'break': shakeScreen(.4); audio.sfx('break'); puff(it.pl.x, .5, it.pl.z, '#7a4a2a', 26, 2.4, 1.6); it.asset.root.visible = false; halmae.say(LINES.broken, true); break;
    case 'broadcast': it.asset.playGag(); audio.sfx('broadcast'); break;
    case 'wave': ripple(e.x, e.z, e.r, '#f97316', 1.1); audio.sfx('wave'); break;
    case 'steam': it.asset.playGag(); audio.sfx('steam'); break;
    case 'pop': {
      it.asset.playGag(); audio.sfx('pop'); shakeScreen(.6);
      ripple(e.x, e.z, TUNE.blastRadius, '#ef4444', .7);
      puff(e.x, .8, e.z, '#fff7dc', 60, 4, 1.8);
      break;
    }
    case 'noise': {
      if (e.amount >= 2) ripple(e.x, e.z, Math.min(2.2, .4 + e.amount / 25), '#eab308', .7, .035);
      halmaeReact(e);
      break;
    }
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
function shakeScreen(amount) { shake = Math.max(shake, amount); }
function showBanner() {
  const el = $('banner');
  const fresh = stage.unlock.map(t => PROPS[t].name).join(', ');
  el.innerHTML = `<small>${stage.id}판</small><b>${stage.name}</b><p>${stage.brief}</p>` +
    `<div class="banner-tags"><span>새 소품: ${fresh}</span>${stage.hands ? `<span>✋ 던지기 ${stage.hands}번</span>` : ''}${(stage.obstacles || []).length ? `<span>고정 장애물 ${stage.obstacles.length}개</span>` : ''}</div>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(showBanner.t); showBanner.t = setTimeout(() => el.classList.remove('on'), 2600);
}
const FACES = [[99.95, '😫'], [90, '😡'], [60, '😠'], [30, '😪'], [0, '😴']];
function setGaugeFace(g) {
  const f = FACES.find(([v]) => g >= v)[1], el = $('gauge-face');
  if (el.textContent !== f) el.textContent = f;
  document.querySelector('.meters').classList.toggle('shaky', g >= 60 && g < 99.95);
  if (mode === 'play') setCrisis(g >= 90 && g < 99.95);
}
// 위기 연출: 게이지가 처음 90을 넘으면 1.5초 동안 느리게 흐르고 할매 쪽으로 다가가요.
let slowmo = { until: 0, used: false }, crisis = false;
function setCrisis(on) {
  $('vignette').classList.toggle('on', on);
  if (on && !crisis && !slowmo.used && stage?.goal !== 'wake') {
    slowmo.used = true; slowmo.until = performance.now() + 1500;
    focusHalmae(1.35); audio.sfx('heartbeat');
    setTimeout(() => { if (mode === 'play') endCine(); }, 1700);
  }
  if (!on && crisis && mode === 'play') endCine();
  crisis = on;
}

function pick(list, n) { return list[n % list.length]; }
function halmaeReact(e) {
  const g = e.gauge, rs = reactState;
  if (g >= 99.95) return;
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
async function onEnd(e) {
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
    const line = stage.goal === 'wake'
      ? (e.ok ? (stats.chainTypes.length >= 8 ? LINES.stage5Win8 : stats.chain >= 6 ? LINES.stage5Win6 : LINES.stage5Win) : wakeLines[0])
      : pick(wakeLines, (save.wakeCount = (save.wakeCount || 0) + 1));
    lastWakeLine = line;
    audio.sfx('wake'); setCrisis(false); focusHalmae(1.9);
    setTimeout(() => audio.sfx('drum'), 1200);
    await halmae.playGag(line);
    if (stage.goal === 'wake' && e.ok) { halmae.expr('smug', .3); setTimeout(() => halmae.expr('pleased', .3), 1400); }
    msg = stage.goal === 'wake' ? (e.ok ? '할매가 저녁 드시러 일어나셨어요!' : '할매는 깼지만 뻥튀기가 안 터졌어요.\n뻥튀기를 터뜨려서 깨워야 해요.') : line.replace(/\n/g, ' ');
  } else if (e.ok) {
    setCrisis(false); focusHalmae(1.6);
    msg = pick(LINES.clear, stage.id);
    halmae.say(msg, false); halmae.expr('pleased', .4);
    audio.sfx('clear');
    await wait(1600);
  } else {
    setCrisis(false);
    audio.sfx('fail');
    await wait(e.reason === 'rain' ? 1800 : 900);
  }
  const quote = (e.reason === 'woke' || e.reason === 'woke-without-pop' || e.ok) && msg && !/할매가 저녁|뻥튀기가 안/.test(msg) ? msg : (e.reason === 'woke' || e.reason === 'woke-without-pop') ? lastWakeLine : '';
  if (mode !== 'result') return;
  const reasonText = {
    goal: '', broken: '장독이 깨졌어요. 세게 부딪히지 않게 해 보세요.',
    timeout: '시간이 다 됐어요. 연쇄가 목표까지 닿지 않았어요.',
    rain: '소나기가 왔는데 아직 처마 밑에 안 들어간 물건이 있어요.',
  }[e.reason];
  if (reasonText) msg = reasonText;
  if (msg === quote) msg = '';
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
    save.open = Math.max(save.open, Math.min(5, stage.id + 1));
    writeSave();
  }
  $('result-title').textContent = ok ? (stage.goal === 'wake' ? '뻥이요! 성공' : '성공!') : (stage.goal === 'wake' ? '아직이에요' : '할매가… 깼어요?');
  if (!ok && !/woke/.test(String(msg)) && msg && !msg.includes('문디') && !msg.includes('서래이') && !msg.includes('시끼') && !msg.includes('할배')) $('result-title').textContent = '실패';
  const total = ok ? save.stars[stage.id] : best;
  $('result-stars').innerHTML = [1, 2, 3].map(n => `<span class="${stars.includes(n) ? 'on' : ''}">★</span>`).join('');
  const s3 = stage.star3.text;
  $('result-list').innerHTML = [
    ['목표를 이뤄요', 1], ['처음 풀이와 다른 연쇄로 한 번 더 성공해요', 2], [s3, 3],
  ].map(([t, n]) => `<li class="${total.includes(n) ? 'on' : ''}">${t}</li>`).join('');
  const extra = ok ? `\n이번 연쇄: ${stats.order.map(t => PROPS[t]?.name || t).join(' → ')}` : '';
  $('result-msg').textContent = [msg, extra.trim()].filter(Boolean).join('\n');
  const next = $('result-next');
  next.classList.toggle('hidden', !ok);
  next.textContent = stage.id < 5 ? '다음 판' : '스테이지 목록';
  $('result').classList.remove('hidden');
  stars.forEach((n, i) => setTimeout(() => audio.sfx('star'), 200 + i * 220));
}
$('result-retry').onclick = () => { stopPlay(); };
$('result-next').onclick = async () => {
  $('result').classList.add('hidden');
  if (stage.id < 5) await loadStage(stage.id + 1);
  else { stopPlay(true); showSelect(); }
};

// ── 화면 전환 ──
function showSelect() {
  mode = 'idle';
  $('hud').classList.add('hidden'); $('title').classList.add('hidden'); $('result').classList.add('hidden');
  const list = $('stage-list'); list.innerHTML = '';
  for (const s of STAGES) {
    const b = document.createElement('button'); b.className = 'stage-btn';
    const got = save.stars[s.id] || [];
    const locked = s.id > save.open;
    b.disabled = locked;
    b.innerHTML = `<b>${s.id}. ${s.name}</b><small>${locked ? '앞 판을 깨면 열려요' : s.brief}</small><span class="s">${[1, 2, 3].map(n => got.includes(n) ? '★' : '☆').join('')}</span>`;
    b.onclick = async () => { $('select').classList.add('hidden'); $('hud').classList.remove('hidden'); audio.unlockAudio(); await loadStage(s.id); };
    list.appendChild(b);
  }
  const tr = $('theme-row'); tr.innerHTML = '';
  for (const k of THEME_ORDER) {
    const b = document.createElement('button'); b.className = 'theme-btn'; b.setAttribute('aria-pressed', k === theme);
    b.innerHTML = `<i>${THEMES[k].chips.slice(0, 4).map(c => `<s style="background:${c}"></s>`).join('')}</i>${THEMES[k].name}`;
    b.onclick = () => { applyTheme(k); save.theme = k; writeSave(); audio.sfx('click'); showSelect(); };
    tr.appendChild(b);
  }
  $('select').classList.remove('hidden');
}
async function chooseHalmae(variant) {
  save.variant = variant; writeSave();
  if (halmae) scene.remove(halmae.root);
  $('title').classList.add('hidden');
  $('loading').classList.remove('hidden'); $('load-msg').textContent = '할매가 평상에 눕는 중이에요…';
  halmae = await getHalmae(variant);
  scene.add(halmae.root); layHalmae(halmae);
  $('loading').classList.add('hidden');
  showSelect();
}
document.querySelectorAll('.halmae-card').forEach(b => b.onclick = () => { audio.unlockAudio(); chooseHalmae(b.dataset.variant); });
$('change-halmae').onclick = () => { $('select').classList.add('hidden'); $('title').classList.remove('hidden'); };

// ── 메인 루프 ──
const clock = new THREE.Timer(); let snoreT = 0;
function frame() {
  clock.update(); const dt = Math.min(clock.getDelta(), .1);
  if (window.__freeze) { tickCamera(dt); placeBubble(); renderer.render(scene, camera); requestAnimationFrame(frame); return; } // 시안 캡처용 정지
  if (mode === 'play' && sim) {
    const slow = performance.now() < slowmo.until;
    $('slowmo').classList.toggle('on', slow);
    simAcc += dt * speed * (slow ? .3 : 1);
    let n = 0;
    while (simAcc >= DT && n < 8 && !sim.result) { sim.step(); simAcc -= DT; n++; }
    if (n >= 8) simAcc = 0;
    while (sim.processed < sim.events.length) handleEvent(sim.events[sim.processed++]);
    syncBodies();
    updateMeters();
  } else if (mode === 'result' && sim) {
    while (sim.processed < sim.events.length) handleEvent(sim.events[sim.processed++]);
  }
  const adt = dt * (mode === 'play' ? speed * (performance.now() < slowmo.until ? .3 : 1) : 1);
  for (const it of items) it.asset.update(adt);
  house?.update?.(dt);
  snoreT += dt;
  if (snoreT > 3.6 && halmae && (mode === 'edit' || mode === 'play') && (!sim || sim.gauge < 30)) { snoreT = 0; audio.sfx('snore'); }
  halmae?.update(dt);
  for (let i = effects.length - 1; i >= 0; i--) if (!effects[i].update(adt)) { effects[i].dispose(); effects.splice(i, 1); }
  tickCamera(dt);
  if (shake > 0) {
    shake = Math.max(0, shake - dt * 1.6);
    const s = shake * .12 * Math.sin(performance.now() * .09);
    camera.position.x += s; camera.position.y += s * .6; camera.updateMatrixWorld();
    if (shake === 0) updateCamera();
  }
  placeBubble();
  if (rain.visible) { rain.position.y = -((performance.now() / 1000 * 6) % 2); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
const Y_OFFSET = { gomusin: .1, darai: .16, fan: 0, cooker: 0, dosirak: .09, bowl: .1 };
const TUMBLE = new Set(['dosirak', 'bowl', 'gomusin']); // 던지면 굴러가는 작은 물건은 회전도 따라가요
const offV = new THREE.Vector3();
function syncBodies() {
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
    const { RoomEnvironment } = await A.loadRoomEnvironment();
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45; pm.dispose();
    await Promise.all([buildHouse(), buildDecor()]);
    bar.style.width = '70%';
    await Promise.all(PROP_ORDER.map(t => A.loadPropModule(t)));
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
    $('loading').classList.add('hidden');
    $('title').classList.remove('hidden');
  }
  window.__game = { get sim() { return sim; }, get mode() { return mode; }, items: () => items, startPlay, stopPlay, loadStage, camera, scene, say: showBubble, combo: showCombo, focusHalmae, applyTheme };
}
boot();
