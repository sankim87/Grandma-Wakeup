// 마당의 살아 있는 풍경이에요. 잠자리·나비·반딧불이·낙엽·새 떼·구름 그림자를 화면에만 그려요.
// 물리 판정에는 전혀 끼어들지 않아요. 화질 단계에 따라 개수가 줄어들고, 낮음에서는 구름 그림자를 꺼요.
import * as THREE from 'three';

const COUNTS = { // [잠자리, 나비, 낙엽, 반딧불이]
  // 25차: 잠자리·나비를 K-3D-Asset 고추잠자리·나비 에셋으로 바꾸면서 수를 줄였어요(전: 5·3 / 3·2 / 1·0)
  high: [2, 2, 12, 18],
  mid: [1, 1, 6, 10],
  low: [1, 0, 0, 5],
};
const BF_KINDS = ['swallowtail', 'white', 'yellow']; // 호랑나비·배추흰나비·노랑나비
const DF_SCALE = 8.5, BF_SCALE = 6.2; // 실제 크기(4~8 cm) 에셋을 내려다보는 화면에서 보이게 키워요
const TREES = [[-7.2, 2.4, 1.5], [7.4, .6, 1.35], [-7.8, -2.6, 1.2], [7.8, 5.6, 1.1], [-4.2, 6.8, 1.25]];

function mkRng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function createAmbient(scene, yard) {
  const root = new THREE.Group(); root.name = 'ambient'; scene.add(root);
  const r = mkRng(4242);
  const state = { level: 'high', time: 'noon', wind: 0, t: 0 };
  let critters = null; // { createDragonfly, createButterfly } — 불러오기 전에는 단순한 임시 모양을 써요

  // ── 잠자리: 가는 몸통과 투명한 날개 네 장, 멈칫멈칫 날다가 공중에 머물러요 ──
  const dfBody = new THREE.MeshStandardMaterial({ color: '#d2452f', roughness: .5 });
  const dfWing = new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false });
  const wingGeo = new THREE.PlaneGeometry(.16, .035); wingGeo.translate(.08, 0, 0);
  // 에셋 날개 경첩: [경첩, 쪽(왼 +1·오른 −1), 처음 Z 각도, 뒷날개?]
  const hingesOf = a => ['wingFL', 'wingFR', 'wingHL', 'wingHR'].map(k => [a.parts[k], k.endsWith('L') ? 1 : -1, a.parts[k].rotation.z, k[4] === 'H']);
  function makeDragonfly() {
    if (critters) {
      const a = critters.createDragonfly({ perch: false, idle: false }), g = new THREE.Group();
      a.root.scale.setScalar(DF_SCALE); g.add(a.root);
      g.userData = { asset: a, hinges: hingesOf(a), p: new THREE.Vector3(), goal: new THREE.Vector3(), hover: 0, phase: r() * 6 };
      return g;
    }
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.012, .008, .2, 5), dfBody); body.rotation.x = Math.PI / 2; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.022, 6, 5), dfBody); head.position.z = .1; g.add(head);
    const wings = [];
    for (const [sx, z] of [[1, .04], [-1, .04], [1, .0], [-1, .0]]) {
      const w = new THREE.Mesh(wingGeo, dfWing); w.position.z = z; w.rotation.x = -Math.PI / 2; w.scale.x = sx; g.add(w); wings.push(w);
    }
    g.scale.setScalar(1.9); // 내려다보는 화면에서도 보이게 크게 그려요
    g.userData = { wings, p: new THREE.Vector3(), goal: new THREE.Vector3(), hover: 0, phase: r() * 6 };
    return g;
  }
  // ── 나비: 색 날개 두 장이 크게 접혔다 펴져요 ──
  const bfColors = ['#ffd23f', '#ffffff', '#ff9ec7', '#9fd8ff'];
  function makeButterfly(i) {
    if (critters) {
      const a = critters.createButterfly({ perch: false, idle: false, variant: BF_KINDS[i % BF_KINDS.length] }), g = new THREE.Group();
      a.root.scale.setScalar(BF_SCALE); g.add(a.root);
      g.userData = { asset: a, hinges: hingesOf(a), p: new THREE.Vector3(), goal: new THREE.Vector3(), phase: r() * 6 };
      return g;
    }
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: bfColors[i % bfColors.length], roughness: .7, side: THREE.DoubleSide });
    const geo = new THREE.CircleGeometry(.06, 6); geo.translate(.055, 0, 0);
    const l = new THREE.Mesh(geo, m), rr = new THREE.Mesh(geo, m); rr.scale.x = -1;
    g.add(l, rr); g.scale.setScalar(1.8);
    g.userData = { wings: [l, rr], p: new THREE.Vector3(), goal: new THREE.Vector3(), phase: r() * 6 };
    return g;
  }
  // ── 낙엽: 감나무 잎이 빙글빙글 떨어져요 ──
  const leafGeo = new THREE.PlaneGeometry(.15, .09);
  const leafMats = ['#e07b2a', '#c9a227', '#8aa83a'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9, side: THREE.DoubleSide }));
  function makeLeaf(i) {
    const m = new THREE.Mesh(leafGeo, leafMats[i % 3]);
    m.userData = { phase: r() * 6, spin: 2 + r() * 3, delay: r() * 6 };
    return m;
  }
  // ── 반딧불이: 해 질 녘에만 깜빡여요 ──
  const ffGeo = new THREE.SphereGeometry(.04, 6, 5);
  const ffMat = new THREE.MeshBasicMaterial({ color: '#f6ff8a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  // ── 새 떼: 가끔 하늘을 가로질러요 ──
  const birdMat = new THREE.MeshBasicMaterial({ color: '#3b3a44', side: THREE.DoubleSide });
  const birdGeo = new THREE.BufferGeometry(); birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -.22, .06, -.05, 0, 0, -.06, 0, 0, 0, .22, .06, -.05, 0, 0, -.06], 3));
  const flock = new THREE.Group(); flock.visible = false; root.add(flock);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(birdGeo, birdMat); b.position.set((i % 2 ? 1 : -1) * Math.ceil(i / 2) * .45, (r() - .5) * .2, -Math.ceil(i / 2) * .4); flock.add(b); }
  let flockT = 6 + r() * 8;
  // ── 구름 그림자: 흐릿한 얼룩이 마당 위를 천천히 지나가요 ──
  const cloudTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    for (let i = 0; i < 9; i++) {
      const x = 40 + r() * 176, y = 40 + r() * 176, rad = 30 + r() * 60, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    }
    const t = new THREE.CanvasTexture(c); return t;
  })();
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: .22, depthWrite: false, color: '#20304a' }));
  clouds.rotation.x = -Math.PI / 2; clouds.position.y = .02; clouds.renderOrder = 1; root.add(clouds);
  let cloudX = -14;

  const dfs = [], bfs = [], leaves = [], ffs = [];
  const pickGoal = (v, lowY, highY) => v.set(yard.minX + r() * (yard.maxX - yard.minX), lowY + r() * (highY - lowY), yard.minZ + r() * (yard.maxZ - yard.minZ));
  function rebuild() {
    for (const list of [dfs, bfs, leaves, ffs]) { for (const o of list) { root.remove(o); o.userData.asset?.dispose(); } list.length = 0; }
    const [nd, nb, nl, nf] = COUNTS[state.level];
    for (let i = 0; i < nd; i++) { const d = makeDragonfly(); pickGoal(d.userData.p, 1, 2.2); pickGoal(d.userData.goal, 1, 2.2); d.position.copy(d.userData.p); root.add(d); dfs.push(d); }
    for (let i = 0; i < nb; i++) { const b = makeButterfly(i); pickGoal(b.userData.p, .4, 1.2); pickGoal(b.userData.goal, .4, 1.2); b.position.copy(b.userData.p); root.add(b); bfs.push(b); }
    for (let i = 0; i < nl; i++) { const l = makeLeaf(i); resetLeaf(l, true); root.add(l); leaves.push(l); }
    for (let i = 0; i < nf; i++) { const f = new THREE.Mesh(ffGeo, ffMat); pickGoal(f.position, .3, 1.6); f.userData = { phase: r() * 6, base: f.position.clone() }; root.add(f); ffs.push(f); }
    applyVisibility();
  }
  function resetLeaf(l, scatter) {
    const [tx, tz, s] = TREES[Math.floor(r() * TREES.length)];
    l.userData.from = new THREE.Vector3(tx + (r() - .5) * 1.4 * s, 2.2 * s + r() * .6, tz + (r() - .5) * 1.4 * s);
    l.userData.age = scatter ? r() * 6 : -r() * 3;
    l.position.copy(l.userData.from);
  }
  function applyVisibility() {
    const dusk = state.time === 'dusk', rainy = state.time === 'cloudy';
    for (const d of dfs) d.visible = !dusk;
    for (const b of bfs) b.visible = !dusk && !rainy;
    for (const f of ffs) f.visible = dusk;
    clouds.visible = state.level !== 'low' && !dusk;
    clouds.material.opacity = rainy ? .38 : .22;
  }

  const tmp = new THREE.Vector3();
  function steer(o, speed, lowY, highY, dt) {
    const u = o.userData;
    tmp.subVectors(u.goal, u.p);
    const d = tmp.length();
    if (d < .15) { pickGoal(u.goal, lowY, highY); return 0; }
    u.p.addScaledVector(tmp.normalize(), Math.min(d, speed * dt));
    return Math.atan2(tmp.x, tmp.z);
  }

  return {
    root,
    setQuality(level) { if (COUNTS[level] && level !== state.level) { state.level = level; rebuild(); } },
    setTime(time) { state.time = time; applyVisibility(); },
    setWind(w) { state.wind = w; },
    update(dt) {
      if (!dt) return;
      state.t += dt; const t = state.t;
      for (const d of dfs) {
        if (!d.visible) continue;
        const u = d.userData;
        if (u.hover > 0) u.hover -= dt;
        else { const yaw = steer(d, 1.6, 1, 2.2, dt); if (yaw) d.rotation.y += (yaw - d.rotation.y) * Math.min(1, dt * 6); if (r() < dt * .5) u.hover = .6 + r() * 1.2; }
        d.position.set(u.p.x, u.p.y + Math.sin(t * 3 + u.phase) * .04, u.p.z);
        if (u.hinges) { // 에셋: 앞뒤 날개가 엇박자로 위아래 쳐요. 머물 때는 조금 덜 쳐요
          const amp = u.hover > 0 ? .35 : .55;
          for (const [h, sd, z0, hind] of u.hinges) h.rotation.z = z0 + sd * (.12 + amp * Math.sin(t * 52 + u.phase + (hind ? 1.6 : 0)));
          d.rotation.x = u.hover > 0 ? 0 : -.12; // 날 때는 머리를 살짝 숙여요
        } else {
          const f = Math.sin(t * 60 + u.phase) * .5;
          u.wings.forEach((w, i) => { w.rotation.y = (i % 2 ? -1 : 1) * f; });
        }
      }
      for (const b of bfs) {
        if (!b.visible) continue;
        const u = b.userData, yaw = steer(b, .6, .4, 1.2, dt);
        if (yaw) b.rotation.y = yaw;
        b.position.set(u.p.x, u.p.y + Math.sin(t * 5 + u.phase) * .12, u.p.z);
        const f = .3 + Math.abs(Math.sin(t * 9 + u.phase)) * 1.1;
        if (u.hinges) for (const [h, sd, , hind] of u.hinges) h.rotation.z = sd * (f * 1.05 - (hind ? .08 : 0) - .15);
        else { u.wings[0].rotation.y = f; u.wings[1].rotation.y = -f; }
      }
      for (const l of leaves) {
        const u = l.userData; u.age += dt;
        if (u.age < 0) { l.visible = false; continue; }
        l.visible = true;
        const fall = u.age * (.45 + state.wind * .2);
        l.position.set(u.from.x + Math.sin(u.age * 1.7 + u.phase) * .35 + u.age * (.15 + state.wind * .8), u.from.y - fall, u.from.z + Math.cos(u.age * 1.3 + u.phase) * .25);
        l.rotation.set(u.age * u.spin, u.age * u.spin * .7, Math.sin(u.age * 2 + u.phase));
        if (l.position.y < .03) { l.position.y = .03; l.rotation.set(-Math.PI / 2, 0, u.phase); if (u.age > 9) resetLeaf(l, false); }
      }
      for (const f of ffs) {
        if (!f.visible) continue;
        const u = f.userData;
        f.position.set(u.base.x + Math.sin(t * .7 + u.phase) * .4, u.base.y + Math.sin(t * 1.1 + u.phase * 2) * .2, u.base.z + Math.cos(t * .6 + u.phase) * .4);
        const k = Math.max(0, Math.sin(t * 2.2 + u.phase * 3)); f.scale.setScalar(.4 + k);
      }
      flockT -= dt;
      if (flockT <= 0 && !flock.visible && state.time !== 'cloudy') { flock.visible = true; flock.position.set(-16, 6 + r() * 2, -6 - r() * 4); flock.userData.v = 3 + r(); }
      if (flock.visible) {
        flock.position.x += flock.userData.v * dt; flock.position.y += Math.sin(t * 1.5) * .004;
        flock.children.forEach((b, i) => { b.scale.y = Math.sin(t * 10 + i) > 0 ? 1 : -.4; });
        if (flock.position.x > 16) { flock.visible = false; flockT = 14 + r() * 16; }
      }
      if (clouds.visible) { cloudX += dt * (.35 + state.wind * .6); if (cloudX > 14) cloudX = -14; clouds.position.x = cloudX; clouds.position.z = .8 + Math.sin(cloudX * .2) * 1.2; }
    },
    init(level) { state.level = level; rebuild(); },
    // K-3D-Asset 고추잠자리·나비 모듈을 받으면 그 모양으로 다시 만들어요
    useCritters(mods) { critters = mods; rebuild(); },
  };
}
