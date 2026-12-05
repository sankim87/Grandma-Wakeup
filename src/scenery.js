// 장소에 고정으로 놓인 배경 소품이에요(소품 서랍의 3D 에셋과 달라요).
// 감나무·장작더미·돌담·댓돌·대문·전봇대·대숲·밭(마당), 좌판·사과 상자·파렛트·멍석·장터 둘레(3장 장터).
// 23차: 상자·원기둥 덩어리였던 것을 나무껍질·나이테·결·화강암 얼룩 같은 그림과 잔 부품으로 다듬었어요.
// 모양만 바뀌어요. 물리 충돌 상자(sim.js obstacleRect)는 그대로라 풀이에는 영향이 없어요.
import * as THREE from 'three';

export function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function canvasTex(w, h, draw, rx = 1, ry = rx) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
  return t;
}
const once = f => { let v; return () => (v ??= f()); };
const std = (o) => new THREE.MeshStandardMaterial({ roughness: .9, ...o });

// ── 공용 재질 (테마가 잎 색을 바꿔요: main.js applyTheme) ──
export const leafMats = ['#4f7a3a', '#5f8c42', '#3f6a33'].map(c => std({ color: c, flatShading: true }));
export const stoneMats = ['#a59f92', '#8e887c', '#b7b0a1', '#9b9283'].map(c => std({ color: c, roughness: .95, flatShading: true }));

// ── 그림(캔버스 텍스처) ──
// 나무껍질: 세로로 갈라진 골과 밝은 등
const barkTex = once(() => canvasTex(128, 256, (g, w, h) => {
  const r = rng(21); g.fillStyle = '#6b4a2f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const x = r() * w, ww = 2 + r() * 5; g.fillStyle = `rgba(${40 + r() * 20},${26 + r() * 14},${14},.55)`; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * .05 + i) * 3, y); g.lineTo(x + ww, h); for (let y = h; y >= 0; y -= 16) g.lineTo(x + ww + Math.sin(y * .05 + i) * 3, y); g.fill(); }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(160,130,95,${.15 + r() * .2})`; g.fillRect(r() * w, r() * h, 2 + r() * 4, 6 + r() * 18); }
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(120,140,70,.25)'; g.beginPath(); g.ellipse(r() * w, r() * h, 6 + r() * 10, 4 + r() * 8, 0, 0, 7); g.fill(); } // 이끼
}));
// 장작 껍질: 참나무 껍질처럼 더 어둡고 거칠어요
const logBarkTex = once(() => canvasTex(128, 128, (g, w, h) => {
  const r = rng(33); g.fillStyle = '#7a5332'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${45 + r() * 25},${28 + r() * 15},16,.7)`; g.lineWidth = 1 + r() * 3; const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - .5) * 10, h * .3, x + (r() - .5) * 10, h * .7, x + (r() - .5) * 6, h); g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(175,140,100,${.2 + r() * .2})`; g.fillRect(r() * w, r() * h, 3, 8 + r() * 10); }
}));
// 나이테: 밝은 속살, 동심원, 바깥 껍질 테, 마른 갈라짐
const endGrainTex = once(() => canvasTex(128, 128, (g, w, h) => {
  const r = rng(5), c = w / 2;
  g.fillStyle = '#5a3a20'; g.fillRect(0, 0, w, h);
  const gr = g.createRadialGradient(c, c, 0, c, c, c * .92); gr.addColorStop(0, '#e9c98f'); gr.addColorStop(.75, '#d8b072'); gr.addColorStop(1, '#b98a4e');
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, c * .9, 0, 7); g.fill();
  for (let k = 1; k < 12; k++) { g.strokeStyle = `rgba(140,95,50,${.25 + r() * .25})`; g.lineWidth = .8 + r(); g.beginPath(); g.ellipse(c + (r() - .5) * 2, c + (r() - .5) * 2, k * c * .075, k * c * .072, 0, 0, 7); g.stroke(); }
  g.strokeStyle = 'rgba(70,40,20,.7)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const a = r() * 6.28; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * c * (.4 + r() * .45), c + Math.sin(a) * c * (.4 + r() * .45)); g.stroke(); }
}));
// 널판 결: 가로 결, 옹이, 판 사이 그늘
export const plankTex = once(() => canvasTex(256, 128, (g, w, h) => {
  const r = rng(17); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(110,70,35,${.12 + r() * .18})`; g.lineWidth = .6 + r() * 1.4; const y = r() * h; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .03 + i) * 3); g.stroke(); }
  for (let i = 0; i < 3; i++) { const x = r() * w, y = r() * h; g.fillStyle = 'rgba(90,55,25,.45)'; g.beginPath(); g.ellipse(x, y, 5, 3, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(90,55,25,.25)'; g.beginPath(); g.ellipse(x, y, 10, 5, 0, 0, 7); g.stroke(); }
}));
// 화강암: 회색 바탕에 검은·흰 알갱이, 빗물 자국
const graniteTex = once(() => canvasTex(256, 256, (g, w, h) => {
  const r = rng(9); g.fillStyle = '#a7a196'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = r(); g.fillStyle = v < .35 ? 'rgba(60,58,55,.55)' : v < .7 ? 'rgba(235,232,225,.55)' : 'rgba(150,130,115,.4)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 8; i++) { const x = r() * w; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(70,65,55,0)'); gr.addColorStop(1, 'rgba(70,65,55,.18)'); g.fillStyle = gr; g.fillRect(x, 0, 6 + r() * 14, h); }
}));
// 흙돌담 속 흙: 누런 흙에 지푸라기
const mudTex = once(() => canvasTex(256, 128, (g, w, h) => {
  const r = rng(13); g.fillStyle = '#b39468'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${90 + r() * 60},${70 + r() * 40},${40 + r() * 20},.35)`; g.fillRect(r() * w, r() * h, 2, 2); }
  for (let i = 0; i < 60; i++) { g.strokeStyle = 'rgba(225,200,130,.55)'; g.lineWidth = 1; const x = r() * w, y = r() * h, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke(); }
}));
// 짚 멍석: 둥글게 감아 엮은 줄
const strawMatTex = once(() => canvasTex(256, 256, (g, w, h) => {
  const r = rng(4), c = w / 2; g.fillStyle = '#d9bf7f'; g.fillRect(0, 0, w, h);
  for (let k = 3; k < c; k += 5) { g.strokeStyle = `rgba(150,115,55,${.35 + r() * .2})`; g.lineWidth = 1.3; g.beginPath(); g.arc(c, c, k, 0, 7); g.stroke(); }
  for (let i = 0; i < 260; i++) { const a = r() * 6.28, d = r() * c; g.strokeStyle = 'rgba(245,225,160,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(c + Math.cos(a) * d, c + Math.sin(a) * d); g.lineTo(c + Math.cos(a + .05) * d, c + Math.sin(a + .05) * d); g.stroke(); }
}));
// 좌판 비닐 상보: 체크무늬와 잔꽃
const clothTex = once(() => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(47,109,138,.55)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 14, h); for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 14);
  g.fillStyle = 'rgba(210,60,60,.8)'; for (let x = 23; x < w; x += 32) for (let y = 23; y < h; y += 32) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
}, 3));
// 소쿠리 엮음
const weaveTex = once(() => canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#c9a463'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(110,80,40,.5)'; c.lineWidth = 2; for (let x = 0; x < w; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 6, h); c.stroke(); } for (let y = 0; y < h; y += 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, 6, 1));
function textTex(lines, { w = 256, h = 128, bg = '#d8b98a', fg = '#7a1f1f', font = 46, border = null } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const r = rng(lines.join('').length + 3); for (let i = 0; i < 200; i++) { g.fillStyle = 'rgba(120,90,50,.12)'; g.fillRect(r() * w, r() * h, 2, 2); }
    if (border) { g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${font}px "Jua","Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
    lines.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * font * 1.1));
  });
}

// 재질 (한 번만 만들어 나눠 써요)
const M = {
  bark: once(() => std({ map: barkTex(), color: '#ffffff' })),
  logBark: once(() => std({ map: logBarkTex() })),
  endGrain: once(() => std({ map: endGrainTex(), roughness: .8 })),
  wood: once(() => std({ map: plankTex(), color: '#b68752', roughness: .8 })),
  woodDark: once(() => std({ map: plankTex(), color: '#7d5631', roughness: .85 })),
  woodPale: once(() => std({ map: plankTex(), color: '#d2ad79', roughness: .85 })),
  granite: once(() => std({ map: graniteTex(), roughness: .95 })),
  mud: once(() => std({ map: mudTex(), roughness: 1 })),
  tile: once(() => std({ color: '#6f6d69', roughness: .6, flatShading: true })),
  tileDark: once(() => std({ color: '#4a4845', roughness: .7 })),
  persimmon: once(() => std({ color: '#f07a1a', roughness: .45 })),
  calyx: once(() => std({ color: '#4e5a2a', roughness: .9, flatShading: true })),
  iron: once(() => std({ color: '#3b3a38', roughness: .5, metalness: .6 })),
  moss: once(() => std({ color: '#6f8a45', roughness: 1, flatShading: true })),
};

// 둥근 돌 모양 4가지 (꼭짓점을 흔들어 각진 자갈처럼)
const rockGeos = once(() => [1, 2, 3, 4].map(s => {
  const g = new THREE.IcosahedronGeometry(.5, 1), p = g.attributes.position, r = rng(s * 101), seen = new Map();
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!seen.has(k)) seen.set(k, .82 + r() * .3); const f = seen.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * .9, p.getZ(i) * f); }
  g.computeVertexNormals(); return g;
}));
function shadowAll(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }
function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; }
// 굽은 원기둥: 높이마다 x·z로 휘고, 밑동은 넓게 벌어져요
function bentCylinder(r0, r1, h, bend, flare = 0, seg = 8, hs = 8, seed = 1) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, hs), p = g.attributes.position, r = rng(seed);
  const ph = r() * 6.28;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + h / 2) / h, fl = 1 + flare * Math.max(0, 1 - t * 5) ** 2 * (1 + .35 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 4 + ph));
    p.setXYZ(i, p.getX(i) * fl + bend[0] * t * t, p.getY(i), p.getZ(i) * fl + bend[1] * t * t);
  }
  g.translate(0, h / 2, 0); g.computeVertexNormals(); return g;
}

// ── 감나무 ──
// 휘어진 줄기와 갈래 가지, 잎 덩어리 여러 송이, 꼭지가 달린 감
export function buildTree(seed = 1, size = 1, fruit = true) {
  seed = Math.abs(seed) + 1; // 마당 좌표로 만든 씨앗은 음수일 수 있어요
  const g = new THREE.Group(), r = rng(seed * 97 + 13), s = size;
  const lean = [(r() - .5) * .25 * s, (r() - .5) * .25 * s];
  add(g, bentCylinder(.17 * s, .1 * s, 1.55 * s, lean, .55, 9, 8, seed), M.bark());
  const top = new THREE.Vector3(lean[0], 1.5 * s, lean[1]);
  const clusters = [[0, .55 * s, 0, .48]];
  const nb = 4;
  for (let i = 0; i < nb; i++) { // 갈래 가지
    const a = i / nb * 6.28 + r() * .8, len = (.62 + r() * .3) * s, tilt = .55 + r() * .35;
    const br = new THREE.Mesh(bentCylinder(.065 * s, .03 * s, len, [0, 0], 0, 6, 4, seed + i), M.bark());
    br.position.copy(top).add(new THREE.Vector3(0, -(.12 + r() * .15) * s, 0));
    br.rotation.set(0, -a, 0); br.rotateZ(-tilt); g.add(br);
    const tip = new THREE.Vector3(0, len, 0).applyEuler(br.rotation).add(br.position);
    clusters.push([tip.x - top.x, tip.y - top.y + .1 * s, tip.z - top.z, .36 + r() * .14]);
    // 잔가지 하나
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(.012 * s, .022 * s, .32 * s, 5), M.bark()); tw.position.copy(tip); tw.rotation.set(r() - .5, 0, r() - .5); tw.translateY(.12 * s); g.add(tw);
  }
  const leafGeo = new THREE.IcosahedronGeometry(1, 1);
  { const p = leafGeo.attributes.position, rr = rng(seed + 7), seen = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!seen.has(k)) seen.set(k, .85 + rr() * .3); const f = seen.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } leafGeo.computeVertexNormals(); }
  const fruitSpots = [];
  for (const [cx, cy, cz, cr] of clusters) { // 잎 송이: 큰 덩어리 하나에 작은 덩어리 4~5개
    const n = 4 + ((r() * 2) | 0);
    for (let k = 0; k <= n; k++) {
      const rr = (k ? cr * (.45 + r() * .25) : cr) * s, a = r() * 6.28, d = k ? cr * s * (.55 + r() * .3) : 0;
      const m = new THREE.Mesh(leafGeo, leafMats[(k + seed) % 3]);
      m.position.set(top.x + cx + Math.cos(a) * d, top.y + cy + (k ? (r() - .35) * cr * s * .9 : 0), top.z + cz + Math.sin(a) * d);
      m.scale.set(rr, rr * .82, rr); m.rotation.set(r() * 3, r() * 3, r() * 3); g.add(m);
      if (k && fruitSpots.length < 16) fruitSpots.push([m.position.x + Math.cos(a) * rr * .7, m.position.y - rr * .55, m.position.z + Math.sin(a) * rr * .7]);
    }
  }
  if (fruit) { // 감: 살짝 납작한 공 + 네 갈래 꼭지 + 꼭지 줄기
    const fGeo = new THREE.SphereGeometry(.07 * s, 12, 9), cGeo = new THREE.ConeGeometry(.045 * s, .02 * s, 4), stGeo = new THREE.CylinderGeometry(.006 * s, .006 * s, .05 * s, 4);
    for (const [x, y, z] of fruitSpots.slice(0, 13)) {
      const f = add(g, fGeo, M.persimmon(), x, y, z); f.scale.set(1, .82, 1);
      add(g, cGeo, M.calyx(), x, y + .055 * s, z, Math.PI, r() * 2);
      add(g, stGeo, M.bark(), x, y + .085 * s, z);
    }
  }
  return shadowAll(g);
}

// ── 장작더미 ──
// 껍질과 나이테가 보이는 통나무를 엇갈려 쌓고, 양옆에 버팀 말뚝, 옆에 도끼 꽂힌 모탕
export function buildWoodpile(axis) {
  const g = new THREE.Group(), r = rng(7);
  const mats = [M.logBark(), M.endGrain(), M.endGrain()];
  const rows = [[-.17, .09], [-.055, .085], [.06, .09], [.17, .08], [-.11, .085], [0, .09], [.11, .08], [-.055, .085], [.055, .08], [0, .075]];
  const levels = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3];
  rows.forEach(([ox, rad], i) => {
    const L = 1.0 + (r() - .5) * .12, lv = levels[i];
    const y = rad + lv * .148;
    const log = add(g, new THREE.CylinderGeometry(rad, rad * (.95 + r() * .08), L, 11), mats, ox, y, (r() - .5) * .07, Math.PI / 2, 0, 0);
    log.rotation.y = r() * 6.28 * 0; log.rotateY(r() * 6.28);
  });
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) { // 버팀 말뚝
    const st = add(g, new THREE.CylinderGeometry(.022, .028, .5, 6), M.woodDark(), sx * .27, .25, sz * .32, 0, 0, sx * -.08);
    st.castShadow = true;
  }
  // 모탕(장작 패는 받침)과 도끼
  const block = add(g, new THREE.CylinderGeometry(.19, .22, .28, 12), mats, .44, .14, .3);
  block.rotation.y = .4;
  const axe = new THREE.Group(); axe.position.set(.46, .3, .28); axe.rotation.set(0, .7, -.5); g.add(axe);
  add(axe, new THREE.CylinderGeometry(.014, .018, .42, 6), M.woodPale(), 0, .2, 0);
  const head = add(axe, new THREE.BoxGeometry(.1, .055, .025), M.iron(), .03, .01, 0);
  head.geometry.translate(.0, 0, 0);
  add(axe, new THREE.BoxGeometry(.02, .07, .006), std({ color: '#c9c7c2', metalness: .7, roughness: .3 }), .085, .01, 0);
  // 흩어진 나무 부스러기
  const chip = new THREE.BoxGeometry(.05, .008, .02);
  for (let i = 0; i < 9; i++) add(g, chip, M.woodPale(), .3 + r() * .35, .004, .05 + r() * .5, 0, r() * 6, 0);
  if (axis !== 'z') g.rotation.y = Math.PI / 2;
  return shadowAll(g);
}

// ── 흙돌담 + 기와 지붕 ──
// 누런 흙 속에 둥근 돌이 박혀 있고, 위에는 골기와 지붕과 용마루를 얹어요. 가운데 0, x축을 따라 놓여요.
export function buildStoneWall(len, height = .7, seed = 3, thick = .32) {
  const g = new THREE.Group(), r = rng(seed), geos = rockGeos();
  const capH = .1, bodyH = height - capH * .55;
  const core = add(g, new THREE.BoxGeometry(len, bodyH, thick * .7), M.mud(), 0, bodyH / 2, 0);
  core.material = M.mud().clone(); core.material.map = mudTex().clone(); core.material.map.needsUpdate = true; core.material.map.repeat.set(len / 1.2, 1);
  const rows = Math.max(2, Math.round(bodyH / .17));
  for (let row = 0; row < rows; row++) {
    let x = -len / 2 + (row % 2 ? .1 : 0);
    const big = row === 0 ? 1.25 : 1;
    while (x < len / 2 - .05) {
      const w = (.2 + r() * .14) * big;
      const m = add(g, geos[(r() * 4) | 0], stoneMats[(r() * 4) | 0]);
      m.scale.set(Math.min(w, len / 2 - x + .02), (.15 + r() * .05) * big, thick * (1.0 + r() * .16));
      m.position.set(x + w / 2, .08 * big + row * bodyH / rows, (r() - .5) * .04);
      m.rotation.set((r() - .5) * .3, (r() - .5) * .4, (r() - .5) * .3);
      x += w + .015;
    }
  }
  // 기와 지붕: 받침 → 양쪽 경사 기와 → 용마루
  const yb = bodyH;
  add(g, new THREE.BoxGeometry(len + .04, .03, thick + .06), M.tileDark(), 0, yb + .015, 0);
  const halfW = thick / 2 + .07, slope = .42, pw = halfW / Math.cos(slope);
  const tileGeo = new THREE.CylinderGeometry(.024, .026, pw + .02, 6, 1, false, 0, Math.PI); tileGeo.rotateY(Math.PI / 2); // 반원 수키와 (등이 위로)
  const nt = Math.max(2, Math.round(len / .1));
  for (const s of [-1, 1]) {
    const p = add(g, new THREE.BoxGeometry(len + .1, .02, pw), M.tileDark(), 0, yb + .03 + Math.sin(slope) * pw / 2, s * Math.cos(slope) * pw / 2);
    p.rotation.x = s * slope;
    for (let i = 0; i < nt; i++) { // 골마다 수키와 한 줄
      const t = add(g, tileGeo, M.tile(), -len / 2 + (i + .5) * len / nt, yb + .045 + Math.sin(slope) * pw / 2, s * Math.cos(slope) * pw / 2);
      t.rotation.x = Math.PI / 2 + s * slope;
    }
    const eave = add(g, new THREE.CylinderGeometry(.02, .02, len + .1, 6), M.tileDark(), 0, yb + .035, s * (halfW + .005)); eave.rotation.z = Math.PI / 2;
  }
  const ridge = add(g, new THREE.CylinderGeometry(.035, .035, len + .12, 8), M.tileDark(), 0, yb + .03 + Math.sin(slope) * pw + .01, 0); ridge.rotation.z = Math.PI / 2;
  // 담 밑 이끼 몇 점
  for (let i = 0; i < Math.round(len * 2); i++) { const m = add(g, geos[i % 4], M.moss(), (r() - .5) * len, .02, (r() < .5 ? -1 : 1) * thick * .5); m.scale.set(.12 + r() * .1, .05, .08); }
  return shadowAll(g);
}

// ── 댓돌 ──
// 다듬은 화강암 한 덩이. 모서리를 죽이고, 밑에 괸 돌과 이끼를 둬요. 크기는 STONE 그대로예요.
export function buildStep(S) {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry(S.hx * 2, S.h, S.hz * 2, 6, 2, 4), p = geo.attributes.position, r = rng(3);
  for (let i = 0; i < p.count; i++) { // 모서리 둥글게 + 윗면 살짝 불룩
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.abs(x) / S.hx, ez = Math.abs(z) / S.hz, ey = (y + S.h / 2) / S.h;
    const edge = Math.max(0, Math.max(ex, ez) - .82) / .18;
    const k = 1 - edge * .06 * ey;
    p.setXYZ(i, x * k * (.98 + r() * .03), y - edge * edge * .03 * ey + (ey > .9 ? (1 - Math.max(ex, ez)) * .012 : 0), z * k * (.97 + r() * .04));
  }
  geo.computeVertexNormals();
  add(g, geo, M.granite(), 0, S.h / 2, 0);
  const geos = rockGeos();
  for (const [x, z, s] of [[-S.hx * .8, S.hz * .9, .12], [S.hx * .85, S.hz * .7, .1], [S.hx * .2, -S.hz, .09]]) { const m = add(g, geos[(x > 0) | 0], stoneMats[1], x, .02, z); m.scale.set(s, s * .4, s * .8); }
  for (const [x, z] of [[-S.hx, -S.hz * .2], [S.hx * .4, -S.hz]]) { const m = add(g, geos[2], M.moss(), x, .015, z); m.scale.set(.16, .04, .1); }
  return shadowAll(g);
}

// ── 대문 기둥과 열린 판자 대문 ──
export function buildGate(F) {
  const g = new THREE.Group(), r = rng(19);
  for (const sx of [-1, 1]) {
    // 다듬은 돌을 네 켜로 쌓은 기둥
    let y = 0;
    for (let k = 0; k < 4; k++) {
      const h = .22 + r() * .04;
      const b = add(g, new THREE.BoxGeometry(.34 - k * .01, h - .012, .34 - k * .01), M.granite(), sx * 1.05 + (r() - .5) * .015, y + h / 2, F + (r() - .5) * .015, 0, (r() - .5) * .06, 0);
      b.material = M.granite(); y += h;
    }
    // 작은 기와 갓
    add(g, new THREE.BoxGeometry(.44, .03, .44), M.tileDark(), sx * 1.05, y + .015, F);
    const cap = add(g, new THREE.ConeGeometry(.33, .14, 4), M.tile(), sx * 1.05, y + .1, F, 0, Math.PI / 4, 0);
    cap.scale.set(1, 1, 1);
    // 판자 대문 한 짝: 바깥쪽으로 활짝 열어 담에 붙여 둬요
    const leaf = new THREE.Group(); leaf.position.set(sx * .9, 0, F + .2); g.add(leaf);
    const lw = .8, lh = .78;
    for (let i = 0; i < 5; i++) { const pl = add(leaf, new THREE.BoxGeometry(lw / 5 - .008, lh, .035), i % 2 ? M.wood() : M.woodDark(), sx * (lw / 10 + i * lw / 5 + .02), lh / 2 + .03, 0); pl.material = M.woodPale(); }
    for (const yy of [.18, .62]) add(leaf, new THREE.BoxGeometry(lw, .07, .03), M.woodDark(), sx * (lw / 2 + .02), yy, .03);
    for (const yy of [.18, .62]) for (let k = 0; k < 4; k++) add(leaf, new THREE.SphereGeometry(.012, 6, 4), M.iron(), sx * (.1 + k * .2), yy, .05);
    const ring = add(leaf, new THREE.TorusGeometry(.04, .007, 5, 14), M.iron(), sx * (lw - .05), .45, .05);
    ring.rotation.y = 0;
  }
  // 문패
  const plate = add(g, new THREE.BoxGeometry(.2, .07, .012), std({ map: textTex(['김 순 자'], { w: 256, h: 96, bg: '#efe4c8', fg: '#2d2a22', font: 50, border: '#7a5b34' }), roughness: .6 }), 1.05, .72, F + .176);
  plate.rotation.y = 0;
  return shadowAll(g);
}

// ── 전봇대와 갓 전등 ──
// 나무 전봇대에 완목·애자, 휘어진 팔 끝에 법랑 갓을 단 백열등. 전선은 마당을 가리지 않게 바깥쪽으로만 늘어져요.
export function buildLampPost(bulbMat, at = [5.9, 4.7], bulbAt = [5.5, 2.45]) {
  const g = new THREE.Group(), [x, z] = at;
  const poleMat = std({ map: logBarkTex(), color: '#5d4a3a', roughness: .85 });
  add(g, new THREE.CylinderGeometry(.06, .085, 3.2, 10), poleMat, x, 1.6, z);
  add(g, new THREE.BoxGeometry(.8, .06, .07), M.woodDark(), x, 2.95, z, 0, 0, 0);
  const ins = std({ color: '#f1efe8', roughness: .3 });
  for (const dx of [-.33, -.11, .11, .33]) { add(g, new THREE.CylinderGeometry(.028, .035, .07, 8), ins, x + dx, 3.02, z); add(g, new THREE.SphereGeometry(.026, 8, 6), ins, x + dx, 3.06, z); }
  // 팔: 기둥에서 전등까지 굽은 쇠 파이프
  const [bx, by] = bulbAt;
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x - .05, by + .25, z), new THREE.Vector3(bx + .05, by + .32, z), new THREE.Vector3(bx, by + .14, z));
  add(g, new THREE.TubeGeometry(curve, 12, .016, 6, false), M.iron());
  add(g, new THREE.BoxGeometry(.06, .12, .05), M.iron(), x - .07, by + .25, z); // 죔쇠
  // 법랑 갓(겉 초록, 안 흰색)
  const shadeOut = std({ color: '#2f6b4f', roughness: .35, metalness: .2, side: THREE.FrontSide });
  const shadeIn = std({ color: '#f5f2ea', roughness: .4, side: THREE.BackSide });
  add(g, new THREE.ConeGeometry(.2, .1, 16, 1, true), shadeOut, bx, by + .1, z);
  add(g, new THREE.ConeGeometry(.198, .098, 16, 1, true), shadeIn, bx, by + .1, z);
  add(g, new THREE.CylinderGeometry(.025, .025, .06, 8), M.iron(), bx, by + .15, z);
  add(g, new THREE.SphereGeometry(.07, 12, 10), bulbMat, bx, by, z);
  // 전선 두 가닥: 바깥(+x)으로 처져요
  const wireMat = std({ color: '#222', roughness: .6 });
  for (const [dx, dz] of [[-.33, 0], [.33, 0]]) {
    const a = new THREE.Vector3(x + dx, 3.06, z), b = new THREE.Vector3(x + 7, 3.0, z + 1.2 + dz), m = a.clone().lerp(b, .5); m.y -= .45;
    add(g, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 16, .008, 4, false), wireMat);
  }
  // 기둥에 붙은 전단지 몇 장
  const posterMat = std({ map: textTex(['쌀 방앗간', '고춧가루 빻아 드림'], { w: 256, h: 192, bg: '#f3ead2', fg: '#7a1f1f', font: 34 }), roughness: .8 });
  const ps = add(g, new THREE.PlaneGeometry(.18, .14), posterMat, x, 1.35, z + .087); ps.rotation.z = .05;
  return shadowAll(g);
}

// ── 대숲 ──
// 마디가 있는 대나무 줄기와, 위쪽 마디마다 늘어진 잎 다발
export function buildBamboo(cx, cz, seed, n = 16) {
  const g = new THREE.Group(), r = rng(seed * 31);
  const culm = std({ color: '#7ba450', roughness: .55 }), culmOld = std({ color: '#a3a45a', roughness: .6 }), node = std({ color: '#5f8a3c', roughness: .6 });
  const lm = [std({ color: '#3f7a3a', roughness: .85, flatShading: true }), std({ color: '#4f8a3f', roughness: .85, flatShading: true }), std({ color: '#5e9847', roughness: .85, flatShading: true })];
  const leafGeo = new THREE.ConeGeometry(.04, .34, 3); leafGeo.rotateX(Math.PI / 2); leafGeo.scale(1, .25, 1); leafGeo.translate(0, 0, .17);
  for (let i = 0; i < n; i++) {
    const h = 3.2 + r() * 1.8, x = cx + (r() - .5) * 2.2, z = cz + (r() - .5) * 1.6, rad = .045 + r() * .02, tilt = (r() - .5) * .1;
    const stem = new THREE.Group(); stem.position.set(x, 0, z); stem.rotation.z = tilt; stem.rotation.x = (r() - .5) * .08; g.add(stem);
    add(stem, new THREE.CylinderGeometry(rad * .7, rad, h, 7), r() < .2 ? culmOld : culm, 0, h / 2, 0);
    const step = .32 + r() * .06;
    for (let y = step; y < h; y += step) {
      const t = add(stem, new THREE.TorusGeometry(rad * (1 - y / h * .3) + .004, .007, 4, 8), node, 0, y, 0, Math.PI / 2);
      if (y > h * .45) { // 잎 다발: 비스듬히 아래로 늘어진 잎 5~7장
        const a0 = r() * 6.28, cnt = 5 + ((r() * 3) | 0);
        for (let k = 0; k < cnt; k++) { const a = a0 + (k - cnt / 2) * .35; const lf = add(stem, leafGeo, lm[(k + i) % 3], Math.cos(a) * .05, y, Math.sin(a) * .05); lf.rotation.set(0, -a + Math.PI / 2, 0); lf.rotateX(.35 + r() * .5); lf.scale.setScalar(.8 + r() * .5); }
      }
    }
  }
  // 바닥 죽순 껍질과 낙엽
  const sheath = std({ color: '#b49a62', roughness: 1, side: THREE.DoubleSide });
  for (let i = 0; i < 18; i++) add(g, new THREE.PlaneGeometry(.14, .05), sheath, cx + (r() - .5) * 2.4, .01, cz + (r() - .5) * 1.8, -Math.PI / 2, 0, r() * 6);
  return shadowAll(g);
}

// ── 밭: 둥근 이랑과 배추 ──
export function buildField(cx, z0, rows = 6) {
  const g = new THREE.Group(), r = rng(Math.round(cx * 10) + 50);
  const soil = std({ color: '#7a5a3a', roughness: 1, flatShading: true });
  const leafOut = std({ color: '#5f9a42', roughness: .85, flatShading: true }), leafIn = std({ color: '#b9d77a', roughness: .8, flatShading: true });
  const ridge = new THREE.CylinderGeometry(.24, .24, 5, 8, 1, false, 0, Math.PI); ridge.rotateZ(Math.PI / 2); ridge.rotateX(-Math.PI / 2);
  const heart = new THREE.SphereGeometry(.12, 8, 6), outer = new THREE.SphereGeometry(.12, 6, 4);
  for (let i = 0; i < rows; i++) {
    const z = z0 + i * .9;
    const m = add(g, ridge, soil, cx, 0, z); m.scale.set(1, .7, 1); m.rotation.y = 0;
    for (let k = 0; k < 9; k++) {
      if (r() < .08) continue;
      const x = cx - 2.2 + k * .55 + (r() - .5) * .06, s = .85 + r() * .3;
      const hh = add(g, heart, leafIn, x, .2, z); hh.scale.set(s, s * 1.2, s);
      for (let j = 0; j < 4; j++) { const a = j * 1.57 + r() * .5; const o = add(g, outer, leafOut, x + Math.cos(a) * .1 * s, .17, z + Math.sin(a) * .1 * s); o.scale.set(.9 * s, .45 * s, .7 * s); o.rotation.set(0, -a, .5); }
    }
  }
  return g;
}

// ── 11판 좌판 진열대 ──
// 널판 상판, 가새 친 다리, 체크 비닐 상보, 끝에 대파 단·풋고추 바구니·값 팻말.
// 감 바구니(11판 고정 소품)가 놓이는 가운데와 −쪽은 비워 둬요.
export function buildCounter(r) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const long = r.hx >= r.hz, L = long ? r.hx : r.hz, W = long ? r.hz : r.hx; // 안쪽은 x가 긴 쪽
  if (!long) inner.rotation.y = -Math.PI / 2; // 안쪽 +x 끝 → 바깥 +z 끝
  const fs = long ? 1 : -1; // 상보가 늘어지는 앞쪽: 마당 가운데 쪽
  const top = r.h;
  for (let i = 0; i < 3; i++) add(inner, new THREE.BoxGeometry(L * 2, .04, W * 2 / 3 - .01), i % 2 ? M.wood() : M.woodPale(), 0, top - .045, -W + W * 2 / 3 * (i + .5));
  add(inner, new THREE.BoxGeometry(L * 2 - .08, .07, W * 2 - .08), M.woodDark(), 0, top - .1, 0); // 앞치마 틀
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(inner, new THREE.BoxGeometry(.06, top - .06, .06), M.woodDark(), sx * (L - .07), (top - .06) / 2, sz * (W - .07));
  for (const sz of [-1, 1]) { const br = add(inner, new THREE.BoxGeometry(Math.hypot(L * 2 - .14, top * .5), .035, .025), M.woodDark(), 0, top * .4, sz * (W - .07)); br.rotation.z = Math.atan2(top * .5, L * 2 - .14); }
  add(inner, new THREE.BoxGeometry(L * 2 - .14, .03, W * 2 - .14), M.wood(), 0, .14, 0); // 밑 선반
  // 비닐 상보: 윗면을 덮고 앞으로 늘어져요
  const cloth = std({ map: clothTex(), roughness: .55, side: THREE.DoubleSide });
  add(inner, new THREE.BoxGeometry(L * 2 + .04, .008, W * 2 + .04), cloth, 0, top - .02, 0);
  const flap = add(inner, new THREE.PlaneGeometry(L * 2 + .04, .2, 8, 1), cloth, 0, top - .12, fs * (W + .02));
  { const p = flap.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * .012); flap.geometry.computeVertexNormals(); }
  // 밑 선반의 빈 소쿠리 두 개와 양은 대야
  const bowlPts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; bowlPts.push(new THREE.Vector2(.13 * (.55 + .45 * Math.sin(t * Math.PI / 2)), t * .08)); }
  const basketMat = std({ map: weaveTex(), side: THREE.DoubleSide });
  add(inner, new THREE.LatheGeometry(bowlPts, 18), basketMat, -L * .45, .155, 0);
  add(inner, new THREE.CylinderGeometry(.16, .12, .07, 18, 1, true), std({ color: '#c9ccd0', metalness: .6, roughness: .35, side: THREE.DoubleSide }), L * .4, .19, 0);
  // + 끝: 대파 단 (흰 밑동 → 초록 잎, 끈으로 묶음)
  const scal = new THREE.Group(); scal.position.set(L - .2, top, -fs * W * .35); scal.rotation.y = .3; inner.add(scal);
  const white = std({ color: '#f1efe3', roughness: .6 }), green = std({ color: '#4f9a3a', roughness: .7 });
  for (let i = 0; i < 7; i++) { const z = (i - 3) * .022; add(scal, new THREE.CylinderGeometry(.011, .011, .16, 6), white, -.08, .012, z, 0, 0, Math.PI / 2); const lf = add(scal, new THREE.CylinderGeometry(.006, .011, .26, 5), green, .12, .015 + (i % 2) * .005, z, 0, 0, Math.PI / 2); lf.rotation.y = (i - 3) * .04; }
  add(scal, new THREE.TorusGeometry(.045, .006, 4, 12), std({ color: '#c0392b' }), -.03, .012, 0, 0, Math.PI / 2);
  // + 끝: 풋고추 소쿠리
  add(inner, new THREE.LatheGeometry(bowlPts, 18), basketMat, L - .16, top - .02, fs * W * .4);
  const chili = new THREE.CapsuleGeometry(.009, .05, 3, 5), chMat = std({ color: '#2f7a2a', roughness: .5 }), chRed = std({ color: '#c0281e', roughness: .45 });
  const rr = rng(8); for (let i = 0; i < 14; i++) { const a = rr() * 6.28, d = rr() * .08; add(inner, chili, i % 5 ? chMat : chRed, L - .16 + Math.cos(a) * d, top + .045 + rr() * .02, fs * W * .4 + Math.sin(a) * d, Math.PI / 2, rr() * 6, 0); }
  // 값 팻말: 골판지에 매직 글씨
  const sign = add(inner, new THREE.BoxGeometry(.24, .15, .006), std({ map: textTex(['풋고추', '한 바구니', '천 원'], { w: 256, h: 160, bg: '#c9a36a', fg: '#1f2a44', font: 40 }), roughness: .95 }), L - .1, top + .09, fs * (W - .02), -.25 * fs, fs > 0 ? 0 : Math.PI, 0);
  add(inner, new THREE.CylinderGeometry(.006, .006, .2, 4), M.woodPale(), L - .1, top + .05, fs * (W - .04));
  sign.castShadow = true;
  return shadowAll(g);
}

// ── 12판 사과 상자 ──
// 틈이 벌어진 각목 상자, 옆면에 찍힌 상표, 신문지 위에 꼭지 달린 사과
export function buildCrate(r) {
  const g = new THREE.Group(), W = r.hx, D = r.hz, H = r.h;
  const slat = M.woodPale(), post = M.wood();
  const label = std({ map: textTex(['경북 사과', '특 상'], { w: 256, h: 128, bg: '#d2ad79', fg: '#a3221a', font: 44 }), roughness: .9 });
  for (let i = 0; i < 3; i++) {
    const y = .06 + i * (H - .08) / 3 + .04, h = (H - .08) / 3 - .035;
    for (const s of [-1, 1]) { add(g, new THREE.BoxGeometry(W * 2, h, .02), i === 1 ? [slat, slat, slat, slat, s > 0 ? label : slat, slat] : slat, 0, y, s * (D - .01)); add(g, new THREE.BoxGeometry(.02, h, D * 2 - .04), slat, s * (W - .01), y, 0); }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(.045, H, .045), post, sx * (W - .03), H / 2, sz * (D - .03));
  add(g, new THREE.BoxGeometry(W * 2 - .04, .015, D * 2 - .04), slat, 0, .03, 0); // 바닥
  // 못 머리
  const nail = new THREE.SphereGeometry(.006, 5, 4);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) add(g, nail, M.iron(), sx * (W - .03), .1 + i * (H - .08) / 3, s * (D + .002));
  // 신문지와 사과
  add(g, new THREE.PlaneGeometry(W * 2 + .06, D * 2 + .04), std({ color: '#ebe6d6', roughness: 1, side: THREE.DoubleSide }), 0, H - .03, 0, -Math.PI / 2 + .04, 0, .05);
  const ap = new THREE.SphereGeometry(.08, 12, 10), st = new THREE.CylinderGeometry(.005, .006, .04, 4), lf = new THREE.SphereGeometry(.03, 6, 4);
  const reds = ['#c81e1e', '#e2412b', '#b4231b'].map(c => std({ color: c, roughness: .45 }));
  const rr = rng(12);
  [[-.2, -.1], [-.03, -.12], [.15, -.1], [-.12, .06], [.06, .05], [.24, .08], [-.26, .1], [.02, -.01]].forEach(([x, z], i) => {
    const y = H + .045 + (i === 7 ? .1 : 0);
    const a = add(g, ap, reds[i % 3], x, y, z); a.scale.set(1, .9, 1);
    add(g, st, M.woodDark(), x, y + .085, z, rr() * .4, 0, rr() * .4);
    if (i % 3 === 0) { const l = add(g, lf, std({ color: '#4f8a3a', roughness: .7, flatShading: true }), x + .025, y + .085, z); l.scale.set(1, .25, .55); l.rotation.y = rr() * 3; }
  });
  return shadowAll(g);
}

// ── 10판 파렛트: 결 있는 널판, 각목 받침, 못 머리 ──
export function buildPalletBody(P) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) add(g, new THREE.BoxGeometry(P.hx * 2, .03, P.hz * 2 / 5 - .03), i % 2 ? M.woodPale() : M.wood(), 0, .075, -P.hz + P.hz * 2 / 5 * (i + .5));
  for (const x of [-P.hx + .06, 0, P.hx - .06]) { add(g, new THREE.BoxGeometry(.1, .06, P.hz * 2), M.woodDark(), x, .03, 0); for (let i = 0; i < 5; i++) add(g, new THREE.SphereGeometry(.007, 5, 4), M.iron(), x, .091, -P.hz + P.hz * 2 / 5 * (i + .5)); }
  return shadowAll(g);
}

// ── 11판 신발 자리: 둥글게 엮은 짚 멍석 ──
export function buildStrawMat(rad) {
  const g = new THREE.Group();
  const m = add(g, new THREE.CylinderGeometry(rad, rad, .018, 32), [std({ color: '#b8995a' }), std({ map: strawMatTex(), roughness: 1 }), std({ color: '#b8995a' })], 0, .009, 0);
  m.receiveShadow = true;
  const rim = add(g, new THREE.TorusGeometry(rad, .014, 5, 36), std({ color: '#a8874a', roughness: 1 }), 0, .016, 0, Math.PI / 2);
  rim.receiveShadow = true;
  return g;
}

// ── 3장 장터 둘레: 마당 밖에만 놓는 장날 풍경 (충돌 없음) ──
// 쌀가마니 더미, 생선 다라이와 플라스틱 소쿠리, 각목 상자 탑, 장날 현수막 기둥
export function buildMarketDressing() {
  const g = new THREE.Group(), r = rng(31);
  // 쌀가마니 더미 (방앗간 옆)
  const sackTex = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#d8c494'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,95,50,.45)'; c.lineWidth = 1.5; for (let x = 0; x < w; x += 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.strokeStyle = 'rgba(245,230,180,.5)'; for (let y = 0; y < h; y += 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, 4, 2);
  const sackMat = std({ map: sackTex, roughness: 1 }), sackTie = std({ color: '#8a6a3a' });
  const sackGeo = new THREE.CapsuleGeometry(.15, .4, 3, 8); sackGeo.rotateZ(Math.PI / 2); sackGeo.scale(1, .6, 1.2);
  const sackLabel = std({ map: textTex(['햅쌀', '20kg'], { w: 128, h: 96, bg: '#d8c494', fg: '#2f62c9', font: 34 }), transparent: false, roughness: 1 });
  [[0, 0, 0], [.42, 0, .04], [.21, 0, -.38], [.2, 1, -.15], [.6, 0, -.4]].forEach(([x, lv, z], i) => {
    const s = add(g, sackGeo, sackMat, -5.4 + x, .12 + lv * .2, -.6 + z, 0, (r() - .5) * .3, 0);
    for (const e of [-1, 1]) add(g, new THREE.TorusGeometry(.075, .012, 4, 10), sackTie, -5.4 + x + e * .27, .12 + lv * .2, -.6 + z, 0, Math.PI / 2, 0);
    if (i % 2 === 0) add(g, new THREE.PlaneGeometry(.2, .12), sackLabel, -5.4 + x, .12 + lv * .2, -.6 + z + .108);
  });
  // 빨간 고무 다라이에 고등어
  const darai = std({ color: '#c63a2f', roughness: .6, side: THREE.DoubleSide });
  const dx = 5.4, dz = 2.0;
  add(g, new THREE.CylinderGeometry(.42, .34, .22, 24, 1, true), darai, dx, .11, dz);
  add(g, new THREE.CircleGeometry(.34, 24), darai, dx, .005, dz, -Math.PI / 2);
  add(g, new THREE.TorusGeometry(.42, .02, 6, 28), darai, dx, .22, dz, Math.PI / 2);
  add(g, new THREE.CircleGeometry(.4, 24), std({ color: '#7fa7b5', roughness: .15, metalness: .1 }), dx, .16, dz, -Math.PI / 2); // 물
  const fish = new THREE.CapsuleGeometry(.03, .2, 3, 6); fish.rotateZ(Math.PI / 2); fish.scale(1, .55, 1);
  const fishMat = std({ color: '#5b7487', roughness: .3, metalness: .4 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r() * .4; add(g, fish, fishMat, dx + Math.cos(a) * .18, .175, dz + Math.sin(a) * .18, 0, -a, 0); }
  // 색 플라스틱 소쿠리 탑
  const colors = ['#2f9e57', '#f0b429', '#2f62c9'];
  for (let i = 0; i < 4; i++) add(g, new THREE.CylinderGeometry(.24, .18, .1, 16, 1, true), std({ color: colors[i % 3], roughness: .5, side: THREE.DoubleSide }), 5.95, .05 + i * .06, 2.65, 0, 0, 0);
  // 각목 상자 탑 (앞쪽 양옆)
  for (const [x, z, n] of [[-5.3, 3.4, 3], [5.5, 3.6, 2]]) for (let i = 0; i < n; i++) {
    const c = buildCrate({ hx: .3, hz: .22, h: .3 }); c.position.set(x + (r() - .5) * .05, i * .3, z); c.rotation.y = (r() - .5) * .3; if (i < n - 1) c.children.filter(o => o.geometry?.type === 'SphereGeometry' || o.geometry?.type === 'PlaneGeometry').forEach(o => { o.visible = false; }); g.add(c);
  }
  // 장날 현수막: 양쪽 대나무 장대 사이 천 (뒤쪽 하늘에 걸려요)
  const poleMat = std({ color: '#b49a62', roughness: .7 });
  for (const x of [-6.6, -3.4]) add(g, new THREE.CylinderGeometry(.035, .045, 2.6, 7), poleMat, x, 1.3, -5.6);
  const banner = add(g, new THREE.PlaneGeometry(3.1, .42, 12, 1), std({ map: textTex(['오일장  2 · 7 일'], { w: 512, h: 72, bg: '#f6f0e1', fg: '#b4231b', font: 44 }), side: THREE.DoubleSide, roughness: .9 }), -5, 2.25, -5.6);
  { const p = banner.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - Math.cos(p.getX(i) / 1.55 * Math.PI / 2) * .08); banner.geometry.computeVertexNormals(); }
  return shadowAll(g);
}
