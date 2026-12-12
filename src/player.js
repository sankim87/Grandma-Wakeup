// 플레이어(소년) 연출이에요. 모델은 K-3D-Asset의 characters/skater(골목의 아이)를 써요.
// 소년은 그림에만 나와요. 물리(sim.js)에는 들어가지 않아서 같은 배치는 언제나 같은 결과예요.
// 1) 손 쓰는 순간: 예약 던지기·위에서 툭 직전에 그 물건 뒤에 나타나 던지거나 떨어뜨리고 사라져요.
// 2) 컷씬: 소년이 나오는 컷씬은 언제나 소년 등 뒤에서 비스듬히(어깨너머) 할매나 마당을 봐요(otsAim).
import * as THREE from 'three';
import { DIRS } from './defs.js';

export const BOY_HEIGHT = 1.3; // 할매(누운 키 약 1.5 m) 옆에서 초등학생처럼 보이는 키

// 자세: 스케이터 리그 채널(도). 리그 프리셋을 바탕으로 손 쓰는 동작을 덧붙였어요.
const P = {
  sneak: { torsoPitch: 14, neckPitch: -6, headPitch: -8, leftShoulderPitch: 18, rightShoulderPitch: 18, leftShoulderRaise: 18, rightShoulderRaise: 18, leftElbowBend: 70, rightElbowBend: 70, leftHipPitch: 22, rightHipPitch: -4, leftKneeBend: 34, rightKneeBend: 22, leftAnklePitch: 10, rightAnklePitch: 8 },
  windup: { torsoYaw: -24, torsoPitch: 4, headYaw: 18, rightShoulderPitch: -40, rightShoulderRaise: 70, rightElbowBend: 96, leftShoulderPitch: 40, leftShoulderRaise: 24, leftElbowBend: 30, leftHipPitch: 18, rightHipPitch: -10, leftKneeBend: 12, rightKneeBend: 6 },
  release: { torsoYaw: 20, torsoPitch: 16, headYaw: -6, headPitch: 4, rightShoulderPitch: 118, rightShoulderRaise: 18, rightElbowBend: 8, rightWristPitch: 20, leftShoulderPitch: -24, leftShoulderRaise: 20, leftElbowBend: 24, leftHipPitch: -6, rightHipPitch: 24, leftKneeBend: 4, rightKneeBend: 18 },
  hold: { torsoPitch: -4, headPitch: -18, neckPitch: -10, leftShoulderPitch: 132, rightShoulderPitch: 132, leftShoulderRaise: 8, rightShoulderRaise: 8, leftElbowBend: 22, rightElbowBend: 22, leftWristPitch: -20, rightWristPitch: -20, leftAnklePitch: -14, rightAnklePitch: -14 },
  letgo: { torsoPitch: 6, headPitch: 20, neckPitch: 10, leftShoulderPitch: 70, rightShoulderPitch: 70, leftShoulderRaise: 34, rightShoulderRaise: 34, leftElbowBend: 10, rightElbowBend: 10, leftWristPitch: 30, rightWristPitch: 30 },
  peek: { torsoPitch: 10, headPitch: 4, neckPitch: 4, leftShoulderPitch: 8, rightShoulderPitch: 52, rightShoulderRaise: 14, rightElbowBend: 120, rightWristPitch: -10, leftElbowBend: 20, leftHipPitch: 8, leftKneeBend: 10, rightKneeBend: 4 },
  cheer: { torsoPitch: -4, headPitch: -8, rightShoulderPitch: 40, rightShoulderRaise: 140, rightElbowBend: 60, leftShoulderPitch: 30, leftElbowBend: 100, leftShoulderRaise: 14 },
  flinch: { torsoPitch: -8, neckPitch: -12, headPitch: -10, leftShoulderRaise: 30, rightShoulderRaise: 30, leftShoulderPitch: 70, rightShoulderPitch: 70, leftElbowBend: 120, rightElbowBend: 120, leftHipPitch: -10, rightHipPitch: 14, rightKneeBend: 18 },
};

export async function createPlayer(scene, base, { puff } = {}) {
  let mod;
  try { mod = await import(`${base}characters/skater/skater.js`); } catch (err) { console.warn('소년 모델을 못 불러왔어요', err); return null; }
  const boy = await mod.createSkater({ height: BOY_HEIGHT, defaultPose: 'relaxed' });
  const root = new THREE.Group(); root.name = 'player-boy'; root.add(boy.root); root.visible = false; scene.add(root);
  const neutral = boy.rig.getNeutralPose();
  const relaxed = { ...neutral, ...mod.SKATER_POSES.relaxed };
  let t = 0, pop = 0, popDir = 0;
  function pose(name, immediate = false) {
    const p = P[name] ? { ...relaxed, ...P[name] } : { ...neutral, ...(mod.SKATER_POSES[name] || mod.SKATER_POSES.relaxed) };
    boy.rig.setPose(p, { immediate });
  }
  function placeAt(x, z, yaw) { root.position.set(x, 0, z); root.rotation.y = yaw; }
  function faceTo(x, z) { root.rotation.y = Math.atan2(x - root.position.x, z - root.position.z); }
  function show(on, fx = true) {
    if (on === root.visible && !pop) return;
    if (fx && puff) puff(root.position.x, .1, root.position.z, '#e7dcc4', 10, .9, .6);
    if (on && fx) { root.visible = true; pop = .18; popDir = 1; root.scale.setScalar(.2); }
    else if (on) { root.visible = true; pop = 0; popDir = 0; root.scale.setScalar(1); }
    else if (fx) { pop = .14; popDir = -1; }
    else { root.visible = false; pop = 0; popDir = 0; root.scale.setScalar(1); }
  }
  // ── 손 쓰는 순간 감독: 재생 시각(sim.t)을 따라가요 ──
  let acts = [], ai = 0;
  function planHands(items, dropHeight) {
    acts = [];
    for (const it of items) {
      const p = it.pl.throwPower | 0;
      if (!p || it.fixed) continue;
      const [dx, dz] = DIRS[it.pl.rot | 0];
      const drop = p === 4;
      // 던지기: 물건 0.42 m 뒤에서 보는 쪽으로. 툭: 들어 올린 물건 0.3 m 뒤에서 팔을 뻗어요.
      const back = drop ? .34 : .42;
      acts.push({ at: +it.pl.throwAt || 0, drop, x: it.pl.x - dx * back, z: it.pl.z - dz * back, yaw: Math.atan2(dx, dz), item: it, h: dropHeight });
    }
    acts.sort((a, b) => a.at - b.at); ai = 0; cur = null;
    show(false, false);
    // 0초 가까이 손을 쓰면 재생 전부터 서 있어요
    if (acts[0] && acts[0].at < .75) { startAct(acts[0], true); ai = 1; }
  }
  let cur = null;
  function startAct(a, instant) {
    cur = { a, phase: 'ready' };
    placeAt(a.x, a.z, a.yaw); show(true, !instant); pose(a.drop ? 'hold' : 'windup', instant);
  }
  function tickHands(simT) {
    if (ai < acts.length && simT >= acts[ai].at - .75 && (!cur || cur.phase === 'gone' || simT >= cur.a.at + .5)) startAct(acts[ai++]);
    if (!cur) return;
    const { a } = cur;
    if (cur.phase === 'ready' && simT >= a.at) { cur.phase = 'act'; pose(a.drop ? 'letgo' : 'release'); }
    if (cur.phase === 'act' && simT >= a.at + .55) { cur.phase = 'back'; pose(a.drop ? 'peek' : 'relaxed'); }
    if (cur.phase === 'back' && simT >= a.at + 1.1) { cur.phase = 'gone'; if (!(ai < acts.length && acts[ai].at - simT < .9)) show(false); }
  }
  function stopHands() { acts = []; cur = null; show(false, false); }
  // 들고 있는 물건이 손 높이에 있게, 툭 떨어뜨리기 전까지 손 사이에 둬요(그림만).
  function update(dt) {
    t += dt;
    if (pop > 0) {
      pop = Math.max(0, pop - dt);
      const k = 1 - pop / (popDir > 0 ? .18 : .14);
      root.scale.setScalar(popDir > 0 ? .2 + .8 * (1 - (1 - k) ** 3) : 1 - .8 * k);
      if (pop === 0) { root.scale.setScalar(1); if (popDir < 0) root.visible = false; }
    }
    if (root.visible) boy.update(t);
  }
  const head = new THREE.Vector3();
  function headPos(out = head) { return out.set(root.position.x, BOY_HEIGHT * .92, root.position.z); }
  return { root, pose, placeAt, faceTo, show, planHands, tickHands, stopHands, update, headPos, get visible() { return root.visible; } };
}

// ── 어깨너머(OTS) 컷씬 카메라 ──
// 소년 뒤 back m, 오른쪽 side m, 어깨 위 lift m에서, 소년 머리와 목표 사이(목표 쪽 72%)를 봐요.
// 소년은 화면 왼쪽 앞에 등이 보이게, 목표(할매)는 오른쪽 안쪽에 비스듬히 보여요.
const _b = new THREE.Vector3(), _r = new THREE.Vector3(), _l = new THREE.Vector3();
export function otsAim(cam, boyPos, target, { back = 1.7, side = .62, lift = .42, mix = .7, drift = 0, aspect = 16 / 9 } = {}) {
  _b.set(boyPos.x - target.x, 0, boyPos.z - target.z);
  if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1); else _b.normalize(); // 목표 → 소년 쪽(소년 등 뒤)
  _r.set(_b.z, 0, -_b.x); // 소년이 보는 쪽 기준 오른쪽
  const shoulder = BOY_HEIGHT * .82;
  cam.position.set(boyPos.x, shoulder + lift, boyPos.z).addScaledVector(_b, back - drift).addScaledVector(_r, side);
  _l.set(boyPos.x, BOY_HEIGHT * .8, boyPos.z).lerp(target, mix);
  cam.lookAt(_l);
  cam.aspect = aspect; cam.updateProjectionMatrix();
}
