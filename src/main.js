// 할머니 낮잠 대작전 — 화면, 배치 조작, 재생 흐름이에요.
// 규칙과 물리는 sim.js, 소리는 audio.js, 스테이지 데이터는 stages.js에 있어요.
import * as THREE from 'three';
import { initPhysics, createSim, DT, toWorld, starsFor } from './sim.js';
import { PROPS, PROP_ORDER, DIRS, yawOf, TUNE } from './defs.js';
import { STAGES, YARD, PYEONGSANG, HALMAE_HEAD, STONE, EAVE, LINES } from './stages.js';
import * as A from './assets.js';
import * as audio from './audio.js';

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
const scene = new THREE.Scene();
const DAY_SKY = new THREE.Color('#cfe6e6'), DUSK_SKY = new THREE.Color('#f0b98a');
scene.background = DAY_SKY.clone();
const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, .1, 100);
const CAM_DIR = new THREE.Vector3(.42, .78, 1).normalize();
const CAM_TARGET = new THREE.Vector3(0, .4, .55);

const hemi = new THREE.HemisphereLight(0xfffaf0, 0xb7a07a, .9);
const sun = new THREE.DirectionalLight(0xfff3df, 2.0);
sun.position.set(-4, 10, 5); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
const fill = new THREE.DirectionalLight(0xdfeaff, .45); fill.position.set(5, 4, -3);
scene.add(hemi, sun, sun.target, fill);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  // 마당 전체가 화면 안에 들어오도록 직교 카메라 범위를 맞춰요. 위·아래 HUD 자리를 비워요.
  camera.position.copy(CAM_TARGET).addScaledVector(CAM_DIR, 30);
  camera.lookAt(CAM_TARGET); camera.updateMatrixWorld();
  const pts = [[YARD.minX, 0, YARD.minZ - .6], [YARD.maxX, 0, YARD.minZ - .6], [YARD.minX, 0, YARD.maxZ + .3], [YARD.maxX, 0, YARD.maxZ + .3], [-3.3, 3.6, -3], [3.3, 3.6, -3]];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const v = new THREE.Vector3();
  for (const p of pts) { v.set(...p).applyMatrix4(camera.matrixWorldInverse); minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y); }
  // HUD가 실제로 차지하는 높이를 재서 그만큼 비워요.
  const hudOn = !$('hud').classList.contains('hidden');
  const narrow = w < 720;
  let topPx = narrow ? 150 : 20, botPx = narrow ? 175 : 130;
  if (hudOn) {
    const top = document.querySelector('#hud .top').getBoundingClientRect();
    const bottom = document.querySelector('#hud .bottom').getBoundingClientRect();
    topPx = narrow ? top.bottom + 4 : 20;
    botPx = h - bottom.top + 4;
  }
  const usableH = Math.max(120, h - topPx - botPx);
  const unitsW = maxX - minX, unitsH = maxY - minY;
  const scale = Math.max(unitsW / w, unitsH / usableH); // 화면 1px당 월드 단위
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const halfW = w * scale / 2;
  camera.left = cx - halfW; camera.right = cx + halfW;
  // 위 HUD보다 아래 HUD가 크면 장면을 조금 위로 올려요.
  const centerPx = topPx + usableH / 2;
  camera.top = cy + centerPx * scale; camera.bottom = cy - (h - centerPx) * scale;
  camera.updateProjectionMatrix();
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
}, 10);

const world = new THREE.Group(); scene.add(world);
const grass = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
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
  h.parts.speech.scale.multiplyScalar(.9);
  halmaes[variant] = h;
  return h;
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
  setSunset(!!stage.sunset);
  for (const f of stage.fixtures) items.push(await makeItem({ ...f, fixed: true }, true));
  const saved = (() => { try { return JSON.parse(localStorage.getItem('gw-layout-' + id) || 'null'); } catch { return null; } })();
  if (params.has('solution')) {
    const { SOLUTIONS } = await import('../tools/solutions.js');
    const sol = SOLUTIONS[id]?.[+params.get('solution') || 0];
    if (sol) for (const p of sol.props) items.push(await makeItem({ opt: 'on', ...p }, false));
  } else if (saved) for (const p of saved) if (unlockedTypes(id).includes(p.type)) items.push(await makeItem(p, false));
  layHalmae(halmae);
  mode = 'edit';
  renderHud();
  setTimeout(() => { if (mode === 'edit') halmae.say(stage.id === 5 ? LINES.stage5Start : (LINES.talk[save.variant] || LINES.talk.both)); }, 600);
  setTimeout(() => { if (mode === 'edit') halmae.say(''); }, 4200);
  audio.startBgm(90); audio.setTempo(90); audio.duckBgm(false);
}
function saveLayout() {
  const list = items.filter(i => !i.fixed).map(i => ({ type: i.pl.type, x: +i.pl.x.toFixed(3), z: +i.pl.z.toFixed(3), rot: i.pl.rot, opt: i.pl.opt }));
  try { localStorage.setItem('gw-layout-' + stage.id, JSON.stringify(list)); } catch { /* 무시 */ }
}
function setSunset(on) {
  scene.background.copy(on ? DUSK_SKY : DAY_SKY);
  sun.color.set(on ? '#ffb070' : '#fff3df'); sun.intensity = on ? 1.5 : 2.0;
  sun.position.set(on ? -8 : -4, on ? 5 : 10, on ? 3 : 5);
  hemi.color.set(on ? '#ffd2a8' : '#fffaf0'); hemi.groundColor.set(on ? '#7a5a6a' : '#b7a07a'); hemi.intensity = on ? .75 : .9;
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
});
addEventListener('pointerup', e => {
  if (pinch && pinch.ids.has(e.pointerId)) { pinch = null; return; }
  if (canvasPress && e.pointerId === canvasPress.id) {
    const cp = canvasPress; canvasPress = null;
    if (!cp.moved) { selectItem(cp.item); if (cp.item) audio.sfx('click'); if (cp.item?.fixed) toast(cp.item.def.name + '은(는) 고정 소품이에요'); }
    else endDrag(false);
    return;
  }
  if (drag && e.pointerId === drag.id) endDrag(false);
});
addEventListener('pointercancel', () => { endDrag(true); canvasPress = null; pinch = null; });

// 캔버스에서 소품 집기 / 두 손가락 비틀기
let canvasPress = null, pinch = null;
const activePointers = new Map();
canvas.addEventListener('pointerdown', e => {
  audio.unlockAudio();
  activePointers.set(e.pointerId, e);
  if (mode !== 'edit') return;
  if (activePointers.size === 2 && selected) {
    const [a, b] = [...activePointers.values()];
    pinch = { ids: new Set([a.pointerId, b.pointerId]), pts: { [a.pointerId]: [a.clientX, a.clientY], [b.pointerId]: [b.clientX, b.clientY] }, acc: 0, last: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) };
    canvasPress = null; endDrag(true);
    return;
  }
  const it = itemAt(e.clientX, e.clientY);
  canvasPress = { id: e.pointerId, item: it, x: e.clientX, y: e.clientY, moved: false };
});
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
  if (mode !== 'edit') return;
  e.preventDefault();
  const it = itemAt(e.clientX, e.clientY);
  if (it && !it.fixed && it !== selected) selectItem(it);
  if (selected) rotateSelected(e.deltaY > 0 ? -1 : 1);
}, { passive: false });
addEventListener('keydown', e => {
  if (e.target.closest?.('input,textarea')) return;
  if (e.code === 'Space' && !$('hud').classList.contains('hidden') && $('result').classList.contains('hidden')) { e.preventDefault(); togglePlay(); }
  if ((e.key === 'r' || e.key === 'R') && selected) rotateSelected(e.shiftKey ? 1 : -1);
  if ((e.key === 'Delete' || e.key === 'Backspace') && selected && mode === 'edit') $('sel-remove').click();
  if (e.key === 'Escape') selectItem(null);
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
    it.overlay.visible = true; if (it.pin) it.pin.visible = true;
    if (it.flyer) { scene.remove(it.flyer); it.flyer = null; it.asset.parts.pants.visible = true; }
    if (it.pl.type === 'fan') it.asset.idleEnabled = false;
    if (it.pl.type === 'mompe') it.asset.idleEnabled = true;
  }
  for (const fx of effects) fx.dispose(); effects.length = 0;
  rain.visible = false;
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
      audio.sfx('chain', e.chain);
      break;
    }
    case 'fan': it.asset.idleEnabled = true; it.asset.playGag(); audio.sfx('fan'); break;
    case 'release': it.flyer = makeFlyer(it); it.asset.idleEnabled = false; audio.sfx('release'); break;
    case 'cover': { const tgt = e.target === 'halmae' ? null : itemById(e.targetId); const p = tgt ? tgt.group.position : new THREE.Vector3(HALMAE_HEAD.x, 0, HALMAE_HEAD.z); floatText(e.target === 'halmae' ? '할매 얼굴에 덮음!' : '덮음! 소리 절반', p.x, 1.2, p.z, '#2f6b4f'); audio.sfx('cover'); break; }
    case 'hop': audio.sfx('hop'); break;
    case 'land': audio.sfx('land'); break;
    case 'thud': audio.sfx('thud'); puff(it.group.position.x, .1, it.group.position.z, '#d8c29a', 8, .9, .8); break;
    case 'rattle': it.asset.playGag(); audio.sfx('rattle'); break;
    case 'break': audio.sfx('break'); puff(it.pl.x, .5, it.pl.z, '#7a4a2a', 26, 2.4, 1.6); it.asset.root.visible = false; halmae.say(LINES.broken, true); break;
    case 'broadcast': it.asset.playGag(); audio.sfx('broadcast'); break;
    case 'wave': ripple(e.x, e.z, e.r, '#f97316', 1.1); audio.sfx('wave'); break;
    case 'steam': it.asset.playGag(); audio.sfx('steam'); break;
    case 'pop': {
      it.asset.playGag(); audio.sfx('pop');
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
    audio.sfx('wake');
    setTimeout(() => audio.sfx('drum'), 1200);
    await halmae.playGag(line);
    if (stage.goal === 'wake' && e.ok) { halmae.expr('smug', .3); setTimeout(() => halmae.expr('pleased', .3), 1400); }
    msg = stage.goal === 'wake' ? (e.ok ? '할매가 저녁 드시러 일어나셨어요!' : '할매는 깼지만 뻥튀기가 안 터졌어요.\n뻥튀기를 터뜨려서 깨워야 해요.') : line.replace(/\n/g, ' ');
  } else if (e.ok) {
    halmae.say(pick(LINES.clear, stage.id), false); halmae.expr('pleased', .4);
    audio.sfx('clear');
    await wait(1600);
  } else {
    audio.sfx('fail');
    await wait(e.reason === 'rain' ? 1800 : 900);
  }
  if (mode !== 'result') return;
  const reasonText = {
    goal: '', broken: '장독이 깨졌어요. 세게 부딪히지 않게 해 보세요.',
    timeout: '시간이 다 됐어요. 연쇄가 목표까지 닿지 않았어요.',
    rain: '소나기가 왔는데 아직 처마 밑에 안 들어간 물건이 있어요.',
  }[e.reason];
  if (reasonText) msg = reasonText;
  showResult(result.ok, stars, msg, signature, stats);
}
const wait = ms => new Promise(r => setTimeout(r, ms));

function showResult(ok, stars, msg, signature, stats) {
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
  const extra = ok ? `\n이번 연쇄: ${stats.order.map(t => PROPS[t]?.name || t).join(' → ')} (게이지 최고 ${Math.round(stats.maxGauge)})` : '';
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
  if (stage.id < 5) { await loadStage(stage.id + 1); toast(`새 소품: ${stage.unlock.map(t => PROPS[t].name).join(', ')}`, 2200); }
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
  if (mode === 'play' && sim) {
    simAcc += dt * speed;
    let n = 0;
    while (simAcc >= DT && n < 8 && !sim.result) { sim.step(); simAcc -= DT; n++; }
    if (n >= 8) simAcc = 0;
    while (sim.processed < sim.events.length) handleEvent(sim.events[sim.processed++]);
    syncBodies();
    updateMeters();
  } else if (mode === 'result' && sim) {
    while (sim.processed < sim.events.length) handleEvent(sim.events[sim.processed++]);
  }
  const adt = dt * (mode === 'play' ? speed : 1);
  for (const it of items) it.asset.update(adt);
  house?.update?.(dt);
  snoreT += dt;
  if (snoreT > 3.6 && halmae && (mode === 'edit' || mode === 'play') && (!sim || sim.gauge < 30)) { snoreT = 0; audio.sfx('snore'); }
  halmae?.update(dt);
  for (let i = effects.length - 1; i >= 0; i--) if (!effects[i].update(adt)) { effects[i].dispose(); effects.splice(i, 1); }
  if (rain.visible) { rain.position.y = -((performance.now() / 1000 * 6) % 2); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
const Y_OFFSET = { gomusin: .1, darai: .16, fan: 0, cooker: 0 };
function syncBodies() {
  for (const e of sim.ents) {
    const it = items[e.id];
    if (e.body) {
      const t = e.body.translation();
      it.group.position.set(t.x, t.y - (Y_OFFSET[e.type] || 0), t.z);
    }
    if (e.pants && it.flyer) {
      const t = e.pants.body.translation(), q = e.pants.body.rotation();
      it.flyer.position.set(t.x, t.y, t.z); it.flyer.quaternion.set(q.x, q.y, q.z, q.w);
    }
  }
}

// ── 시작 ──
async function boot() {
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
    await buildHouse();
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
  window.__game = { get sim() { return sim; }, get mode() { return mode; }, items: () => items, startPlay, stopPlay, loadStage, camera, scene };
}
boot();
