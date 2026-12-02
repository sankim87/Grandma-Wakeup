// 스테이지마다 설계 의도를 보여 주는 정답 풀이예요. tools/check.mjs가 실제로 통과하는지 확인해요.
export const SOLUTIONS = {
  1: [
    { name: '비스듬한 바람 → 옆바람으로 감나무 비키기', props: [
      { type: 'fan', x: -2.2, z: -1.4, rot: 1, opt: 'on' },
      { type: 'fan', x: .5, z: .6, rot: 6, opt: 'on' }] },
    { name: '더 먼 비스듬한 바람', props: [
      { type: 'fan', x: -2.6, z: -1.4, rot: 1, opt: 'on' },
      { type: 'fan', x: 0, z: .6, rot: 6, opt: 'on' }] },
  ],
  2: [
    { name: '고무신 약하게 던지기 → 고정 고무신', props: [{ type: 'gomusin', x: 1.55, z: 1.8, rot: 4, throwPower: 1, throwAt: 0 }] },
    { name: '고무신 세게 던지기 → 장작 넘어 고정 고무신', props: [{ type: 'gomusin', x: -1.6, z: .45, rot: 2, throwPower: 3, throwAt: 0 }] },
  ],
  3: [
    { name: '옆바람 → 몸빼가 확성기를 덮음', props: [
      { type: 'mompe', x: .3, z: -1.0, rot: 2 },
      { type: 'fan', x: 1.5, z: -1.0, rot: 6, opt: 'on' }] },
    { name: '도시락 던지기 → 부딪히면 켜지는 선풍기 → 몸빼가 확성기를 덮음', props: [
      { type: 'mompe', x: .3, z: -1.0, rot: 2 },
      { type: 'fan', x: 1.5, z: -1.0, rot: 6, opt: 'bump' },
      { type: 'dosirak', x: 1.5, z: .3, rot: 4, throwPower: 2, throwAt: 2 }] },
  ],
  4: [
    { name: '밥솥 김 → 몸빼가 돌담을 넘음, 선풍기 → 다라이 → 고무신', props: [
      { type: 'cooker', x: -2.2, z: 1.0, rot: 0 },
      { type: 'fan', x: -2.8, z: 1.9, rot: 3, opt: 'on' },
      { type: 'fan', x: .6, z: 2.3, rot: 4, opt: 'on' }] },
    { name: '밥솥 김 → 몸빼, 도시락 세게 던지기 → 다라이 → 고무신', props: [
      { type: 'cooker', x: -2.2, z: 1.0, rot: 0 },
      { type: 'fan', x: -2.8, z: 1.9, rot: 3, opt: 'on' },
      { type: 'dosirak', x: .6, z: 1.2, rot: 4, throwPower: 3, throwAt: 0 }] },
  ],
  5: [
    { name: '선풍기 → 다라이 → 고무신 → 발판 (빠른 풀이)', props: [
      { type: 'fan', x: .1, z: 2.6, rot: 4, opt: 'on' },
      { type: 'darai', x: .1, z: 1.8, rot: 0 },
      { type: 'gomusin', x: .1, z: .9, rot: 4 },
      { type: 'speaker', x: -.9, z: 0, rot: 0 },
      { type: 'gomusin', x: -.5, z: -.3, rot: 6 }] },
    { name: '8종 전부: 밥솥 → 몸빼 → 선풍기 → 다라이 → 확성기 → 고무신·장독 → 뻥튀기', props: [
      { type: 'mompe', x: -1.3, z: 1.75, rot: 4 },
      { type: 'cooker', x: -1.3, z: 1.75, rot: 0 },
      { type: 'fan', x: -1.3, z: 1.0, rot: 6, opt: 'bump' },
      { type: 'darai', x: -2.1, z: 1.0, rot: 0 },
      { type: 'jangdok', x: -2.2, z: -1.2, rot: 0 },
      { type: 'gomusin', x: .1, z: 1.07, rot: 4 },
      { type: 'speaker', x: -3.6, z: 1.0, rot: 0 }] },
  ],
};
