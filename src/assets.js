// K-3D-Asset 저장소에서 에셋을 불러와요.
// 1) 로컬 개발: 서브모듈 ./k3d/ 를 써요 (git submodule update --init).
// 2) GitHub Pages: 서브모듈을 함께 배포했으면 ./k3d/, 아니면 같은 주소의 /K-3D-Asset/ 쇼케이스에서 바로 가져와요.
// 주소에 ?assets=<경로> 를 붙이면 원하는 위치를 강제로 쓸 수 있어요.
import { PROPS } from './defs.js';

let base = null;
export async function resolveAssetBase() {
  if (base) return base;
  const forced = new URLSearchParams(location.search).get('assets');
  const candidates = forced ? [forced.endsWith('/') ? forced : forced + '/'] : [new URL('../k3d/', import.meta.url).href, '/K-3D-Asset/'];
  for (const c of candidates) {
    try {
      const r = await fetch(new URL('characters/halmae/halmae.js', new URL(c, location.href)), { method: 'HEAD', cache: 'no-store' });
      if (r.ok) return (base = new URL(c, location.href).href);
    } catch { /* 다음 후보 */ }
  }
  throw new Error('3D 에셋을 찾지 못했어요. 서브모듈(k3d)을 받았는지 확인해 주세요.');
}

const modules = new Map();
export async function loadPropModule(type) {
  const def = PROPS[type];
  if (!modules.has(type)) modules.set(type, import(`${base}sets/country-yard/props/${def.asset}/${def.asset}.js`));
  return modules.get(type);
}
export async function createPropAsset(type) {
  const def = PROPS[type];
  const mod = await loadPropModule(type);
  return mod[def.fn]({ ...def.opts, idle: false });
}
export const assetBase = () => base;
export const thumbUrl = type => PROPS[type].proc ? new URL(`../img/props/${type}.webp`, import.meta.url).href : `${base}sets/country-yard/renders/${PROPS[type].asset}-model.webp`; // 게임에서 만든 소품(널뛰기 널)은 게임 저장소 그림을 써요
export const halmaeSheetUrl = () => `${base}characters/halmae/renders/halmae-turnaround.webp`;
export async function loadHalmaeModule() { return import(`${base}characters/halmae/halmae.js`); }
export async function loadHouseModule() { return import(`${base}sets/village-market/buildings/grandma-house/grandma-house.js`); }
export async function loadRoomEnvironment() { return import(`${base}sets/country-yard/vendor/RoomEnvironment.js`); }
