// 소품 8종의 게임 규칙 수치예요. 기획안 4장 "소품 8종 반응표"의 첫 조율값을 따르고,
// 물리 테스트로 맞춘 값은 주석에 적어 둬요.

// 45도 단위 방향 8개. 결정론을 위해 sin·cos 대신 고정 값을 써요.
const H = Math.SQRT1_2;
export const DIRS = [[0, 1], [H, H], [1, 0], [H, -H], [0, -1], [-H, -H], [-1, 0], [-H, H]]; // [x, z], rot 0 = +z(화면 앞쪽)
export const yawOf = rot => rot * Math.PI / 4;

export const PROPS = {
  fan: {
    name: '스탠드 선풍기', asset: 'stand-fan', fn: 'createStandFan', opts: { proportions: 'reference' },
    input: '처음부터 켜지거나, 무언가 부딪히면 켜져요',
    output: '앞쪽 3 m 부채꼴로 바람을 보내요. 고개 돌리기는 4초마다 좌우 45도를 오가요',
    noise: 5, footprint: [[0, 0, .32]],
    options: [['on', '바로 켜기'], ['swing', '고개 돌리기'], ['bump', '부딪히면 켜기']],
  },
  mompe: {
    name: '꽃무늬 몸빼', asset: 'mompe', fn: 'createMompe', opts: {},
    input: '바람이나 김을 맞으면 집게에서 빠져요',
    output: '날아가서 부딪힌 소품을 덮어요. 덮인 소품은 소리가 절반이 돼요',
    noise: 0, footprint: [[-.79, 0, .16], [.79, 0, .16]],
  },
  speaker: {
    name: '마을 방송 확성기', asset: 'village-speaker', fn: 'createVillageSpeaker', opts: { proportions: 'metric' },
    input: '기둥에 단단한 물체가 부딪히면 방송이 나와요',
    output: '4 m 소리 파동을 네 번 보내요. 가장 시끄러운 소품이에요',
    noise: 40, footprint: [[0, 0, .3]],
  },
  gomusin: {
    name: '검정 고무신', asset: 'gomusin', fn: 'createGomusin', opts: {}, scale: 1.8, throwable: true,
    input: '소리 파동이나 부딪힘을 받으면 뛰어요',
    output: '보는 쪽으로 1 m 높이 깡충 뛰어요. 레버도 눌러요',
    noise: 3, footprint: [[0, 0, .3]],
  },
  popper: {
    name: '뻥튀기 기계', asset: 'popper', fn: 'createPopper', opts: {},
    input: '앞쪽 빨간 레버 발판에 무언가 올라가면 터져요',
    output: '"뻥!" 2 m 폭발 바람으로 주변 물건을 날려요',
    noise: 60, footprint: [[-.5, 0, .45], [.45, 0, .5]],
  },
  darai: {
    name: '빨간 고무 다라이', asset: 'darai', fn: 'createDarai', opts: { proportions: 'metric' },
    input: '바람이나 부딪힘에 밀려요',
    output: '미끄러지거나 넘어지며 다른 소품을 쳐요. 뒤집혀 엎어지면 그 아래 소품 소리를 완전히 막아요',
    noise: 8, footprint: [[0, 0, .42]],
  },
  jangdok: {
    name: '장독대', asset: 'jangdok', fn: 'createJangdok', opts: { proportions: 'metric' },
    input: '진동이나 부딪힘을 받으면 뚜껑이 울려요',
    output: '달그락 소리를 내요. 세게 맞으면 독이 깨져서 바로 실패예요',
    noise: 10, footprint: [[0, 0, .75]],
  },
  dosirak: {
    name: '양은 도시락', asset: 'dosirak', fn: 'createDosirak', opts: {}, scale: 1.8, throwable: true,
    input: '던지거나 무언가에 세게 부딪히면 울려요',
    output: '"깡!" 소리를 내며 맞은 소품을 깨워요',
    noise: 12, footprint: [[0, 0, .24]],
  },
  bowl: {
    name: '놋주발', asset: 'yugi-setting', fn: 'createYugiSetting', opts: {}, scale: 1.6, throwable: true,
    input: '세게(중·강) 던져서 떨어지면 깨져요',
    output: '"쨍그랑!" 큰 소리. 약하게 던지면 안 깨지고 굴러요',
    noise: 30, footprint: [[0, 0, .26]],
  },
  cooker: {
    name: '꽃무늬 보온밥솥', asset: 'rice-cooker', fn: 'createRiceCooker', opts: {},
    input: '재생하고 8초가 지나면 저절로 움직여요',
    output: '김이 위로 1.9 m 솟아 가벼운 물체를 띄워요',
    noise: 15, footprint: [[0, 0, .26]],
  },
};

export const PROP_ORDER = ['fan', 'mompe', 'gomusin', 'darai', 'speaker', 'jangdok', 'dosirak', 'cooker', 'bowl', 'popper'];

export const TUNE = {
  windRange: 3, swingPeriod: 4, windCos: .82, windForce: 7.5, windTop: 2.1,
  steamDelay: 8, steamTime: 2.5, steamRadius: .45, steamTop: 1.9, steamForce: 9,
  releaseExposure: .15, pantsArea: .3,
  hopUp: 4.3, hopForward: 1.45, hopCooldown: .7,
  waveRadius: 4, pulses: 4, pulseGap: 1,
  blastRadius: 2.2, blastImpulse: 3.2,
  impactMin: .8, jangdokBreak: 4.2,
  throwSpeed: [0, 2.0, 3.2, 4.4], throwUp: 3.6, throwTimes: [0, 2, 4, 6, 8],
  clangMin: 1.5, shatterMin: 4.4, wallMuffle: .7,
  noiseNear: 2, noiseFar: 6, noiseFarFactor: .3,
  quietDelay: 3, decay: 2,
};
