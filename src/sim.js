// 게임 규칙과 물리 시뮬레이션이에요. 화면 그리기와 완전히 분리되어 있어서,
// 같은 배치를 넣으면 언제나 같은 결과가 나와요 (Rapier 결정론 빌드 + 고정 시간 간격 1/60초).
import RAPIER from '../vendor/rapier/rapier.mjs';
import { PROPS, DIRS, TUNE } from './defs.js';
import { YARD, PYEONGSANG, HALMAE_HEAD, STONE, EAVE } from './stages.js';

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
const WIND_AREA = { pants: TUNE.pantsArea, darai: 1, gomusin: .1 };
const len2 = (x, z) => Math.sqrt(x * x + z * z);

export function createSim(stage, placements) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = DT;
  const queue = new RAPIER.EventQueue(true);
  const byCollider = new Map();
  const ents = [];
  const events = [];
  const S = {
    t: 0, gauge: 0, maxGauge: 0, lastNoise: -99, awake: false, broken: false, popped: false,
    rattles: 0, chain: [], result: null, events, ents, world, stage,
  };
  const emit = e => events.push({ t: S.t, ...e });
  const EV = RAPIER.ActiveEvents.COLLISION_EVENTS;

  function collider(desc, body, ent) {
    const c = world.createCollider(desc.setActiveEvents(EV), body);
    byCollider.set(c.handle, ent);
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
  collider(RAPIER.ColliderDesc.cuboid(8, .1, 8).setTranslation(0, -.1, 0).setFriction(.8), gb, ground);
  const wall = { kind: 'wall' };
  const wb = fixed(wall, 0, 0, 0);
  collider(RAPIER.ColliderDesc.cuboid(6, 2, .2).setTranslation(0, 2, EAVE.minZ - .2), wb, wall);
  collider(RAPIER.ColliderDesc.cuboid(.2, 2, 4).setTranslation(YARD.minX - .5, 2, .8), wb, wall);
  collider(RAPIER.ColliderDesc.cuboid(.2, 2, 4).setTranslation(YARD.maxX + .5, 2, .8), wb, wall);
  collider(RAPIER.ColliderDesc.cuboid(6, 2, .2).setTranslation(0, 2, YARD.maxZ + .6), wb, wall);
  const bench = { kind: 'bench' };
  collider(RAPIER.ColliderDesc.cuboid(PYEONGSANG.hx, PYEONGSANG.h / 2, PYEONGSANG.hz).setTranslation(PYEONGSANG.x, PYEONGSANG.h / 2, PYEONGSANG.z).setFriction(.8), fixed(bench, 0, 0, 0), bench);
  const halmae = { kind: 'halmae', type: 'halmae', covered: 0, cooldown: 0 };
  collider(RAPIER.ColliderDesc.cuboid(.75, .14, .3).setTranslation(HALMAE_HEAD.x + .65, PYEONGSANG.h + .14, HALMAE_HEAD.z), fixed(halmae, 0, 0, 0), halmae);
  const stone = { kind: 'stone' };
  collider(RAPIER.ColliderDesc.cuboid(STONE.hx, STONE.h / 2, STONE.hz).setTranslation(STONE.x, STONE.h / 2, STONE.z).setFriction(.9), fixed(stone, 0, 0, 0), stone);
  if (stage.basket) {
    const basket = { kind: 'basket' };
    collider(RAPIER.ColliderDesc.cylinder(.03, stage.basket.r).setTranslation(stage.basket.x, .03, stage.basket.z), fixed(basket, 0, 0, 0), basket);
  }

  // 고정 장애물 (감나무, 장작더미, 돌담)
  const obstacles = (stage.obstacles || []).map(o => ({ ...o, ...obstacleRect(o) }));
  for (const o of obstacles) {
    const ent = { kind: 'obstacle', type: o.kind };
    const b = fixed(ent, o.x, 0, o.z);
    if (o.kind === 'tree') collider(RAPIER.ColliderDesc.cylinder(o.h / 2, o.r).setTranslation(0, o.h / 2, 0), b, ent);
    else collider(RAPIER.ColliderDesc.cuboid(o.hx, o.h / 2, o.hz).setTranslation(0, o.h / 2, 0).setFriction(.7), b, ent);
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
  placements.forEach((p, i) => {
    const def = PROPS[p.type];
    const e = { id: i, kind: 'prop', type: p.type, p, def, covered: 0, cooldown: 0, active: false, tag: p.tag, fixedProp: !!p.fixed,
      throwPower: def.throwable ? (p.throwPower | 0) : 0, throwAt: +p.throwAt || 0 };
    const q = quatOf(p.rot);
    switch (p.type) {
      case 'fan': {
        e.body = dynamic(e, p.x, 0, p.z, p.rot, .5);
        collider(RAPIER.ColliderDesc.cuboid(.24, .5, .24).setTranslation(0, .5, 0).setMass(5).setFriction(.9), e.body, e);
        e.mode = p.opt === 'bump' ? 'bump' : p.opt === 'swing' ? 'swing' : 'on';
        e.dir = DIRS[p.rot]; e.swing = 0;
        break;
      }
      case 'mompe': {
        const b = fixed(e, p.x, 0, p.z, p.rot);
        for (const lx of [-.79, .79]) collider(RAPIER.ColliderDesc.cylinder(.8, .05).setTranslation(lx, .8, 0), b, e);
        const pants = { id: i, kind: 'pants', type: 'pants', parent: e, pinned: true, exposure: 0, stuck: null };
        pants.body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, .75, p.z).setRotation(q)
          .setLinearDamping(1.1).setAngularDamping(2.5).setCanSleep(false));
        collider(RAPIER.ColliderDesc.cuboid(.36, .5, .07).setMass(.3).setFriction(.6).setRestitution(0), pants.body, pants);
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
        e.body = dynamic(e, p.x, .1, p.z, p.rot, .1);
        collider(RAPIER.ColliderDesc.cuboid(.18, .065, .25).setTranslation(0, -.035, 0).setMass(.3).setFriction(.8), e.body, e);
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
        collider(RAPIER.ColliderDesc.cylinder(.15, .4).setTranslation(0, -.01, 0).setMass(1.5).setFriction(.15).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(.2), e.body, e);
        break;
      }
      case 'jangdok': {
        const b = fixed(e, p.x, 0, p.z, p.rot);
        collider(RAPIER.ColliderDesc.cuboid(.79, .42, .59).setTranslation(.04, .42, .01), b, e);
        break;
      }
      case 'dosirak': {
        e.body = dynamic(e, p.x, .09, p.z, p.rot, .1, FREE.dosirak);
        collider(RAPIER.ColliderDesc.cuboid(.17, .08, .12).setTranslation(0, -.01, 0).setMass(.5).setFriction(.6).setRestitution(.25), e.body, e);
        break;
      }
      case 'bowl': {
        e.body = dynamic(e, p.x, .1, p.z, p.rot, .1, FREE.bowl);
        collider(RAPIER.ColliderDesc.cuboid(.2, .09, .2).setTranslation(0, -.01, 0).setMass(.6).setFriction(.6), e.body, e);
        break;
      }
      case 'cooker': {
        e.body = dynamic(e, p.x, 0, p.z, p.rot, .5, FREE.cooker);
        collider(RAPIER.ColliderDesc.cuboid(.2, .2, .17).setTranslation(0, .2, 0).setMass(3).setFriction(.9), e.body, e);
        break;
      }
    }
    ents.push(e);
  });
  const movers = () => {
    const out = [];
    for (const e of ents) {
      if (e.body && !e.broken) out.push(e);
      if (e.pants && !e.pants.pinned && !e.pants.stuck) out.push(e.pants);
    }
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
  function noise(src, amount, x, z) {
    if (S.result) return;
    let cover = src && src.covered === 2 ? 0 : src && src.covered ? .5 : 1; // 2 = 엎어진 다라이 안
    if (blocked(x, z, HALMAE_HEAD.x, HALMAE_HEAD.z, null, ['wall'])) cover *= TUNE.wallMuffle; // 돌담 너머 소리는 줄어요
    const d = len2(x - HALMAE_HEAD.x, z - HALMAE_HEAD.z);
    const f = d <= TUNE.noiseNear ? 1 : d >= TUNE.noiseFar ? TUNE.noiseFarFactor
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
    noise(e, e.def.noise, c.x, c.z);
    emit({ kind: 'fan', id: e.id });
  }
  function hop(e) {
    if (e.cooldown > 0 || S.result) return;
    const v = e.body.linvel();
    if (Math.abs(v.y) > .4) return;
    const [dx, dz] = DIRS[e.p.rot];
    e.body.setLinvel({ x: dx * TUNE.hopForward, y: TUNE.hopUp, z: dz * TUNE.hopForward }, true);
    e.cooldown = TUNE.hopCooldown; e.hops++; e.airborne = true;
    activate(e);
    emit({ kind: 'hop', id: e.id });
  }
  function rattle(e) {
    if (e.cooldown > 0 || e.broken) return;
    e.cooldown = 1; S.rattles++;
    activate(e);
    noise(e, e.def.noise, e.p.x, e.p.z);
    emit({ kind: 'rattle', id: e.id });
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
    }
  }
  function finish(ok, reason) {
    if (S.result) return;
    S.result = { ok, reason, t: S.t };
    emit({ kind: 'end', ok, reason });
  }

  function impact(a, b, speed) {
    for (const [e, o] of [[a, b], [b, a]]) {
      if (!e || e.kind === 'ground' || e.kind === 'wall') continue;
      if (e.type === 'pants') {
        if (o && o.type === 'fan' && o.mode === 'bump') turnOnFan(o); // 몸빼가 스위치를 눌러요
        if (o && (o.kind === 'prop' && o.type !== 'mompe' || o.kind === 'halmae')) stick(e, o);
        continue;
      }
      if (o && o.type === 'pants') continue; // 몸빼는 부드러워서 다른 소품을 깨우지 않아요
      if (speed < TUNE.impactMin) continue;
      switch (e.type) {
        case 'fan': if (e.mode === 'bump') turnOnFan(e); break;
        case 'speaker': broadcast(e); break;
        case 'gomusin': if (o && o.kind !== 'ground' && o.kind !== 'stone') hop(e); break;
        case 'darai':
          if (e.cooldown <= 0) { e.cooldown = .5; activate(e); const c = center(e); noise(e, e.def.noise, c.x, c.z); emit({ kind: 'thud', id: e.id }); }
          break;
        case 'jangdok': if (speed >= TUNE.jangdokBreak) breakJar(e); else rattle(e); break;
        case 'dosirak':
          if (speed >= TUNE.clangMin && e.cooldown <= 0) { e.cooldown = .4; activate(e); const c = center(e); noise(e, e.def.noise, c.x, c.z); emit({ kind: 'clang', id: e.id }); }
          break;
        case 'bowl':
          if (speed >= TUNE.shatterMin && !e.broken) {
            e.broken = true; activate(e); const c = center(e);
            noise(e, e.def.noise, c.x, c.z); emit({ kind: 'shatter', id: e.id, x: c.x, z: c.z });
            e.body.setEnabled(false);
          }
          break;
        case 'halmae':
          if (e.cooldown <= 0) { e.cooldown = 1; noise(e, 25, HALMAE_HEAD.x, HALMAE_HEAD.z); emit({ kind: 'bump-halmae' }); }
          break;
      }
    }
  }

  const prevVel = new Map();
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
        if (d > TUNE.windRange || d < .05 || c.y > TUNE.windTop) continue;
        if ((rx * dx + rz * dz) / d < TUNE.windCos) continue;
        if (blocked(ox, oz, c.x, c.z, c.y)) continue; // 장애물 뒤로는 바람이 안 가요
        if (m.pinned) {
          m.exposure += DT;
          if (m.exposure >= TUNE.releaseExposure) release(m, dx * 2.2, dz * 2.2, 1.6);
          continue;
        }
        const F = TUNE.windForce * area * (1 - .5 * d / TUNE.windRange);
        const lift = m.type === 'pants' ? .45 : 0;
        m.body.applyImpulse({ x: dx * F * DT, y: F * lift * DT, z: dz * F * DT }, true);
        if (m.type === 'darai' && m.body.linvel && len2(m.body.linvel().x, m.body.linvel().z) > .5) activate(m);
      }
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

    for (const m of all) prevVel.set(m, m.body.linvel());
    world.step(queue);
    S.t = +(t + DT).toFixed(6);

    queue.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      const a = byCollider.get(h1), b = byCollider.get(h2);
      const va = a && prevVel.get(a) || { x: 0, y: 0, z: 0 }, vb = b && prevVel.get(b) || { x: 0, y: 0, z: 0 };
      const speed = Math.sqrt((va.x - vb.x) ** 2 + (va.y - vb.y) ** 2 + (va.z - vb.z) ** 2);
      // 고무신이 땅에 내려앉는 소리
      for (const [e, o] of [[a, b], [b, a]]) {
        if (e && e.type === 'gomusin' && e.airborne && o && (o.kind === 'ground' || o.kind === 'stone' || o.kind === 'bench')) {
          e.airborne = false;
          const c = e.body.translation(); noise(e, e.def.noise, c.x, c.z); emit({ kind: 'land', id: e.id });
        }
      }
      impact(a, b, speed);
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

    // 판정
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
    }
    if (!S.result && t >= stage.limit) finish(false, 'timeout');
  }

  S.step = step;
  S.halmae = halmae;
  S.stats = () => ({
    maxGauge: S.maxGauge, rattles: S.rattles, chain: S.chain.length,
    chainTypes: [...new Set(S.chain)].sort(),
    chainAll: [...S.chain].sort(),
    order: [...S.chain],
  });
  S.dispose = () => { queue.free(); world.free(); };
  return S;
}

// 별 3개 판정
export function starsFor(stage, result, stats, solvedSignatures) {
  if (!result.ok) return { stars: [], signature: null };
  const signature = stats.chainAll.join('+'); // 같은 소품을 몇 개 썼는지까지 비교해요
  const stars = [1];
  if (solvedSignatures.some(s => s !== signature)) stars.push(2);
  const s3 = stage.star3;
  if ((s3.kind === 'maxGauge' && stats.maxGauge < s3.below) ||
      (s3.kind === 'noRattle' && stats.rattles === 0) ||
      (s3.kind === 'chainTypes' && stats.chainTypes.length >= s3.count)) stars.push(3);
  return { stars, signature };
}
