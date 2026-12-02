// 스테이지마다 설계 의도를 보여 주는 정답 풀이예요. tools/check.mjs가 실제로 통과하는지 확인해요.
export const SOLUTIONS = {
  1: [
    { name: '선풍기로 몸빼를 소쿠리에', props: [{ type: 'fan', x: -1.6, z: -1.4, rot: 0, opt: 'on' }] },
    { name: '먼 선풍기', props: [{ type: 'fan', x: -1.6, z: -1.9, rot: 0, opt: 'on' }] },
  ],
  2: [
    { name: '선풍기 → 다라이 → 고무신', props: [{ type: 'fan', x: -1.1, z: .45, rot: 2, opt: 'on' }] },
  ],
  3: [
    { name: '선풍기 → 몸빼가 확성기를 덮음', props: [
      { type: 'mompe', x: -.6, z: .7, rot: 0 },
      { type: 'fan', x: -.6, z: 2.0, rot: 4, opt: 'on' }] },
  ],
  4: [
    { name: '선풍기 두 대', props: [
      { type: 'fan', x: -2.2, z: 2.0, rot: 4, opt: 'on' },
      { type: 'fan', x: .6, z: 2.3, rot: 4, opt: 'on' }] },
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
