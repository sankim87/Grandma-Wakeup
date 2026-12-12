// 게임 규칙과 물리 시뮬레이션이에요. 화면 그리기와 완전히 분리되어 있어서,
// 같은 배치를 넣으면 언제나 같은 결과가 나와요 (Rapier 결정론 빌드 + 고정 시간 간격 1/60초).
import RAPIER from '../vendor/rapier/rapier.mjs';
import { PROPS, DIRS, TUNE, MATERIALS, PROP_MATERIAL, BUILDINGS, PRICES } from './defs.js';
import { YARD, PYEONGSANG, HALMAE_HEAD, STONE, EAVE } from './stages.js';
import { millStart } from './timeline.js';

export const DT = 1 / 60;
let ready = null;
export function initPhysics() { return ready ??= RAPIER.init(); }

// 소품 기준 좌표(lx, lz)를 방향 rot만큼 돌려 마당 좌표로 바꿔요. three.js의 rotation.y와 같은 방향이에요.
export function toWorld(p, lx, lz) {
  const [s, c] = DIRS[p.rot];
  return [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
}
export function quatOf(rot) { // y축 회전 사원수
  const half = rot * Math.PI / 8;
  return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
}

// 장애물의 바닥 사각형 반폭(hx, hz)과 높이
export function obstacleRect(o) {
  if (o.kind === 'tree') return { hx: .22, hz: .22, r: .2, h: 2.2 };
  if (o.kind === 'crate') return { hx: .35, hz: .3, h: .45 }; // 12판 사과 상자
  if (o.kind === 'counter') return o.axis === 'z' ? { hx: .3, hz: .7, h: .75 } : { hx: .7, hz: .3, h: .75 }; // 11판 좌판 진열대
  if (o.kind === 'wood') return o.axis === 'z' ? { hx: .25, hz: .55, h: .55 } : { hx: .55, hz: .25, h: .55 };
  const L = (o.len || 2) / 2; // wall
  return o.axis === 'z' ? { hx: .16, hz: L, h: .7 } : { hx: L, hz: .16, h: .7 };
}
// 선분과 축 정렬 사각형의 교차 (Liang–Barsky)
function segRect(x1, z1, x2, z2, minX, maxX, minZ, maxZ) {
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dz = z2 - z1;
  for (const [p, q] of [[-dx, x1 - minX], [dx, maxX - x1], [-dz, z1 - minZ], [dz, maxZ - z1]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return t0 < t1 && t1 > .02 && t0 < .98;
}

export const FREE = { darai: true, dosirak: true, bowl: true, cooker: false }; // 밥솥은 김을 뿜어도 서 있어야 해서 회전을 잠가요
const WIND_AREA = { pants: TUNE.pantsArea, darai: 1, gomusin: .1, gam: .12 };
// 판 바람(stage.wind)을 받는 넓이. 선풍기와 달리 가벼운 물건이 날아가는 길도 휘게 해요.
export const GUST_AREA = { pants: TUNE.pantsArea, darai: 1, gomusin: .12, gam: .12, dosirak: .1, bowl: .1, kimchi: .08, ring: .02 };
// 판 바람의 지금 세기(m/s)와 방향. 돌풍은 결정론을 위해 삼각파로 오르내려요.
export function windAt(stage, t) {
  const W = stage.wind;
  if (!W || !W.speed) return null;
  const ph = (t % TUNE.gustPeriod) / TUNE.gustPeriod, tri = ph < .5 ? ph * 4 - 1 : 3 - ph * 4; // -1 ~ 1
  const [dx, dz] = DIRS[W.dir | 0];
  return { dx, dz, speed: W.speed * (1 + (W.gust === false ? 0 : TUNE.gustAmp * tri)) };
}
const len2 = (x, z) => Math.sqrt(x * x + z * z);

export function createSim(stage, placements) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = DT;
  const queue = new RAPIER.EventQueue(true);
  const byCollider = new Map();
  const ents = [];
  const events = [];
  const S = {
    t: 0, maskedSum: 0, openNoise: 0, gauge: 0, maxGauge: 0, lastNoise: -99, awake: false, broken: false, popped: false,
    rattles: 0, wrong: 0, ring: null, jugs: [], caught: null, melody: { idx: 0, last: -99, best: 0 }, lullUntil: -1, wacky: new Set(), hums: [], harmony: null, mosq: null, chain: [], result: null, events, ents, world, stage, whistled: false, doused: false, buildings: [],
  };
  const emit = e => events.push({ t: S.t, ...e });
  if (stage.startGauge) { S.gauge = S.maxGauge = stage.startGauge; S.lastNoise = 0; }
  // 9판 악보: 깡 → 따르릉 → 쨍 → 노래. 틀린 음이 끼거나 너무 오래 쉬면 처음부터예요.
  const MELODY = stage.melody || null;
  function note(kind) {
    if (!MELODY || S.result || (!MELODY.includes(kind) && kind !== 'static')) return; // 지지직은 틀린 음이에요
    const m = S.melody;
    if (m.idx > 0 && S.t - m.last > TUNE.melodyGap) m.idx = 0;
    if (MELODY[m.idx] === kind) { m.idx++; m.last = S.t; }
    else if (m.idx > 0 && MELODY[m.idx - 1] === kind) { m.last = S.t; return; } // 같은 음이 겹치면 봐줘요
    else { m.idx = MELODY[0] === kind ? 1 : 0; m.last = S.t; emit({ kind: 'note-reset', note: kind }); }
    m.best = Math.max(m.best, m.idx);
    emit({ kind: 'note', note: kind, idx: m.idx });
    if (m.idx === MELODY.length) { S.melodyDone = S.t; emit({ kind: 'melody' }); }
  }
  const EV = RAPIER.ActiveEvents.COLLISION_EVENTS;

  // 재질을 주면 마찰·반발을 재질 표에서 가져와요. 마찰은 두 면 중 더 미끄러운 쪽을 따라요(Min).
  const matOf = new Map();
  function collider(desc, body, ent, mat) {
    const m = MATERIALS[mat || (ent.type && PROP_MATERIAL[ent.type]) || 'wood'];
    desc.setFriction(m.friction).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(m.bounce);
    const c = world.createCollider(desc.setActiveEvents(EV), body);
    byCollider.set(c.handle, ent);
    matOf.set(c.handle, m.sound);
    return c;
  }
  function fixed(ent, x, y, z, rot = 0) {
    return world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(quatOf(rot)));
  }
  // free = true면 넘어지고 구를 수 있어요(각 감쇠로 너무 팽이처럼 돌지 않게 해요).
  function dynamic(ent, x, y, z, rot, damping = .3, free = false) {
    const d = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(quatOf(rot)).setLinearDamping(damping).setCanSleep(false);
    if (free) d.setAngularDamping(1.2); else d.lockRotations();
    return world.createRigidBody(d);
  }

  // 마당 바닥, 담, 집 벽, 평상, 할매, 댓돌
  const ground = { kind: 'ground' };
  const gb = fixed(ground, 0, 0, 0);
  collider(RAPIER.ColliderDesc.cuboid(8, .1, 8).setTranslation(0, -.1, 0), gb, ground, 'dirt');
  const wall = { kind: 'wall' };
  const wb = fixed(wall, 0, 0, 0);
  collider(RAPIER.ColliderDesc.cuboid(6, 2, .2).setTranslation(0, 2, EAVE.minZ - .2), wb, wall, 'stone');
  collider(RAPIER.ColliderDesc.cuboid(.2, 2, 4).setTranslation(YARD.minX - .5, 2, .8), wb, wall, 'stone');
  collider(RAPIER.ColliderDesc.cuboid(.2, 2, 4).setTranslation(YARD.maxX + .5, 2, .8), wb, wall, 'stone');
  collider(RAPIER.ColliderDesc.cuboid(6, 2, .2).setTranslation(0, 2, YARD.maxZ + .6), wb, wall, 'stone');
  const bench = { kind: 'bench' };
  collider(RAPIER.ColliderDesc.cuboid(PYEONGSANG.hx, PYEONGSANG.h / 2, PYEONGSANG.hz).setTranslation(PYEONGSANG.x, PYEONGSANG.h / 2, PYEONGSANG.z), fixed(bench, 0, 0, 0), bench, 'wood');
  const halmae = { kind: 'halmae', type: 'halmae', covered: 0, cooldown: 0 };
  collider(RAPIER.ColliderDesc.cuboid(.75, .14, .3).setTranslation(HALMAE_HEAD.x + .65, PYEONGSANG.h + .14, HALMAE_HEAD.z), fixed(halmae, 0, 0, 0), halmae, 'cloth');
  const stone = { kind: 'stone' };
  if (stage.scene !== 'market') collider(RAPIER.ColliderDesc.cuboid(STONE.hx, STONE.h / 2, STONE.hz).setTranslation(STONE.x, STONE.h / 2, STONE.z), fixed(stone, 0, 0, 0), stone, 'stone');
  if (stage.basket) {
    const basket = { kind: 'basket' };
    collider(RAPIER.ColliderDesc.cylinder(.03, stage.basket.r).setTranslation(stage.basket.x, .03, stage.basket.z), fixed(basket, 0, 0, 0), basket, 'wood');
  }

  // 고정 장애물 (감나무, 장작더미, 돌담)
  const obstacles = (stage.obstacles || []).map(o => ({ ...o, ...obstacleRect(o) }));
  for (const o of obstacles) {
    const ent = { kind: 'obstacle', type: o.kind };
    const b = fixed(ent, o.x, 0, o.z);
    if (o.kind === 'tree') collider(RAPIER.ColliderDesc.cylinder(o.h / 2, o.r).setTranslation(0, o.h / 2, 0), b, ent, 'wood');
    else collider(RAPIER.ColliderDesc.cuboid(o.hx, o.h / 2, o.hz).setTranslation(0, o.h / 2, 0), b, ent, o.kind === 'wall' ? 'stone' : 'wood');
  }
  // 고정 건물 장치 (작두펌프). 기준점은 펌프 몸통이에요.
  for (const [i, bd] of (stage.buildings || []).entries()) {
    const def = BUILDINGS[bd.kind];
    const ent = { kind: 'building', type: bd.kind, id: 'b' + i, p: bd, def, cooldown: 0 };
    const b = fixed(ent, bd.x, 0, bd.z, bd.rot);
    collider(RAPIER.ColliderDesc.cylinder(.58, .2).setTranslation(0, .58, 0), b, ent, 'metal');
    if (bd.kind === 'pump') {
      const [hx, hy, hz] = def.handle;
      collider(RAPIER.ColliderDesc.cuboid(.16, .09, .2).setTranslation(hx, hy, hz), b, { ...ent, handle: true, parent: ent }, 'metal');
      const [sx, sz] = toWorld(bd, def.spout[0], def.spout[2]);
      const [dx, dz] = DIRS[bd.rot];
      ent.spout = { x: sx, y: def.spout[1], z: sz };
      ent.water = { x: sx + dx * TUNE.waterReach, z: sz + dz * TUNE.waterReach };
      const [hwx, hwz] = toWorld(bd, hx, hz); ent.handleAt = { x: hwx, y: hy, z: hwz };
    }
    S.buildings.push(ent);
  }

  // xz 선분이 장애물 사각형을 지나는지 (바람·소리 가림)
  function blocked(x1, z1, x2, z2, y, kinds) {
    for (const o of obstacles) {
      if (kinds && !kinds.includes(o.kind)) continue;
      if (y != null && y > o.h + .05) continue;
      if (segRect(x1, z1, x2, z2, o.x - o.hx, o.x + o.hx, o.z - o.hz, o.z + o.hz)) return true;
    }
    return false;
  }

  // 소품
  S.cost = placements.filter(p => !p.fixed && !p.rig).reduce((n, p) => n + (PRICES[p.type] || 0), 0); // 12판 엽전
  placements.forEach((p, i) => {
    const def = PROPS[p.type];
    const e = { id: i, kind: 'prop', type: p.type, p, def, covered: 0, cooldown: 0, active: false, tag: p.tag, fixedProp: !!p.fixed, rig: !!p.rig,
      throwPower: def.throwable ? (p.throwPower | 0) : 0, throwAt: +p.throwAt || 0 };
    const q = quatOf(p.rot);
    switch (p.type) {
      case 'fan': {
        e.body = dynamic(e, p.x, 0, p.z, p.rot, .5);
        collider(RAPIER.ColliderDesc.cuboid(.24, .5, .24).setTranslation(0, .5, 0).setMass(5), e.body, e);
        e.mode = p.opt === 'bump' ? 'bump' : p.opt === 'swing' ? 'swing' : 'on';
        e.dir = DIRS[p.rot]; e.swing = 0;
        e.power = TUNE.fanPower[p.power | 0] ? p.power | 0 : 2; e.wind = TUNE.fanPower[e.power];
        break;
      }
      case 'mompe': {
        const b = fixed(e, p.x, 0, p.z, p.rot);
        for (const lx of [-.79, .79]) collider(RAPIER.ColliderDesc.cylinder(.8, .05).setTranslation(lx, .8, 0), b, e);
        const pants = { id: i, kind: 'pants', type: 'pants', parent: e, pinned: true, exposure: 0, stuck: null };
        pants.body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, .75, p.z).setRotation(q)
          .setLinearDamping(1.1).setAngularDamping(2.5).setCanSleep(false));
        collider(RAPIER.ColliderDesc.cuboid(.36, .5, .07).setMass(.3), pants.body, pants, 'cloth');
        e.pants = pants;
        break;
      }
      case 'speaker': {
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cylinder(1.1, .13).setTranslation(0, 1.1, 0), b, e);
        collider(RAPIER.ColliderDesc.cuboid(.68, .25, .3).setTranslation(0, 1.95, .05), b, e);
        e.pulses = [];
        break;
      }
      case 'gomusin': {
        e.body = dynamic(e, p.x, .1 + (p.y || 0), p.z, p.rot, .1);
        collider(RAPIER.ColliderDesc.cuboid(.14, .05, .195).setTranslation(0, -.05, 0).setMass(.3), e.body, e);
        e.hops = 0;
        break;
      }
      case 'popper': {
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.85, .46, .37).setTranslation(.05, .46, .1), b, e);
        const [px, pz] = toWorld(p, -.3, .82);
        e.pedal = { x: px, z: pz, r: .32 };
        break;
      }
      case 'darai': {
        e.body = dynamic(e, p.x, .17, p.z, p.rot, .35, FREE.darai);
        collider(RAPIER.ColliderDesc.cylinder(.15, .4).setTranslation(0, -.01, 0).setMass(1.5), e.body, e);
        break;
      }
      case 'jangdok': {
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.79, .42, .59).setTranslation(.04, .42, .01), b, e);
        e.empty = p.opt === 'empty';
        break;
      }
      case 'dog': { // 누렁이와 개집: 개집은 뒤, 누렁이는 앞(소품 +z)에 앉아 있어요
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.45, .45, .36).setTranslation(-.26, .45, -.07), b, e);
        collider(RAPIER.ColliderDesc.cuboid(.14, .3, .2).setTranslation(.33, .3, .26), b, e);
        const [fx, fz] = toWorld(p, .33, TUNE.dogFront); e.front = { x: fx, z: fz };
        const [mx, mz] = toWorld(p, .33, .5); e.mouth = { x: mx, z: mz };
        e.fetches = 0;
        break;
      }
      case 'dosirak': {
        e.body = dynamic(e, p.x, .09 + (p.y || 0), p.z, p.rot, .1, FREE.dosirak);
        collider(RAPIER.ColliderDesc.cuboid(.132, .062, .093).setTranslation(0, -.028, 0).setMass(.5), e.body, e);
        break;
      }
      case 'bowl': {
        e.body = dynamic(e, p.x, .1 + (p.y || 0), p.z, p.rot, .1, FREE.bowl);
        collider(RAPIER.ColliderDesc.cuboid(.163, .073, .163).setTranslation(0, -.027, 0).setMass(.6), e.body, e);
        break;
      }
      case 'hojokban': { // 상판 0.64 m, 높이 0.34 m. 판에 놓으면 움직이지 않아요.
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.31, .025, .31).setTranslation(0, .31, 0), b, e);
        collider(RAPIER.ColliderDesc.cuboid(.24, .15, .24).setTranslation(0, .15, 0), b, e);
        break;
      }
      case 'najeon': { // 자개함: 너비 0.55 m. 물건이 부딪히면 뚜껑이 열려요
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.28, .16, .2).setTranslation(0, .16, 0), b, e);
        break;
      }
      case 'ricebox': { // 쌀통: 몸통과 앞쪽 레버. 레버에 부딪히면 쌀이 쏟아져요
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.26, .4, .21).setTranslation(0, .4, 0), b, e);
        const [lx, ly, lz] = e.def.lever;
        collider(RAPIER.ColliderDesc.cuboid(.12, .1, .1).setTranslation(lx, ly, lz), b, { ...e, lever: true, parent: e });
        break;
      }
      case 'stove': {
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cylinder(.4, .25).setTranslation(0, .4, 0), b, e); // 1.3배 크기
        collider(RAPIER.ColliderDesc.cuboid(.25, .27, .21).setTranslation(.38, .27, .04), b, e);
        break;
      }
      case 'bike': { // 짐자전거: 길이는 소품 기준 x축이에요. 쓰러지면 몸체를 끄고 말통 2개를 내보내요
        e.fixedBody = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.9, .42, .16).setTranslation(-.05, .5, 0), e.fixedBody, e);
        break;
      }
      case 'cart': { // 리어카: 기준점은 바퀴 축이에요. 짐칸만 부딪히고, 손잡이 끝은 바닥에 닿아 있어요
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.5, .3, .6).setTranslation(0, .4, 0), b, { ...e, bed: true, parent: e });
        const [tx, tz] = toWorld(p, 0, TUNE.cartHandle); e.tip = { x: tx, z: tz };
        break;
      }
      case 'tv': { // 브라운관 TV: 부딪히면 켜져요
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.35, .3, .27).setTranslation(0, .45, 0), b, e);
        e.channel = p.opt === 'static' ? 'static' : 'trot';
        break;
      }
      case 'gate': { // 철대문: 문짝은 소품 기준 x축으로 펼쳐져요
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.95, .8, .08).setTranslation(0, .8, 0), b, e);
        break;
      }
      case 'tiller': { // 경운기: 시동이 걸리면 보는 쪽(소품 +z)으로 정해진 거리만큼 밀고 가요. 물리에 밀리지 않아요
        e.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, 0, p.z).setRotation(q));
        collider(RAPIER.ColliderDesc.cuboid(.36, .42, .8).setTranslation(0, .42, 0), e.body, e);
        e.kinematic = true; e.dir = DIRS[p.rot];
        break;
      }
      case 'phone': { // 공중전화 부스: 움직이지 않아요. 부딪히면 수화기가 내려와요
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.48, 1.12, .48).setTranslation(0, 1.12, 0), b, e);
        break;
      }
      case 'kimchi': { // 포기김치: 묵직하고 잘 안 튀어요
        e.body = dynamic(e, p.x, .07 + (p.y || 0), p.z, p.rot, .6);
        collider(RAPIER.ColliderDesc.cuboid(.16, .07, .1).setMass(.8), e.body, e);
        break;
      }
      case 'gam': { // 감: 작은 공처럼 굴러요. hang이면 감나무에 매달려 있다가 맞으면 떨어져요(15·16판 홍시)
        e.body = dynamic(e, p.x, .07 + (p.y || 0), p.z, p.rot, .15, true);
        collider(RAPIER.ColliderDesc.ball(.07).setMass(.15), e.body, e);
        if (p.hang) { e.hanging = true; e.body.setBodyType(RAPIER.RigidBodyType.Fixed, true); e.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true); }
        break;
      }
      case 'lever': { // 널뛰기 널: 길이 1.5 m 널판(윗면 0.33 m)과 받침. 널판은 얹는 쪽·떨굼 쪽 두 칸으로 나눠 부딪힘을 가려요
        const b = fixed(e, p.x, 0, p.z, p.rot);
        e.pivot = TUNE.leverPivot[p.opt] ?? 0;
        const hz = .375;
        collider(RAPIER.ColliderDesc.cuboid(.17, .025, hz).setTranslation(0, e.def.top - .025, hz), b, { ...e, plank: 'load', parent: e });
        collider(RAPIER.ColliderDesc.cuboid(.17, .025, hz).setTranslation(0, e.def.top - .025, -hz), b, { ...e, plank: 'drop', parent: e });
        collider(RAPIER.ColliderDesc.cuboid(.2, .14, .1).setTranslation(0, .14, e.pivot), b, e);
        break;
      }
      case 'walker': { // 할머니 유모차: 바닥 프레임 + 위쪽 장바구니(벽 4장). 바구니 안은 비어 있어요
        e.body = dynamic(e, p.x, 0, p.z, p.rot, TUNE.walkerDamp);
        collider(RAPIER.ColliderDesc.cuboid(.24, .1, .3).setTranslation(0, .12, 0).setMass(3), e.body, e).setFriction(.02); // 바퀴라서 잘 굴러요
        collider(RAPIER.ColliderDesc.cuboid(.24, .02, .22).setTranslation(0, .5, 0), e.body, e);
        for (const [x, z, hx, hz] of [[-.25, 0, .02, .22], [.25, 0, .02, .22], [0, -.23, .24, .02], [0, .23, .24, .02]])
          collider(RAPIER.ColliderDesc.cuboid(hx, .09, hz).setTranslation(x, .6, z), e.body, e);
        e.dir = DIRS[p.rot];
        break;
      }
      case 'sack': { // 쌀자루: 무거워서 바람이나 작은 물건으로는 안 움직여요
        e.body = dynamic(e, p.x, .22, p.z, p.rot, .4);
        collider(RAPIER.ColliderDesc.cuboid(.3, .22, .22).setMass(TUNE.sackMass), e.body, e);
        break;
      }
      case 'cooker': {
        e.body = dynamic(e, p.x, 0 + (p.y || 0), p.z, p.rot, .5, FREE.cooker);
        collider(RAPIER.ColliderDesc.cuboid(.2, .2, .17).setTranslation(0, .2, 0).setMass(3), e.body, e);
        break;
      }
    }
    // 손으로 위에서 떨어뜨리기(던지기 단계 4): 재생 전에는 놓인 자리 위 dropHeight에 들고 있어요
    if (e.throwPower === 4 && e.body) {
      const c = e.body.translation();
      e.body.setBodyType(RAPIER.RigidBodyType.Fixed, true);
      e.body.setTranslation({ x: c.x, y: c.y + TUNE.dropHeight, z: c.z }, true);
      e.held = true;
    }
    ents.push(e);
  });
  const movers = () => {
    const out = [];
    for (const e of ents) {
      if (e.body && !e.broken && !e.kinematic) out.push(e);
      if (e.pants && !e.pants.pinned && !e.pants.stuck) out.push(e.pants);
    }
    for (const j of S.jugs) out.push(j);
    return out;
  };

  // ── 규칙 ──
  function activate(e) {
    const root = e.kind === 'pants' ? e.parent : e;
    if (root.active) return;
    root.active = true;
    S.chain.push(root.type);
    emit({ kind: 'activate', id: root.id, type: root.type, chain: S.chain.length });
  }
  // 10판: 방앗간이 쿵더쿵 찧는 동안(창)에는 다른 소리가 할매에게 안 들려요
  const MILL = stage.mill || null;
  function masked() { return millStart(MILL, S.t) != null; }
  function noise(src, amount, x, z, flat = false) { // flat = 거리와 돌담에 상관없이 그대로 들려요(주전자처럼 날카로운 소리)
    if (S.result) return;
    if (masked()) { if (amount > 0) { S.maskedSum += amount; emit({ kind: 'masked', type: src?.type, id: src?.id, amount, x, z }); } return; }
    if (MILL && amount > 0) S.openNoise += amount;
    let cover = src && src.covered === 2 ? 0 : src && src.covered ? .5 : 1; // 2 = 엎어진 다라이 안
    if (!flat && blocked(x, z, HALMAE_HEAD.x, HALMAE_HEAD.z, null, ['wall'])) cover *= TUNE.wallMuffle; // 돌담 너머 소리는 줄어요
    const d = len2(x - HALMAE_HEAD.x, z - HALMAE_HEAD.z);
    const f = flat || d <= TUNE.noiseNear ? 1 : d >= TUNE.noiseFar ? TUNE.noiseFarFactor
      : 1 - (1 - TUNE.noiseFarFactor) * (d - TUNE.noiseNear) / (TUNE.noiseFar - TUNE.noiseNear);
    const add = amount * cover * f;
    if (add <= 0) return;
    S.gauge = Math.min(100, S.gauge + add);
    S.maxGauge = Math.max(S.maxGauge, S.gauge);
    S.lastNoise = S.t;
    emit({ kind: 'noise', type: src?.type, id: src?.id, amount: add, x, z, gauge: S.gauge });
  }
  function center(e) { return e.body ? e.body.translation() : { x: e.p.x, y: 0, z: e.p.z }; }

  function turnOnFan(e) {
    if (e.on) return;
    e.on = true; activate(e);
    const c = center(e);
    noise(e, e.wind.noise, c.x, c.z);
    emit({ kind: 'fan', id: e.id, power: e.power });
  }
  function hop(e) {
    if (e.cooldown > 0 || S.result) return;
    const v = e.body.linvel();
    if (Math.abs(v.y) > .4) return;
    const [dx, dz] = DIRS[e.p.rot];
    const c = e.body.translation(), hv = { x: dx * TUNE.hopForward, y: TUNE.hopUp, z: dz * TUNE.hopForward };
    e.body.setLinvel(hv, true);
    // 18차: 고무신이 작아져서 던진 물건이 위에 얹히기 쉬워요. 얹힌 가벼운 물건은 같이 띄워서 깡충이 눌리지 않게 해요
    for (const o of ents) {
      if (o === e || !o.body || !o.throwPower || o.body.isFixed()) continue;
      const q = o.body.translation();
      if (q.y > c.y + .03 && q.y < c.y + .3 && len2(q.x - c.x, q.z - c.z) < .4) { o.body.setLinvel(hv, true); activate(o); }
    }
    e.cooldown = TUNE.hopCooldown; e.hops++; e.airborne = true;
    activate(e);
    emit({ kind: 'hop', id: e.id });
  }
  function rattle(e) {
    if (e.empty) return hum(e);
    if (e.cooldown > 0 || e.broken) return;
    e.cooldown = 1; S.rattles++;
    activate(e);
    noise(e, e.def.noise, e.p.x, e.p.z);
    emit({ kind: 'rattle', id: e.id });
    if (stage.goal === 'find') openBox(e); // 7판에서는 장독 뚜껑이 들썩이면 그릇이 열린 거예요
  }
  // 빈 장독: "우웅~" 울림. 할매가 더 깊이 자요. 서로 다른 빈 독 3개가 3초 안에 울리면 화음이에요.
  function hum(e) {
    if (e.cooldown > 0 || e.broken || S.result) return;
    e.cooldown = 1; activate(e);
    S.gauge = Math.max(0, S.gauge - TUNE.humCalm);
    S.hums.push({ id: e.id, t: S.t });
    const ids = new Set(S.hums.filter(h => S.t - h.t <= TUNE.harmonyWindow).map(h => h.id));
    emit({ kind: 'hum', id: e.id, n: ids.size });
    if (ids.size >= 3 && S.harmony == null) {
      S.harmony = S.t; S.wacky.add('harmony');
      S.gauge = Math.max(0, S.gauge - TUNE.harmonyCalm);
      emit({ kind: 'harmony', ids: [...ids] });
    }
  }
  // 누렁이: 짖거나, 앞마당에 온 가벼운 물건을 물어서 보는 쪽으로 던져요.
  function bark(e) {
    if (e.cooldown > 0 || S.result || e.fetching) return;
    e.cooldown = 2; activate(e);
    noise(e, TUNE.barkNoise, e.p.x, e.p.z);
    emit({ kind: 'bark', id: e.id });
  }
  function dogStep(e, all) {
    if (e.fetching) {
      if (S.t + 1e-9 < e.fetching.at) return;
      const m = e.fetching.m; e.fetching = null;
      if (m.broken) return;
      const [dx, dz] = DIRS[e.p.rot];
      m.body.setTranslation({ x: e.mouth.x, y: .5, z: e.mouth.z }, true);
      m.body.setLinvel({ x: dx * TUNE.dogTossFwd, y: TUNE.dogTossUp, z: dz * TUNE.dogTossFwd }, true);
      m.airborne = true; m.fetched = (m.fetched || 0) + 1;
      e.fetches++; e.cooldown = 1; activate(e); activate(m);
      S.wacky.add('fetch');
      noise(e, 3, e.p.x, e.p.z);
      emit({ kind: 'fetch', id: e.id, target: m.id });
      return;
    }
    if (e.cooldown > 0 || e.fetches >= TUNE.dogFetchMax) return;
    for (const m of all) {
      if (m.kind !== 'prop' || !m.body || m.broken || !(m.active || m.thrown) || m.body.mass() > TUNE.dogMass) continue;
      const c = m.body.translation(), v = m.body.linvel();
      if (c.y > .45 || len2(c.x - e.front.x, c.z - e.front.z) > TUNE.dogReach || Math.hypot(v.x, v.y, v.z) > 1.5) continue;
      e.fetching = { m, at: S.t + TUNE.dogDelay };
      emit({ kind: 'sniff', id: e.id, target: m.id });
      return;
    }
  }
  // 모기: 정해진 시각에 날아와 할매 귀 옆에서 앵앵거려요. 바람·김·폭발을 맞으면 날아가요.
  function shoo(dx, dz, up, by) {
    const q = S.mosq;
    if (!q || (q.state !== 'fly' && q.state !== 'buzz')) return;
    const h = Math.hypot(dx, dz) || 1;
    q.state = 'blown'; q.vx = dx / h * 3.2; q.vz = dz / h * 3.2; q.vy = up; q.until = S.t + 1.2;
    S.wacky.add('shoo');
    emit({ kind: 'shoo', by, x: q.x, y: q.y, z: q.z });
  }
  function mosqStep() {
    const M = stage.mosquito;
    if (!M) return;
    const t = S.t;
    if (!S.mosq) {
      if (t + 1e-9 < M.at) return;
      S.mosq = { state: 'fly', x: M.from[0], y: 1.1, z: M.from[1], next: 0, buzz: 0 };
      emit({ kind: 'mosquito', x: M.from[0], z: M.from[1] });
    }
    const q = S.mosq;
    if (q.state === 'fly') {
      const tx = HALMAE_HEAD.x - .1, ty = HALMAE_HEAD.y + .42, tz = HALMAE_HEAD.z + .38;
      const dx = tx - q.x, dy = ty - q.y, dz = tz - q.z, d = Math.hypot(dx, dy, dz), s = TUNE.mosqSpeed * DT;
      if (d <= s) { q.x = tx; q.y = ty; q.z = tz; q.state = 'buzz'; q.since = t; q.next = t; emit({ kind: 'buzz' }); }
      else { q.x += dx / d * s; q.y += dy / d * s; q.z += dz / d * s; }
    } else if (q.state === 'buzz') {
      if (S.halmae.covered) { q.state = 'gone'; emit({ kind: 'mosq-leave', why: 'covered' }); return; }
      if (t + 1e-9 >= q.next) { q.next = +(t + TUNE.mosqGap).toFixed(6); noise({ type: 'mosquito' }, TUNE.mosqNoise, HALMAE_HEAD.x, HALMAE_HEAD.z, true); }
      if (t - q.since >= TUNE.mosqTime) {
        q.state = 'gone';
        S.gauge = Math.min(100, S.gauge + TUNE.mosqBite); S.maxGauge = Math.max(S.maxGauge, S.gauge); S.lastNoise = t;
        emit({ kind: 'mosq-leave', why: 'bite' });
      }
    } else if (q.state === 'blown') {
      q.x += q.vx * DT; q.y += q.vy * DT; q.z += q.vz * DT;
      if (t >= q.until) { q.state = 'gone'; emit({ kind: 'mosq-leave', why: 'blown' }); }
    }
    if (q.state !== 'fly' && q.state !== 'buzz') return;
    // 바람에 날아가요
    for (const f of ents) {
      if (f.type !== 'fan' || !f.on) continue;
      const fc = f.body.translation(), [dx, dz] = f.dir;
      const ox = fc.x + dx * .1, oz = fc.z + dz * .1, rx = q.x - ox, rz = q.z - oz, d = len2(rx, rz);
      if (d > f.wind.range || d < .05 || (rx * dx + rz * dz) / d < TUNE.windCos || blocked(ox, oz, q.x, q.z, q.y)) continue;
      return shoo(dx, dz, .6, 'fan');
    }
    for (const e of ents) if (e.type === 'cooker' && e.steaming) { const c = center(e); if (len2(q.x - c.x, q.z - c.z) < TUNE.steamRadius + .4) return shoo(0, 0, 3, 'steam'); }
  }
  // 7판: 그릇이 열려요. 정답 그릇이면 가락지가 튀어나오고, 아니면 할매가 크게 뒤척여요.
  function openBox(e) {
    if (e.opened || S.result) return;
    e.opened = true; activate(e);
    const c = center(e);
    if (stage.answer === e.type) {
      const [dx, dz] = DIRS[(e.p.rot | 0) % 8];
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x + dx * .1, (e.def.top || .45) + .2, c.z + dz * .1).setLinearDamping(.2).setAngularDamping(.8).setCanSleep(false));
      const ring = { kind: 'ring', type: 'ring', body };
      collider(RAPIER.ColliderDesc.cylinder(.015, .05).setMass(.03), body, ring, 'brass');
      body.setLinvel({ x: dx * TUNE.ringOut, y: TUNE.ringUp, z: dz * TUNE.ringOut }, true);
      S.ring = ring; S.ringAt = S.t;
      noise(e, 2, c.x, c.z);
      emit({ kind: 'ring', id: e.id, x: c.x, z: c.z });
    } else {
      S.wrong++;
      noise(e, TUNE.wrongNoise, HALMAE_HEAD.x, HALMAE_HEAD.z, true);
      emit({ kind: 'wrong', id: e.id, x: c.x, z: c.z });
    }
  }
  // 8판: 짐자전거가 쓰러지면 막걸리 말통 2개가 앞(소품 +x)과 뒤로 굴러가요.
  function ringBell(e) {
    if (e.toppled || e.cooldown > 0 || S.result) return;
    e.cooldown = .8; activate(e);
    noise(e, TUNE.bellNoise, e.p.x, e.p.z);
    emit({ kind: 'bell', id: e.id }); note('bell');
  }
  function tvOn(e) {
    if (e.on || S.result) return;
    e.on = true; activate(e);
    if (e.channel === 'trot') { S.lullUntil = S.t + TUNE.lullTime; if (stage.goal !== 'melody' && stage.goal !== 'whisper') S.wacky.add('lullaby'); noise(e, 2, e.p.x, e.p.z); note('song'); }
    else { noise(e, TUNE.tvStatic, e.p.x, e.p.z); note('static'); }
    emit({ kind: 'tv', id: e.id, channel: e.channel });
  }
  function topple(e) {
    if (e.toppled || S.result) return;
    if (e.cooldown <= 0) { emit({ kind: 'bell', id: e.id }); note('bell'); } // 쓰러지면서도 벨이 울려요
    e.toppled = true; activate(e);
    e.fixedBody.setEnabled(false);
    noise(e, e.def.noise, e.p.x, e.p.z);
    const [s, c] = DIRS[e.p.rot], ax = c, az = -s; // 소품 +x 방향
    for (const [k, sp] of [[1, TUNE.jugFwd], [-1, TUNE.jugBack]]) {
      const [x, z] = toWorld(e.p, -.55 + k * .2, -.3); // 다라이 반대쪽으로 쓰러지며 떨어져요
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, .2, z).setLinearDamping(.15).setCanSleep(false).lockRotations());
      const jug = { kind: 'jug', type: 'jug', id: 'j' + S.jugs.length, body, cooldown: 0 };
      collider(RAPIER.ColliderDesc.cuboid(.13, .18, .1).setMass(TUNE.jugMass), body, jug, 'plastic');
      body.setLinvel({ x: ax * k * sp, y: .6, z: az * k * sp }, true);
      S.jugs.push(jug);
    }
    emit({ kind: 'topple', id: e.id });
  }
  // 리어카: 짐칸 뒤를 맞으면 손잡이 끝 근처의 물건을 앞으로 던져요.
  function fling(cart) {
    if (cart.flung || S.result) return;
    cart.flung = true; activate(cart);
    noise(cart, cart.def.noise, cart.p.x, cart.p.z);
    const [dx, dz] = DIRS[cart.p.rot];
    for (const m of movers()) {
      if (m.kind !== 'prop') continue;
      const c = m.body.translation();
      if (len2(c.x - cart.tip.x, c.z - cart.tip.z) > TUNE.flingReach || c.y > .7) continue;
      m.body.setLinvel({ x: dx * TUNE.flingFwd, y: TUNE.flingUp, z: dz * TUNE.flingFwd }, true);
      m.airborne = true; activate(m);
    }
    emit({ kind: 'fling', id: cart.id });
  }
  function breakJar(e) {
    if (e.broken) return;
    e.broken = true; S.broken = true;
    activate(e);
    emit({ kind: 'break', id: e.id });
    finish(false, 'broken');
  }
  function broadcast(e) {
    if (e.broadcasting) return;
    e.broadcasting = true; activate(e);
    for (let k = 0; k < TUNE.pulses; k++) e.pulses.push(S.t + k * TUNE.pulseGap);
    e.broadcastEnd = S.t + (TUNE.pulses - 1) * TUNE.pulseGap;
    emit({ kind: 'broadcast', id: e.id });
  }
  function wave(src, x, z, r) {
    emit({ kind: 'wave', id: src.id, x, z, r });
    for (const e of ents) {
      if (e === src) continue;
      const c = center(e);
      const d = len2(c.x - x, c.z - z);
      if (d > r) continue;
      if (e.type === 'gomusin') hop(e);
      else if (e.type === 'jangdok') rattle(e);
      else if (e.type === 'fan' && e.mode === 'bump') turnOnFan(e);
      else if (e.type === 'dog') bark(e);
    }
  }
  function release(pants, dx, dz, up) {
    if (!pants.pinned) return;
    pants.pinned = false;
    pants.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    pants.body.setLinvel({ x: dx, y: up, z: dz }, true);
    const h = Math.hypot(dx, dz) || 1;
    pants.body.setAngvel({ x: dz / h * 2.5, y: 0, z: -dx / h * 2.5 }, true); // 바람 방향으로 넘어지며 날아가요
    activate(pants);
    emit({ kind: 'release', id: pants.id });
  }
  function stick(pants, target) {
    if (pants.stuck || pants.pinned) return;
    pants.stuck = target;
    pants.body.setBodyType(RAPIER.RigidBodyType.Fixed, true);
    target.covered = Math.max(target.covered || 0, 1);
    emit({ kind: 'cover', id: pants.id, target: target.type, targetId: target.id });
    if (target.type === 'halmae') {
      S.gauge = Math.min(100, S.gauge + 20); S.maxGauge = Math.max(S.maxGauge, S.gauge); S.lastNoise = S.t;
      emit({ kind: 'noise', type: 'mompe', amount: 20, x: HALMAE_HEAD.x, z: HALMAE_HEAD.z, gauge: S.gauge });
    }
  }
  function pop(e) {
    if (e.popped) return;
    e.popped = true; S.popped = true;
    activate(e);
    const [cx, cz] = toWorld(e.p, .05, .1);
    noise(e, e.def.noise, cx, cz);
    emit({ kind: 'pop', id: e.id, x: cx, z: cz });
    for (const m of movers()) {
      const c = m.body.translation();
      const dx = c.x - cx, dz = c.z - cz, d = len2(dx, dz);
      if (d > TUNE.blastRadius || d < 1e-6) continue;
      const k = TUNE.blastImpulse * (1 - d / TUNE.blastRadius);
      const v = m.body.linvel();
      m.body.setLinvel({ x: v.x + dx / d * k, y: v.y + k * .6, z: v.z + dz / d * k }, true);
      if (m.type === 'gomusin') { m.cooldown = 0; activate(m); }
      if (m.type === 'darai') activate(m);
    }
    for (const o of ents) {
      const c = center(o);
      const d = len2(c.x - cx, c.z - cz);
      if (o.pants && o.pants.pinned && d < TUNE.blastRadius) release(o.pants, (c.x - cx) / (d || 1) * 2, (c.z - cz) / (d || 1) * 2, 2);
      if (o.type === 'jangdok' && d < TUNE.blastRadius + .6) rattle(o);
      if (o.type === 'fan' && o.mode === 'bump' && d < TUNE.blastRadius) turnOnFan(o);
      if (o.type === 'dog' && d < TUNE.blastRadius) bark(o);
    }
    if (S.mosq && len2(S.mosq.x - cx, S.mosq.z - cz) < TUNE.blastRadius + 1) shoo(S.mosq.x - cx, S.mosq.z - cz, 2, 'pop');
  }
  // m이 받침 e 위에 얹혀 있는지
  function onTop(e, m) {
    const c = m.body.translation();
    return len2(c.x - e.p.x, c.z - e.p.z) < TUNE.stackRadius + .1 && c.y > e.def.top - .05 && c.y < e.def.top + .3;
  }
  // 호족반: 부딪힌 물건을 보는 쪽 위로 튕겨 올려요.
  function kick(table, m) {
    if (table.cooldown > 0 || !m || !m.body || m.kind !== 'prop') return;
    table.cooldown = TUNE.kickCooldown;
    const [dx, dz] = DIRS[table.p.rot];
    m.body.setLinvel({ x: dx * TUNE.kickForward, y: TUNE.kickUp, z: dz * TUNE.kickForward }, true);
    if (m.type === 'gomusin') m.airborne = true;
    activate(table); activate(m);
    noise(table, table.def.noise, table.p.x, table.p.z);
    emit({ kind: 'kick', id: table.id, target: m.id });
  }
  // 작두펌프: 펌프질 뒤 물줄기가 떨어지는 곳에 화덕이 있으면 불이 꺼져요.
  function pumpStart(pump, by) {
    if (pump.pumping != null) return;
    pump.pumping = S.t; pump.waterOn = S.t + TUNE.pumpStroke; pump.waterOff = pump.waterOn + TUNE.waterTime;
    S.chain.push('pump');
    emit({ kind: 'activate', id: pump.id, type: 'pump', chain: S.chain.length });
    emit({ kind: 'pump', id: pump.id, by: by?.id });
    noise(pump, 5, pump.p.x, pump.p.z);
  }
  function douse(stove) {
    if (stove.doused) return;
    stove.doused = true; S.doused = true; activate(stove);
    emit({ kind: 'douse', id: stove.id, x: stove.p.x, z: stove.p.z });
  }
  // 경운기 시동: 시동 소리 뒤 0.5초마다 탈탈 소리를 내며 밀고 가요.
  function startTiller(e, by) {
    if (e.driving != null || S.result) return;
    e.driving = S.t; e.nextPutt = S.t + TUNE.tillerPuttGap; activate(e);
    noise(e, TUNE.tillerNoise, e.p.x, e.p.z, true);
    emit({ kind: 'tiller', id: e.id, by: by?.id });
  }
  function tillerStep(e) {
    if (e.driving == null || e.parked) return;
    const k = Math.min(S.t - e.driving + DT, TUNE.tillerTime), d = k * TUNE.tillerSpeed;
    e.body.setNextKinematicTranslation({ x: e.p.x + e.dir[0] * d, y: 0, z: e.p.z + e.dir[1] * d });
    if (S.t + 1e-9 >= e.nextPutt && k < TUNE.tillerTime) { e.nextPutt = +(e.nextPutt + TUNE.tillerPuttGap).toFixed(6); const c = e.body.translation(); noise(e, TUNE.tillerPutt, c.x, c.z, true); emit({ kind: 'putt', id: e.id }); }
    if (k >= TUNE.tillerTime) { e.parked = true; emit({ kind: 'park', id: e.id }); }
  }
  // 방앗간 쿵더쿵: 창이 열리는 순간 방앗간 앞(진동 구역)의 고무신은 뛰고, 장독은 달그락해요.
  function millStep() {
    if (!MILL) return;
    S.millFired ??= MILL.at.map(() => false);
    MILL.at.forEach((a, i) => {
      if (S.millFired[i] || S.t + 1e-9 < a) return;
      S.millFired[i] = true;
      emit({ kind: 'mill', n: i, until: a + MILL.len });
      const Z = MILL.zone; let moved = false;
      for (const e of ents) {
        const c = center(e);
        if (!Z || c.x < Z.minX || c.x > Z.maxX || c.z < Z.minZ || c.z > Z.maxZ) continue;
        if (e.type === 'gomusin') { e.cooldown = 0; hop(e); moved = true; }
        else if (e.type === 'jangdok') { rattle(e); moved = true; }
      }
      if (moved) S.chain.push('mill');
    });
  }
  // 13판 잠꼬대: 게이지 60~85를 3초 버티면 할매가 숫자 3개를 말해요. 넘거나 내려가면 처음부터 다시 세요.
  function whisperStep(t) {
    if (S.whispered != null) return;
    if (S.gauge >= TUNE.whisperLow && S.gauge <= TUNE.whisperHigh) {
      S.whisperFrom ??= t;
      const k = Math.min(3, Math.floor((t - S.whisperFrom) / (TUNE.whisperHold / 3)));
      if (k > (S.whisperShown || 0)) { S.whisperShown = k; emit({ kind: 'whisper', n: k, digit: (stage.code || [7, 3, 9])[k - 1] }); }
      if (t - S.whisperFrom >= TUNE.whisperHold) { S.whispered = t; S.chain.push('whisper'); }
    } else if (S.whisperFrom != null) { S.whisperFrom = null; if (S.whisperShown) emit({ kind: 'whisper-lost' }); S.whisperShown = 0; }
  }
  // 11판 유모차: 놀라면 보는 쪽으로 내달려요.
  function dash(e) {
    e.cooldown = 1.5; activate(e);
    const v = e.body.linvel();
    e.body.setLinvel({ x: v.x + e.dir[0] * TUNE.walkerDash, y: v.y, z: v.z + e.dir[1] * TUNE.walkerDash }, true); e.dashing = true;
    const c = center(e); noise(e, e.def.noise, c.x, c.z);
    emit({ kind: 'dash', id: e.id });
  }
  // 유모차가 좌판에 쾅 부딪히면 급정거: 바구니 속 물건은 앞으로 튀어 나가고, 좌판 위 감은 흔들려 뒤로 굴러떨어져요.
  function crash(e) {
    e.dashing = false; e.cooldown = 1.5;
    const w = e.body.translation(), [dx, dz] = e.dir;
    e.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    for (const o of ents) {
      if (o === e || !o.body || o.kind !== 'prop') continue;
      const c = o.body.translation();
      if (o.type !== 'gam' && holderOf(o) === 'walker') { o.body.setTranslation({ x: c.x, y: c.y + .2, z: c.z }, true); o.body.setLinvel({ x: dx * TUNE.crashFling, y: TUNE.crashUp, z: dz * TUNE.crashFling }, true); activate(o); emit({ kind: 'fling', id: o.id }); }
      else if (o.type === 'gam' && c.y > .6) { o.body.setLinvel({ x: -dx * TUNE.gamRoll, y: TUNE.gamUp, z: -dz * TUNE.gamRoll }, true); activate(o); emit({ kind: 'roll', id: o.id }); }
    }
    noise(e, TUNE.crashNoise, w.x, w.z);
    emit({ kind: 'crash', id: e.id, x: w.x, z: w.z });
  }
  // 11판 짝 맞추기: 물건이 어느 그릇에 들어 있는지 알려 줘요.
  function holderOf(e) {
    const c = e.body.translation();
    for (const h of ents) {
      if (h === e || !h.body) continue;
      if (h.type === 'darai') { const d = h.body.translation(); if (len2(c.x - d.x, c.z - d.z) < .34 && c.y < d.y + .3) return 'darai'; }
      if (h.type === 'walker') { const w = h.body.translation(), q = h.body.rotation(); const yaw = 2 * Math.atan2(q.y, q.w), cs = Math.cos(yaw), sn = Math.sin(yaw); const lx = (c.x - w.x) * cs - (c.z - w.z) * sn, lz = (c.x - w.x) * sn + (c.z - w.z) * cs; if (Math.abs(lx) < .24 && Math.abs(lz) < .22 && c.y > w.y + .5 && c.y < w.y + .85) return 'walker'; }
    }
    const S0 = stage.shoe; if (S0 && len2(c.x - S0.x, c.z - S0.z) < S0.r && c.y < .25) return 'shoe';
    return null;
  }
  // 널뛰기 널: 뒤쪽(떨굼 쪽)에 위에서 물건이 떨어지면 앞쪽(얹는 쪽) 물건을 보는 쪽 위로 날려요.
  // 지렛대 충돌: 얹은 물건의 떨굼 자리 기준 겉보기 질량은 m2·r², r = (얹는 팔 길이)/(떨굼 팔 길이).
  // 그래서 날아가는 속도 v2 = (1+e)·m1·v1·r / (m1 + m2·r²) 예요. 받침을 옮기면 r이 바뀌어요.
  function leverLocal(lv, c) { const [s0, c0] = DIRS[lv.p.rot], rx = c.x - lv.p.x, rz = c.z - lv.p.z; return { lx: rx * c0 - rz * s0, lz: rx * s0 + rz * c0 }; }
  function leverLaunch(lv, o, speed) {
    if (lv.cooldown > 0 || S.result || !o.body || o.kind !== 'prop') return;
    const v0 = prevVel.get(o) || o.body.linvel();
    if (v0.y > -1 || speed < TUNE.leverMin) return; // 위에서 떨어져야 해요(옆에서 밀면 안 움직여요)
    const oc = leverLocal(lv, o.body.translation());
    const Ld = Math.max(.15, lv.pivot - Math.max(-.75, oc.lz));
    const m1 = o.body.mass(), v1 = Math.min(speed, 9);
    const [dx, dz] = DIRS[lv.p.rot];
    lv.cooldown = 1; activate(lv);
    const launched = [];
    for (const m of ents) {
      if (m === o || !m.body || m.broken || m.kind !== 'prop' || m.held || (m.body.isFixed && m.body.isFixed())) continue;
      const c = m.body.translation(), l = leverLocal(lv, c);
      if (l.lz < lv.pivot + .1 || l.lz > .85 || Math.abs(l.lx) > .25 || c.y < lv.def.top - .05 || c.y > lv.def.top + .35) continue;
      const r = (l.lz - lv.pivot) / Ld, m2 = m.body.mass();
      const v2 = Math.min(TUNE.leverMax, (1 + TUNE.leverBounce) * m1 * v1 * r / (m1 + m2 * r * r));
      m.body.setTranslation({ x: c.x, y: c.y + .04, z: c.z }, true);
      m.body.setLinvel({ x: dx * v2 * TUNE.leverFwd, y: v2 * TUNE.leverUp, z: dz * v2 * TUNE.leverFwd }, true);
      m.airborne = true; m.launched = true; activate(m);
      launched.push({ id: m.id, v: +v2.toFixed(2) });
    }
    o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); // 떨어진 물건은 널 끝에 털썩 멈춰요
    noise(lv, TUNE.leverNoise, lv.p.x, lv.p.z);
    emit({ kind: 'lever', id: lv.id, by: o.id, launched, ratio: +((.6 - lv.pivot) / Ld).toFixed(2) });
  }
  // 매달린 홍시: 맞으면 꼭지가 떨어져서 아래로 떨어져요.
  function unhang(g, by) {
    if (!g.hanging) return;
    g.hanging = false; g.dropped = true;
    g.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    const v = by?.body ? (prevVel.get(by) || by.body.linvel()) : { x: 0, z: 0 };
    g.body.setLinvel({ x: v.x * .25, y: 0, z: v.z * .25 }, true);
    activate(g); S.gamHit = S.t;
    emit({ kind: 'gam-drop', id: g.id, by: by?.id });
  }
  function finish(ok, reason) {
    if (S.result) return;
    S.result = { ok, reason, t: S.t };
    emit({ kind: 'end', ok, reason });
  }

  function impact(a, b, speed) {
    for (const [e, o] of [[a, b], [b, a]]) {
      if (!e || e.kind === 'ground' || e.kind === 'wall') continue;
      if (e.plank) { if (e.plank === 'drop' && o && o.body) leverLaunch(e.parent, o, speed); continue; } // 널뛰기 널
      if (e.type === 'gam' && e.hanging) { if (o && o.body && speed >= TUNE.hitMin) unhang(e, o); continue; }
      if (e.type === 'gam' && e.dropped && !e.splat && o && ['ground', 'basket', 'bench', 'stone'].includes(o.kind)) { // 잘 익은 홍시는 떨어진 자리에 철퍼덕 붙어요
        e.splat = true; e.body.setLinvel({ x: 0, y: 0, z: 0 }, true); e.body.setBodyType(RAPIER.RigidBodyType.Fixed, true);
        const c = e.body.translation(); noise(e, 2, c.x, c.z); emit({ kind: 'splat', id: e.id, x: c.x, z: c.z, into: o.kind });
      }
      if (o && o.type === 'gam' && o.hanging) continue;
      if (e.lever && o && o.body && o.kind === 'prop') { // 쌀통 레버
        if (speed >= TUNE.impactMin * .5 && !e.parent.opened) { const c = center(e.parent); noise(e.parent, e.def.noise, c.x, c.z); emit({ kind: 'rice', id: e.parent.id }); openBox(e.parent); }
        continue;
      }
      if (e.bed) { // 리어카 짐칸: 무거운 말통이나 세게 날아온 물건
        if (o && o.body && (o.kind === 'jug' || o.kind === 'prop') && (o.body.mass() >= TUNE.jugMass - 1e-6 || speed >= TUNE.pumpHard)) fling(e.parent);
        continue;
      }
      if (e.type === 'gate') {
        if (o && o.body && speed >= TUNE.impactMin && e.cooldown <= 0) { e.cooldown = 1; activate(e); noise(e, e.def.noise, e.p.x, e.p.z); emit({ kind: 'bang', id: e.id, speed: +speed.toFixed(2) }); }
        continue;
      }
      if (e.handle && o && o.body && o.kind === 'prop') { // 펌프 손잡이 끝
        if (o.body.mass() >= TUNE.pumpMass - 1e-6 || speed >= TUNE.pumpHard) pumpStart(e.parent, o);
        continue;
      }
      if (e.type === 'hojokban' && o && o.body && speed >= TUNE.impactMin * .6) { // 위에 올린 물건이 있으면 그걸 튕겨요(시소처럼)
        const riders = ents.filter(m => m !== o && m.body && !m.broken && m.kind === 'prop' && onTop(e, m));
        if (riders.length && !onTop(e, o)) { if (e.cooldown <= 0) { for (const m of riders) { e.cooldown = 0; kick(e, m); } } }
        else kick(e, o);
        continue;
      }
      if (e.type === 'pants') {
        if (o && o.type === 'fan' && o.mode === 'bump') turnOnFan(o); // 몸빼가 스위치를 눌러요
        if (o && (o.kind === 'prop' && o.type !== 'mompe' || o.kind === 'halmae')) stick(e, o);
        continue;
      }
      if (o && o.type === 'pants') continue; // 몸빼는 부드러워서 다른 소품을 깨우지 않아요
      if (e.type === 'walker' && e.dashing && o?.kind === 'obstacle' && o.type === 'counter' && speed >= .3) { crash(e); continue; }
      if (speed < TUNE.impactMin) continue;
      switch (e.type) {
        case 'fan': if (e.mode === 'bump') turnOnFan(e); break;
        case 'speaker': broadcast(e); break;
        case 'bike': if (o && o.body) { if (o.body.mass() > TUNE.bikeTopple) topple(e); else ringBell(e); } break;
        case 'tv': if (o && o.body) tvOn(e); break;
        case 'tiller': if (o && o.body) startTiller(e, o); break;
        case 'phone': if (o && o.body && !e.offHook && !e.ringing) { e.offHook = true; S.offHookAt = S.t; activate(e); noise(e, e.def.noise, e.p.x, e.p.z); emit({ kind: 'offhook', id: e.id }); } break;
        case 'walker':
          if (o && o.body && o.kind === 'prop' && !o.inBasket && speed >= TUNE.walkerHit && e.cooldown <= 0) dash(e);
          break;
        case 'dog': if (o && o.body && !(o.fetched && speed < 2)) bark(e); break;
        case 'gomusin': if (o && o.kind !== 'ground' && o.kind !== 'stone') hop(e); break;
        case 'darai':
          if (e.cooldown <= 0) { e.cooldown = .5; activate(e); const c = center(e); noise(e, e.def.noise, c.x, c.z); emit({ kind: 'thud', id: e.id }); }
          break;
        case 'jangdok': if (speed >= TUNE.jangdokBreak) breakJar(e); else rattle(e); break;
        case 'najeon': if (!e.opened) { const c = center(e); noise(e, e.def.noise, c.x, c.z); emit({ kind: 'lid', id: e.id }); openBox(e); } break;
        case 'dosirak':
          if (speed >= TUNE.clangMin && e.cooldown <= 0) { e.cooldown = .4; activate(e); const c = center(e); noise(e, e.def.noise, c.x, c.z); emit({ kind: 'clang', id: e.id }); note('clang'); }
          break;
        case 'bowl': // 호족반 상판에 맞으면 튕겨 나가요. 돌(댓돌)에 떨어지면 약하게도 깨져요. 8판의 이 빠진 놋주발은 어디에 떨어져도 깨져요
          if (!e.broken && o?.type !== 'hojokban' && (speed >= TUNE.shatterMin || ((o?.kind === 'stone' || o?.kind === 'wall' || o?.type === 'wall' || (stage.goal === 'sabotage' && e.tag === 'goal')) && speed >= 2.5))) {
            e.broken = true; activate(e); const c = center(e);
            noise(e, e.def.noise, c.x, c.z); emit({ kind: 'shatter', id: e.id, x: c.x, z: c.z }); note('ting');
            e.body.setEnabled(false);
            if (stage.goal === 'sabotage' && e.tag === 'goal') finish(false, 'shattered');
          }
          break;
        case 'halmae':
          if (e.cooldown <= 0) { e.cooldown = 1; noise(e, 25, HALMAE_HEAD.x, HALMAE_HEAD.z); emit({ kind: 'bump-halmae' }); }
          break;
      }
    }
  }

  const prevVel = new Map();
  const hitCool = new Map();
  const SOUNDED = new Set(['clang', 'land', 'thud', 'rattle', 'shatter', 'break', 'bump-halmae']);
  function step() {
    if (S.result) return;
    const t = S.t;
    // 시작할 때 켜지는 선풍기
    if (t === 0) for (const e of ents) if (e.type === 'fan' && (e.mode === 'on' || e.mode === 'swing')) turnOnFan(e);
    // 고개 돌리는 선풍기: 4초에 한 번 왼쪽 45도 ↔ 오른쪽 45도를 오가요. 결정론을 위해 삼각함수 대신 이웃 방향을 직선으로 섞어요.
    for (const e of ents) {
      if (e.type !== 'fan' || e.mode !== 'swing' || !e.on) continue;
      const ph = (t % TUNE.swingPeriod) / TUNE.swingPeriod;
      const w = ph < .25 ? ph * 4 : ph < .75 ? 2 - ph * 4 : ph * 4 - 4; // -1 ~ 1 삼각파
      const [ax, az] = DIRS[e.p.rot], [bx, bz] = DIRS[(e.p.rot + (w < 0 ? 7 : 1)) % 8], k = Math.abs(w);
      const x = ax * (1 - k) + bx * k, z = az * (1 - k) + bz * k, n = Math.sqrt(x * x + z * z);
      e.dir = [x / n, z / n]; e.swing = w;
    }
    // 예약 던지기: 정한 시각에 손이 물건을 던져요
    for (const e of ents) {
      if (!e.throwPower || e.thrown || e.broken || t + 1e-9 < e.throwAt) continue;
      e.thrown = true; e.airborne = true;
      if (e.held) { // 손을 놓아요
        e.held = false;
        e.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
        e.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        activate(e);
        emit({ kind: 'drop', id: e.id });
        continue;
      }
      const [dx, dz] = DIRS[e.p.rot], h = TUNE.throwSpeed[e.throwPower];
      e.body.setLinvel({ x: dx * h, y: TUNE.throwUp, z: dz * h }, true);
      activate(e);
      emit({ kind: 'throw', id: e.id });
    }

    const all = movers();
    // 바람
    for (const f of ents) {
      if (f.type !== 'fan' || !f.on) continue;
      const fc = f.body.translation();
      const [dx, dz] = f.dir;
      const ox = fc.x + dx * .1, oz = fc.z + dz * .1;
      const targets = [...all.filter(m => m !== f)];
      for (const o of ents) if (o.pants && o.pants.pinned) targets.push(o.pants);
      for (const m of targets) {
        const area = WIND_AREA[m.type];
        if (!area) continue;
        const c = m.body.translation();
        const rx = c.x - ox, rz = c.z - oz, d = len2(rx, rz);
        if (d > f.wind.range || d < .05 || c.y > TUNE.windTop) continue;
        if ((rx * dx + rz * dz) / d < TUNE.windCos) continue;
        if (blocked(ox, oz, c.x, c.z, c.y)) continue; // 장애물 뒤로는 바람이 안 가요
        if (m.pinned) {
          m.exposure += DT;
          if (m.exposure >= TUNE.releaseExposure) release(m, dx * 2.2, dz * 2.2, 1.6);
          continue;
        }
        const F = TUNE.windForce * f.wind.force * area * (1 - .5 * d / f.wind.range);
        const lift = m.type === 'pants' ? .45 : 0;
        m.body.applyImpulse({ x: dx * F * DT, y: F * lift * DT, z: dz * F * DT }, true);
        if (m.type === 'darai' && m.body.linvel && len2(m.body.linvel().x, m.body.linvel().z) > .5) activate(m);
      }
    }
    // 판 바람: 풍향·풍속(돌풍 포함)에 따라 가벼운 물건과 날아가는 물건을 밀어요
    const W = windAt(stage, t);
    if (W) {
      S.wind = W;
      for (const m of all) {
        const area = GUST_AREA[m.type];
        if (!area || (m.body.isFixed && m.body.isFixed())) continue;
        const F = TUNE.gustK * W.speed * area;
        m.body.applyImpulse({ x: W.dx * F * DT, y: 0, z: W.dz * F * DT }, true);
      }
      if (S.ring) { const F = TUNE.gustK * W.speed * GUST_AREA.ring; S.ring.body.applyImpulse({ x: W.dx * F * DT, y: 0, z: W.dz * F * DT }, true); }
    }
    // 보온밥솥 김
    for (const e of ents) {
      if (e.type !== 'cooker') continue;
      if (!e.steaming && !e.steamDone && t >= TUNE.steamDelay) {
        e.steaming = true; activate(e);
        const c = center(e); noise(e, e.def.noise, c.x, c.z);
        emit({ kind: 'steam', id: e.id });
      }
      if (e.steaming && t >= TUNE.steamDelay + TUNE.steamTime) { e.steaming = false; e.steamDone = true; }
      if (!e.steaming) continue;
      const c = center(e);
      const targets = [...all.filter(m => m !== e)];
      for (const o of ents) if (o.pants && o.pants.pinned) targets.push(o.pants);
      for (const m of targets) {
        const area = WIND_AREA[m.type];
        if (!area) continue;
        const mc = m.body.translation();
        if (len2(mc.x - c.x, mc.z - c.z) > TUNE.steamRadius + .3 || mc.y > TUNE.steamTop + .4) continue;
        if (m.pinned) { const [fx, fz] = DIRS[m.parent.p.rot]; release(m, fx * .9, fz * .9, 3.2); continue; }
        m.body.applyImpulse({ x: 0, y: TUNE.steamForce * area * DT, z: 0 }, true);
      }
    }
    // 방송 파동
    for (const e of ents) {
      if (e.type !== 'speaker') continue;
      if (S.stage.broadcastAt && e.tag === 'goal' && t >= S.stage.broadcastAt) broadcast(e);
      while (e.pulses.length && e.pulses[0] <= t + 1e-9) {
        e.pulses.shift();
        noise(e, e.def.noise, e.p.x, e.p.z);
        wave(e, e.p.x, e.p.z, TUNE.waveRadius * (e.covered === 2 ? 0 : e.covered ? .5 : 1));
      }
    }
    // 뻥튀기 발판
    for (const e of ents) {
      if (e.type !== 'popper' || e.popped) continue;
      for (const m of all) {
        if (m.type === 'pants') continue;
        const c = m.body.translation();
        if (c.y < .7 && len2(c.x - e.pedal.x, c.z - e.pedal.z) < e.pedal.r + .12) { pop(e); break; }
      }
    }

    for (const e of ents) if (e.type === 'dog') dogStep(e, all);
    mosqStep();
    millStep();
    if (stage.ringAt != null && !S.rang && t + 1e-9 >= stage.ringAt) { // 12판 공중전화 벨
      S.rang = true; const ph = ents.find(e => e.type === 'phone');
      if (ph && !ph.offHook) { ph.ringing = true; noise(ph, TUNE.phoneRing, HALMAE_HEAD.x, HALMAE_HEAD.z, true); emit({ kind: 'ring', id: ph.id }); }
    }
    for (const e of ents) if (e.type === 'tiller') tillerStep(e);
    // 펌프 물줄기와 주전자
    for (const pump of S.buildings) {
      if (pump.type !== 'pump' || pump.pumping == null || t < pump.waterOn || t > pump.waterOff) continue;
      if (!pump.flowing) { pump.flowing = true; emit({ kind: 'water', id: pump.id, x: pump.water.x, z: pump.water.z, from: pump.spout }); }
      for (const e of ents) if (e.type === 'stove' && len2(e.p.x - pump.water.x, e.p.z - pump.water.z) < TUNE.waterRadius + .3) douse(e);
    }
    for (const e of ents) {
      if (e.type !== 'stove' || !stage.boilAt || e.whistled || e.doused || t < stage.boilAt) continue;
      e.whistled = true; S.whistled = true; activate(e);
      emit({ kind: 'whistle', id: e.id, covered: e.covered });
      noise(e, TUNE.whistleNoise, e.p.x, e.p.z, true);
    }

    // 8판: 놋주발이 소쿠리 위로 떨어지면 소쿠리가 받아요(깨지기 전에)
    if (stage.goal === 'sabotage' && stage.basket && !S.caught) {
      const g = ents.find(e => e.tag === 'goal' && e.type === 'bowl');
      if (g && !g.broken) {
        const c = g.body.translation(), v = g.body.linvel(), b = stage.basket;
        if (len2(c.x - b.x, c.z - b.z) < b.r && c.y < .5 && v.y < 0) {
          S.caught = t;
          g.body.setBodyType(RAPIER.RigidBodyType.Fixed, true);
          g.body.setTranslation({ x: c.x, y: .12, z: c.z }, true);
          noise(g, 3, c.x, c.z);
          emit({ kind: 'catch', id: g.id, x: c.x, z: c.z });
        }
      }
    }
    for (const m of all) prevVel.set(m, m.body.linvel());
    world.step(queue);
    S.t = +(t + DT).toFixed(6);

    queue.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      const a = byCollider.get(h1), b = byCollider.get(h2);
      const va = a && prevVel.get(a) || { x: 0, y: 0, z: 0 }, vb = b && prevVel.get(b) || { x: 0, y: 0, z: 0 };
      const speed = Math.sqrt((va.x - vb.x) ** 2 + (va.y - vb.y) ** 2 + (va.z - vb.z) ** 2);
      const n0 = events.length;
      // 고무신이 땅에 내려앉는 소리
      for (const [e, o] of [[a, b], [b, a]]) {
        if (e && e.type === 'gomusin' && e.airborne && o && (o.kind === 'ground' || o.kind === 'stone' || o.kind === 'bench')) {
          e.airborne = false;
          const c = e.body.translation(); noise(e, e.def.noise, c.x, c.z); emit({ kind: 'land', id: e.id });
        }
      }
      impact(a, b, speed);
      // 충돌 세기 소리: 규칙 소리(깡, 쿵 등)가 이미 났으면 그 이벤트에 세기만 붙이고, 아니면 재질끼리 부딪히는 소리를 따로 내보내요.
      let ruled = false;
      for (let k = n0; k < events.length; k++) if (SOUNDED.has(events[k].kind)) { events[k].speed = +speed.toFixed(2); ruled = true; }
      const mover = a && a.body ? a : b && b.body ? b : null;
      if (!ruled && speed >= TUNE.hitMin && mover && (hitCool.get(mover) ?? -1) <= S.t) {
        hitCool.set(mover, S.t + .08);
        const c = mover.body.translation();
        emit({ kind: 'hit', id: mover.id, a: matOf.get(h1), b: matOf.get(h2), speed: +speed.toFixed(2), x: c.x, y: c.y, z: c.z });
      }
    });

    // 엎어진 다라이: 뒤집혀 멈추면 아래(반지름 안)에 있는 소품의 소리를 완전히 막아요
    for (const d of ents) {
      if (d.type !== 'darai' || d.overturned) continue;
      const q = d.body.rotation(), up = 1 - 2 * (q.x * q.x + q.z * q.z); // 위쪽 축의 y 성분
      const v = d.body.linvel();
      if (up < -.7 && Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) < .2) {
        d.overturned = true; d.covered = 2;
        const c = d.body.translation();
        emit({ kind: 'overturn', id: d.id, x: c.x, z: c.z });
        for (const o of ents) {
          if (o === d || o.kind !== 'prop') continue;
          const oc = center(o);
          if (len2(oc.x - c.x, oc.z - c.z) < .45) { o.covered = 2; emit({ kind: 'cover', id: d.id, target: o.type, targetId: o.id, by: 'darai' }); }
        }
      }
    }
    for (const e of ents) if (e.cooldown > 0) e.cooldown -= DT;
    if (halmae.cooldown > 0) halmae.cooldown -= DT;
    if (S.t - S.lastNoise > TUNE.quietDelay) S.gauge = Math.max(0, S.gauge - TUNE.decay * DT);
    if (S.t < S.lullUntil) S.gauge = Math.max(0, S.gauge - TUNE.lullRate * DT); // 트로트 자장가
    if (S.melodyDone != null) S.gauge = Math.max(0, S.gauge - 25 * DT); // 악보를 다 채우면 할매가 스르르

    // 판정
    if (stage.goal === 'whisper' && !S.result) whisperStep(t);
    if (S.gauge >= 99.95 && !S.awake) {
      S.awake = true; emit({ kind: 'wake' });
      if (stage.goal === 'wake') finish(S.popped, S.popped ? 'woke' : 'woke-without-pop');
      else finish(false, 'woke');
    }
    if (!S.result) checkGoal();
  }

  function inEave(c) { return c.x > EAVE.minX && c.x < EAVE.maxX && c.z > EAVE.minZ && c.z < EAVE.maxZ; }
  function checkGoal() {
    const t = S.t;
    if (stage.budget != null && S.cost > stage.budget) { finish(false, 'budget'); return; }
    switch (stage.goal) {
      case 'basket': {
        const b = stage.basket;
        for (const e of ents) {
          const p = e.pants;
          if (!p || p.pinned) continue;
          const c = p.body.translation();
          const v = p.body.linvel();
          if (len2(c.x - b.x, c.z - b.z) < b.r && c.y < .75 && Math.hypot(v.x, v.y, v.z) < 1.2) { finish(true, 'goal'); return; }
        }
        break;
      }
      case 'stone': {
        const g = ents.find(e => e.tag === 'goal' && e.type === 'gomusin');
        const c = g.body.translation(), v = g.body.linvel();
        if (Math.abs(c.x - STONE.x) < STONE.hx && Math.abs(c.z - STONE.z) < STONE.hz + .05 && c.y > STONE.h && len2(v.x, v.z) + Math.abs(v.y) < .3) finish(true, 'goal');
        break;
      }
      case 'broadcast': {
        const sp = ents.find(e => e.tag === 'goal' && e.type === 'speaker');
        if (sp.broadcastEnd != null && t >= sp.broadcastEnd + 1.5) finish(true, 'goal');
        break;
      }
      case 'eave': {
        if (t >= stage.rainAt) {
          emit({ kind: 'rain' });
          const items = [];
          for (const e of ents) if (e.tag === 'goal') items.push(e.pants ? e.pants.body.translation() : e.body.translation());
          finish(items.every(inEave), items.every(inEave) ? 'goal' : 'rain');
          return;
        }
        break;
      }
      case 'find': { // 가락지가 바닥(또는 낮은 곳)에 떨어져 멈추면 성공
        if (S.ring && t > S.ringAt + .3) {
          const c = S.ring.body.translation(), v = S.ring.body.linvel();
          if (c.y < .5 && Math.hypot(v.x, v.y, v.z) < .6) { S.ringRest ??= t; if (t >= S.ringRest + .4) finish(true, 'goal'); } else S.ringRest = null;
        }
        break;
      }
      case 'melody': { // 악보 4칸을 다 채우고 1.5초 동안 할매가 안 깨면 성공
        if (S.melodyDone != null && t >= S.melodyDone + 1.5) finish(true, 'goal');
        break;
      }
      case 'sabotage': { // 놋주발이 소쿠리에 들어가고 0.5초 지나면 성공
        if (S.caught != null && t >= S.caught + .5) finish(true, 'goal');
        break;
      }
      case 'sort': { // 11판: 세 물건이 모두 제 그릇에 1초 머물면 성공. 엉뚱한 그릇은 한 번마다 벌점
        let all = true;
        for (const pr of stage.sort) {
          const g = ents.find(e => e.tag === pr.tag);
          const h = g && !g.broken ? holderOf(g) : null;
          g.inBasket = h === 'walker';
          if (!g.wrongs) g.wrongs = new Set(h ? [h] : []); // 처음부터 들어 있던 그릇은 벌점이 아니에요
          if (h && h !== pr.into && !g.wrongs.has(h)) { g.wrongs.add(h); const c = g.body.translation(); S.wrong++; noise(g, TUNE.wrongSort, HALMAE_HEAD.x, HALMAE_HEAD.z, true); emit({ kind: 'wrong-sort', id: g.id, into: h, x: c.x, z: c.z }); }
          if (h === pr.into && !g.sorted) { g.sorted = true; const c = g.body.translation(); emit({ kind: 'sorted', id: g.id, into: h, x: c.x, z: c.z }); }
          if (h !== pr.into) { all = false; if (g.sorted) g.sorted = false; }
        }
        if (all) { S.sortedAt ??= t; if (t >= S.sortedAt + TUNE.sortHold) finish(true, 'goal'); } else S.sortedAt = null;
        break;
      }
      case 'mask': { // 10판: 쌀자루가 파렛트 위에 0.5초 멈춰 있으면 성공
        const g = ents.find(e => e.tag === 'goal' && e.type === 'sack'), P = stage.pallet;
        const c = g.body.translation(), v = g.body.linvel();
        if (Math.abs(c.x - P.x) < P.hx && Math.abs(c.z - P.z) < P.hz && Math.hypot(v.x, v.y, v.z) < .15) { S.onPallet ??= t; if (t >= S.onPallet + .5) finish(true, 'goal'); }
        else S.onPallet = null;
        break;
      }
      case 'exit': { // 14판: 유모차가 아치 선을 넘고, 전화 수화기도 내려가 있으면 0.5초 뒤 성공
        const w = ents.find(e => e.type === 'walker' && e.tag === 'goal');
        const out = w && w.body.translation().z > stage.exitZ;
        if (out && !S.exitedAt) { S.exitedAt = t; emit({ kind: 'exit', id: w.id }); }
        if (out && S.offHookAt != null) { S.doneAt ??= t; if (t >= S.doneAt + .5) finish(true, 'goal'); } else S.doneAt = null;
        break;
      }
      case 'whisper': // 13판: 숫자를 다 들은 뒤 15초 안에 게이지가 30 아래로 내려가면 성공
        if (S.whispered != null && S.gauge < TUNE.whisperCalm) finish(true, 'goal');
        else if (S.whispered != null && t > S.whispered + TUNE.whisperWindow) finish(false, 'restless');
        break;
      case 'gam': { // 15·16판: 홍시가 소쿠리 안에 0.5초 멈춰 있으면 성공
        const g = ents.find(e => e.tag === 'goal' && e.type === 'gam'), b = stage.basket;
        if (!g || g.hanging) break;
        const c = g.body.translation(), v = g.body.linvel();
        if (len2(c.x - b.x, c.z - b.z) < b.r && c.y < .35 && Math.hypot(v.x, v.y, v.z) < .25) { S.inBasket ??= t; if (t >= S.inBasket + .5) finish(true, 'goal'); }
        else S.inBasket = null;
        break;
      }
      case 'phone': // 12판: 벨이 울리기 전에 수화기를 내리고 1초 지나면 성공
        if (S.offHookAt != null && t >= S.offHookAt + 1) finish(true, 'goal');
        break;
      case 'defuse': { // 주전자: 불을 끄면 1초 뒤 성공, 덮어서 버티면 다 울린 뒤 성공
        if (S.doused && !S.whistled) { S.dousedAt ??= t; if (t >= S.dousedAt + 1) finish(true, 'goal'); }
        else if (S.whistled && t >= stage.boilAt + TUNE.whistleTime) finish(true, 'goal');
        break;
      }
    }
    if (!S.result && t >= stage.limit) finish(false, 'timeout');
  }

  S.step = step;
  S.halmae = halmae;
  S.stats = () => ({
    maxGauge: S.maxGauge, rattles: S.rattles, chain: S.chain.length, cost: S.cost,
    chainTypes: [...new Set(S.chain)].sort(),
    chainAll: [...S.chain].sort(),
    order: [...S.chain],
    whistled: S.whistled,
    wrong: S.wrong,
    melodyBest: S.melody.best,
    hands: ents.filter(e => e.throwPower > 0).length,
    wacky: [...S.wacky],
    maskedSum: S.maskedSum, openNoise: S.openNoise,
    rigAll: ents.some(e => e.rig) && ents.filter(e => e.rig).every(e => e.active),
  });
  S.dispose = () => { queue.free(); world.free(); };
  return S;
}

// 별 3개 판정
export function starsFor(stage, result, stats, solvedSignatures) {
  if (!result.ok) return { stars: [], signature: null };
  const signature = stats.chainAll.join('+') + (stage.answer ? '@' + stage.answer : ''); // 7판은 정답 그릇이 다르면 다른 풀이예요 // 같은 소품을 몇 개 썼는지까지 비교해요
  const stars = [1];
  if (solvedSignatures.some(s => s !== signature)) stars.push(2);
  const s3 = stage.star3;
  if ((s3.kind === 'maxGauge' && stats.maxGauge < s3.below) ||
      (s3.kind === 'noRattle' && stats.rattles === 0) ||
      (s3.kind === 'chainTypes' && stats.chainTypes.length >= s3.count) ||
      (s3.kind === 'noWhistle' && !stats.whistled) ||
      (s3.kind === 'noWrong' && !stats.wrong) ||
      (s3.kind === 'rigAll' && stats.rigAll) ||
      (s3.kind === 'hands' && stats.hands <= s3.max) ||
      (s3.kind === 'cost' && stats.cost <= s3.max)) stars.push(3);
  return { stars, signature };
}
