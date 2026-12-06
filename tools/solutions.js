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
    { name: '기상천외: 고무신을 누렁이 앞에 던짐 → 누렁이가 물어서 고정 고무신에 던짐 → 댓돌', wacky: 'fetch', props: [
      { type: 'dog', x: -.73, z: -1.37, rot: 1 },
      { type: 'gomusin', x: .05, z: 2.35, rot: 4, throwPower: 3, throwAt: 0 }] },
  ],
  3: [
    { name: '옆바람 → 몸빼가 확성기를 덮음', props: [
      { type: 'mompe', x: .3, z: -1.0, rot: 2 },
      { type: 'fan', x: 1.5, z: -1.0, rot: 6, opt: 'on' }] },
    { name: '도시락 던지기 → 부딪히면 켜지는 선풍기 → 몸빼가 확성기를 덮음', props: [
      { type: 'mompe', x: .3, z: -1.0, rot: 2 },
      { type: 'fan', x: 1.5, z: -1.0, rot: 6, opt: 'bump' },
      { type: 'dosirak', x: 1.5, z: .3, rot: 4, throwPower: 2, throwAt: 2 }] },
    { name: '기상천외: 몸빼로 확성기 덮기 + 빈 장독 3개가 방송에 맞춰 "우웅~" 화음', wacky: 'harmony', props: [
      { type: 'mompe', x: .3, z: -1.0, rot: 2 },
      { type: 'fan', x: 1.5, z: -1.0, rot: 6, opt: 'on' },
      { type: 'jangdok', x: -2.3, z: -1.3, rot: 0, opt: 'empty' },
      { type: 'jangdok', x: -1.9, z: .1, rot: 0, opt: 'empty' },
      { type: 'jangdok', x: .6, z: .2, rot: 0, opt: 'empty' }] },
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
    { name: '기상천외: 첫 풀이 + 선풍기 한 대로 할매 귀 옆 모기 쫓기', wacky: 'shoo', props: [
      { type: 'cooker', x: -2.2, z: 1.0, rot: 0 },
      { type: 'fan', x: -2.8, z: 1.9, rot: 3, opt: 'on' },
      { type: 'fan', x: .6, z: 2.3, rot: 4, opt: 'on' },
      { type: 'fan', x: 2.6, z: 1.6, rot: 4, opt: 'on' }] },
  ],
  5: [
    { name: '선풍기 → 다라이 → 고무신 → 발판 (빠른 풀이)', props: [
      { type: 'fan', x: .1, z: 2.4, rot: 4, opt: 'on' },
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
  6: [
    { name: '도시락 약하게 던지기 → 호족반이 튕김 → 펌프 손잡이 → 물로 불 끄기', props: [
      { type: 'hojokban', x: -3.4, z: -.4, rot: 4 },
      { type: 'dosirak', x: -3.4, z: .9, rot: 4, throwPower: 1, throwAt: 0 }] },
    { name: '선풍기 → 다라이 → 호족반이 튕김 → 펌프 손잡이 (손 안 씀)', props: [
      { type: 'hojokban', x: -3.25, z: -.5, rot: 4 },
      { type: 'darai', x: -3.25, z: .4, rot: 0 },
      { type: 'fan', x: -3.25, z: 1.6, rot: 4, opt: 'on' }] },
    { name: '선풍기 두 대로 몸빼를 장작 옆으로 돌려 주전자 덮기 (소리 절반)', props: [
      { type: 'fan', x: -2.7, z: 1.8, rot: 3, opt: 'on' },
      { type: 'fan', x: -2.0, z: -.8, rot: 2, opt: 'on' }] },
    { name: '놋주발을 호족반 위에 올리고 도시락으로 상을 침 → 시소처럼 놋주발이 튐 → 펌프 손잡이 (쌓기)', props: [
      { type: 'hojokban', x: -3.4, z: -.45, rot: 4 },
      { type: 'bowl', x: -3.4, z: -.45, y: .34, rot: 0 },
      { type: 'dosirak', x: -1.6, z: -.45, rot: 6, throwPower: 1, throwAt: 0 }] },
  ],
  7: [
    { name: '정답 자개함: 도시락 약하게 던지기 → 자개함 뚜껑', answer: 'najeon', props: [
      { type: 'dosirak', x: -2.4, z: 1.6, rot: 4, throwPower: 1, throwAt: 0 }] },
    { name: '정답 자개함: 선풍기 → 다라이 → 자개함 (손 안 씀)', answer: 'najeon', props: [
      { type: 'fan', x: -2.4, z: 2.4, rot: 4, opt: 'on' },
      { type: 'darai', x: -2.4, z: 1.3, rot: 0 }] },
    { name: '정답 쌀통: 고무신 약하게 던지기 → 파란 레버 → 쌀', answer: 'ricebox', props: [
      { type: 'gomusin', x: -.6, z: .3, rot: 4, throwPower: 1, throwAt: 0 }] },
    { name: '정답 장독: 도시락 약하게 던지기 → 장독 뚜껑 들썩', answer: 'jangdok', props: [
      { type: 'dosirak', x: -3.4, z: .2, rot: 4, throwPower: 1, throwAt: 0 }] },
  ],
  8: [
    { name: '리어카를 45도 돌리기(손잡이 끝 놋주발도 함께) → 놋주발이 소쿠리로', fix: { 3: { rot: 1 }, 4: { x: .561, z: 1.461 } }, props: [] },
    { name: '놋주발이 떨어지는 길에 호족반 놓기 → 놋주발이 튕겨 소쿠리로', props: [
      { type: 'hojokban', x: 1.9, z: .4, rot: 0 }] },
  ],
  9: [
    { name: '손 1번: 도시락 깡 → 선풍기·다라이로 자전거 따르릉·쓰러짐 → 말통이 놋주발을 담에 쨍 → 말통이 TV 트로트', props: [
      { type: 'dosirak', x: -3.6, z: 2.9, rot: 4, throwPower: 1, throwAt: 0 },
      { type: 'fan', x: -2.6, z: 3.4, rot: 4, opt: 'on' },
      { type: 'darai', x: -2.6, z: 2.4, rot: 0 },
      { type: 'tv', x: -1.1, z: -.1, rot: 0, opt: 'trot' },
      { type: 'bowl', x: -3.8, z: 0, rot: 0 }] },
    { name: '손 2번: 도시락 깡 → 자전거 따르릉 → 놋주발을 돌담에 세게 던져 쨍 → 말통이 TV 트로트', props: [
      { type: 'dosirak', x: -3.6, z: 2.9, rot: 4, throwPower: 1, throwAt: 0 },
      { type: 'fan', x: -2.6, z: 2.6, rot: 4, opt: 'on' },
      { type: 'darai', x: -2.6, z: 1.6, rot: 0 },
      { type: 'tv', x: -1.2, z: 0, rot: 0, opt: 'trot' },
      { type: 'bowl', x: -.4, z: 1.2, rot: 0, throwPower: 3, throwAt: 1 }] },
  ],
  10: [
    { name: '손 0번: 쿵더쿵에 맞춰 고무신이 뛰어 경운기 시동 → 쌀자루를 파렛트로', props: [
      { type: 'gomusin', x: -.5, z: 2.3, rot: 4 }] },
    { name: '손 1번: 8초에 도시락을 경운기에 던져 시동 → 쌀자루를 파렛트로', props: [
      { type: 'dosirak', x: 1.3, z: .9, rot: 6, throwPower: 1, throwAt: 8 }] },
  ],
  11: [
    { name: '손 1번: 도시락을 유모차에 던짐 → 유모차가 고무신을 차고 좌판에 쾅 → 김치는 다라이로, 감은 장바구니로', props: [
      { type: 'dosirak', x: 1.0, z: 1.2, rot: 6, throwPower: 2, throwAt: 0 },
      { type: 'darai', x: -3.9, z: 1.2, rot: 0 }] },
    { name: '손 0번: 센 선풍기가 다라이를 밀어 유모차를 깨움 → 같은 연쇄', props: [
      { type: 'fan', x: 2.2, z: 1.2, rot: 6, opt: 'on', power: 3 },
      { type: 'darai', x: .8, z: 1.2, rot: 0 },
      { type: 'darai', x: -3.9, z: 1.2, rot: 0 }] },
  ],
  12: [
    { name: '6냥: 선풍기(3) → 다라이(2) → 고무신(1)이 깡충 뛰어 부스를 침', props: [
      { type: 'fan', x: 0, z: -.4, rot: 6, opt: 'on', power: 3 },
      { type: 'darai', x: -1, z: -.4, rot: 0 },
      { type: 'gomusin', x: -1.9, z: -.8, rot: 6 }] },
    { name: '1냥: 도시락을 세게 던져 사과 상자를 넘겨 부스를 맞힘', props: [
      { type: 'dosirak', x: -.3, z: -1.4, rot: 6, throwPower: 3, throwAt: 0 }] },
  ],
  13: [
    { name: '손 2번: 도시락을 뻥튀기 발판에 던져 "뻥!"(게이지 64) → 숫자 3개 → 5초에 고무신으로 TV 트로트', props: [
      { type: 'popper', x: .5, z: 1.6, rot: 0 },
      { type: 'dosirak', x: .2, z: 3.92, rot: 4, throwPower: 1, throwAt: 0 },
      { type: 'gomusin', x: -1.2, z: .6, rot: 4, throwPower: 1, throwAt: 5 }] },
    { name: '손 1번: 발판 위 고무신으로 0초에 "뻥!" → 숫자 3개 → 4초에 도시락으로 TV 트로트', props: [
      { type: 'popper', x: 0, z: .6, rot: 0 },
      { type: 'gomusin', x: -.3, z: 1.42, rot: 0 },
      { type: 'dosirak', x: -1.2, z: .6, rot: 4, throwPower: 1, throwAt: 4 }] },
  ],
  15: [
    { name: '놋주발을 떨굼 자리에 툭 → 널이 고무신을 날려 홍시를 맞힘', props: [
      { type: 'lever', x: .05, z: 0, rot: 6, opt: 'mid' },
      { type: 'gomusin', x: -.55, z: 0, y: .33, rot: 6 },
      { type: 'bowl', x: .65, z: 0, rot: 6, throwPower: 4, throwAt: 0 }] },
    { name: '가벼운 도시락을 툭 → 널을 홍시 쪽으로 0.1 m 더 붙여서 맞힘', props: [
      { type: 'lever', x: -.05, z: 0, rot: 6, opt: 'mid' },
      { type: 'gomusin', x: -.65, z: 0, y: .33, rot: 6 },
      { type: 'dosirak', x: .55, z: 0, rot: 6, throwPower: 4, throwAt: 0 }] },
  ],
  16: [
    { name: '바람이 불어오는 쪽으로 0.4 m 옮겨 쏘기: 도시락 툭 → 고무신이 돌담을 넘고 바람에 휘어 홍시를 맞힘', props: [
      { type: 'lever', x: .1, z: .9, rot: 6, opt: 'mid' },
      { type: 'gomusin', x: -.5, z: .9, y: .33, rot: 6 },
      { type: 'dosirak', x: .7, z: .9, rot: 6, throwPower: 4, throwAt: 0 }] },
    { name: '김치를 툭(무거움) → 더 빠른 고무신은 바람에 덜 휘어서 0.3 m만 옮겨도 맞힘', props: [
      { type: 'lever', x: .2, z: 1.0, rot: 6, opt: 'mid' },
      { type: 'gomusin', x: -.4, z: 1.0, y: .33, rot: 6 },
      { type: 'kimchi', x: .8, z: 1.0, rot: 6, throwPower: 4, throwAt: 0 }] },
  ],
  14: [
    { name: '손 1번: 선풍기·다라이로 유모차를 좌판 옆으로 밀고 → 도시락으로 깨우면 내달려 아치 선을 넘고 부스를 쳐서 수화기를 내림', props: [
      { type: 'fan', x: -4.2, z: -.4, rot: 2, opt: 'on', power: 2 },
      { type: 'darai', x: -3.4, z: -.4, rot: 0 },
      { type: 'dosirak', x: -1, z: -1.9, rot: 0, throwPower: 1, throwAt: 3 }] },
    { name: '손 2번: 8초 쿵더쿵에 맞춰 경운기로 유모차를 옆으로 밀고 → 고무신으로 깨워 내보냄', props: [
      { type: 'tiller', x: -3.7, z: -.4, rot: 2 },
      { type: 'dosirak', x: -3.7, z: -1.9, rot: 0, throwPower: 1, throwAt: 8 },
      { type: 'gomusin', x: -1.4, z: -1.9, rot: 0, throwPower: 1, throwAt: 9.5 }] },
  ],
};
