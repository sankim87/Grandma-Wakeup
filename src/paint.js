// 22차 B안: 재질 질감 덧칠이에요. 그림 파일을 더 읽지 않고 재질 셰이더에 두 가지를 더해요.
// 1) 바닥 접촉 어둡게: 땅(높이 0)에 가까울수록 최대 50% 어두워져서 소품 밑동이 땅에 붙어 보여요.
// 2) 붓질 얼룩: 세계 좌표 노이즈로 밝기를 ±12% 흔들어서 면이 플라스틱처럼 매끈해 보이지 않게 해요.
// 바닥판(평면·원판)에는 접촉 어둡게를 넣지 않아요. 화질 '낮음'에서는 uniform 하나로 둘 다 꺼요(셰이더 다시 만들지 않음).
import * as THREE from 'three';

const AO_MIN = .5, AO_TOP = .45, PAINT = .12;
const uPaint = { value: 1 };
const done = new WeakSet();
const FLAT = new Set(['PlaneGeometry', 'CircleGeometry', 'RingGeometry']);

const NOISE = `
varying vec3 vPaintWP;
uniform float uPaint;
float pH3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float pN3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(pH3(i), pH3(i + vec3(1,0,0)), f.x), mix(pH3(i + vec3(0,1,0)), pH3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(pH3(i + vec3(0,0,1)), pH3(i + vec3(1,0,1)), f.x), mix(pH3(i + vec3(0,1,1)), pH3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

function patch(mat, ao) {
  done.add(mat);
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uPaint = uPaint;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaintWP;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  { vec4 pw = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    pw = instanceMatrix * pw;
  #endif
    vPaintWP = (modelMatrix * pw).xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { float a = pN3(vPaintWP * vec3(3., 9., 3.)), b = pN3(vPaintWP * 17.);
    float k = mix(${(1 - PAINT).toFixed(3)}, ${(1 + PAINT * .5).toFixed(3)}, a * .65 + b * .35);
    ${ao ? `k *= mix(${AO_MIN.toFixed(2)}, 1., smoothstep(0., ${AO_TOP.toFixed(2)}, vPaintWP.y));` : ''}
    diffuseColor.rgb *= mix(1., k, uPaint); }`);
  };
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|paint' + (ao ? 1 : 0);
  mat.needsUpdate = true;
}

// root 아래 아직 덧칠하지 않은 재질에 덧칠을 넣어요. 같은 재질은 한 번만 고쳐요.
export function paintTree(root) {
  root.traverse(m => {
    if (!m.isMesh || m.isSkinnedMesh || !m.material) return;
    const flat = FLAT.has(m.geometry?.type);
    for (const mat of [].concat(m.material)) {
      if (!mat.isMeshStandardMaterial || mat.transparent || done.has(mat)) continue;
      patch(mat, !flat);
    }
  });
}
export function setPaint(on) { uPaint.value = on ? 1 : 0; }
