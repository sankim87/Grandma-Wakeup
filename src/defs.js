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
    name: '검정 고무신', asset: 'gomusin', fn: 'createGomusin', opts: {}, scale: 1.4, throwable: true,
    input: '소리 파동이나 부딪힘을 받으면 뛰어요',
    output: '보는 쪽으로 1 m 높이 깡충 뛰어요. 레버도 눌러요',
    noise: 3, footprint: [[0, 0, .24]], stackable: true,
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
    noise: 10, footprint: [[0, 0, .75]], top: .84,
    options: [['full', '장 든 독'], ['empty', '빈 독']],
    hum: '빈 독은 맞으면 달그락 대신 "우웅~" 울려요. 할매가 그 소리에 더 깊이 자요(게이지 −6). 빈 독 3개가 3초 안에 차례로 울리면 화음이 돼요(−20)',
  },
  dosirak: {
    name: '양은 도시락', asset: 'dosirak', fn: 'createDosirak', opts: {}, scale: 1.4, throwable: true,
    input: '던지거나 무언가에 세게 부딪히면 울려요',
    output: '"깡!" 소리를 내며 맞은 소품을 깨워요',
    noise: 12, footprint: [[0, 0, .19]], stackable: true,
  },
  bowl: {
    name: '놋주발', asset: 'yugi-setting', fn: 'createYugiSetting', opts: {}, scale: 1.3, throwable: true,
    input: '세게(중·강) 던져서 떨어지면 깨져요',
    output: '"쨍그랑!" 큰 소리. 약하게 던지면 안 깨지고 굴러요',
    noise: 30, footprint: [[0, 0, .21]], stackable: true,
  },
  cooker: {
    name: '꽃무늬 보온밥솥', asset: 'rice-cooker', fn: 'createRiceCooker', opts: {},
    input: '재생하고 8초가 지나면 저절로 움직여요',
    output: '김이 위로 1.9 m 솟아 가벼운 물체를 띄워요',
    noise: 15, footprint: [[0, 0, .26]], top: .4, stackable: true,
  },
  hojokban: {
    name: '열두 모 호족반', asset: 'hojokban', fn: 'createHojokban', opts: { proportions: 'reference' }, scale: 1.4,
    input: '물건이 떨어지거나 부딪히면 한쪽 발이 들썩여요',
    output: '부딪힌 물건을 보는 쪽 위로 1 m 넘게 튕겨 올려요',
    noise: 4, footprint: [[0, 0, .34]], top: .34,
  },
  najeon: {
    name: '매화 자개함', asset: 'najeon-box', fn: 'createNajeonBox', opts: { proportions: 'reference' }, scale: 2.2,
    input: '물건이 부딪히면 뚜껑이 열려요',
    output: '가락지가 들어 있으면 퐁 튀어나와요. 비어 있으면 할매가 "누가 내 함 뒤지노!" 하고 크게 뒤척여요(+25)',
    noise: 4, footprint: [[0, 0, .32]],
  },
  ricebox: {
    name: '계량 쌀통', asset: 'rice-dispenser', fn: 'createRiceDispenser', opts: {}, scale: 1.3,
    input: '앞쪽 파란 레버에 물건이 부딪히면 쌀이 쏟아져요',
    output: '서랍이 넘치면 뚜껑이 퐁 열려요. 가락지가 있으면 튀어나와요. 비어 있으면 +25',
    noise: 8, footprint: [[0, 0, .3]], lever: [0, .55, .26],
  },
  stove: {
    name: '연탄 화덕', asset: 'yeontan-stove', fn: 'createYeontanStove', opts: {}, scale: 1.3,
    input: '정해진 시각이 되면 주전자가 끓어요. 물을 맞으면 불이 꺼져요',
    output: '"삐이익" 3초. 거의 누구라도 깨는 소리예요. 몸빼로 덮으면 절반이 돼요',
    noise: 45, footprint: [[0, 0, .35], [.38, 0, .25]],
  },
  tv: {
    name: '브라운관 TV', asset: 'crt-tv', fn: 'createCrtTv', opts: {},
    input: '무언가 부딪히면 켜져요',
    output: '"트로트"는 할매를 스르르 재우는 노래(6초 동안 게이지가 빨리 내려가요). "지지직"은 시끄러운 잡음(소음 15)',
    noise: 15, footprint: [[0, 0, .4]],
    options: [['trot', '트로트'], ['static', '지지직']],
  },
  dog: {
    name: '누렁이와 개집', asset: 'nureongi', fn: 'createNureongi', opts: {}, scale: 1.3,
    input: '앞마당(누렁이 앞 동그라미)에 가벼운 물건이 굴러오거나 떨어지면 물어요. 세게 부딪히거나 방송 파동을 받으면 짖어요',
    output: '물건을 물어서 보는 쪽으로 약 2 m 휙 던져요(최대 3번). 짖으면 "멍멍!" 소음 14',
    noise: 14, footprint: [[-.26, -.07, .5], [.33, .3, .3]],
  },
  // 8판 철수 장치. 서랍에는 없고, 판에 처음부터 놓여 있어요.
  bike: {
    name: '짐자전거', asset: 'cargo-bike', fn: 'createCargoBike', opts: {},
    input: '가벼운 물건이 부딪히면 벨이 울리고, 무거운 물건(1 kg 넘게)이 부딪히면 쓰러져요',
    output: '"따르릉!" 벨(소음 6). 쓰러지면 짐받이의 막걸리 말통 2개가 앞뒤로 굴러가요',
    noise: 10, footprint: [[-.55, 0, .3], [.35, 0, .3]],
  },
  cart: {
    name: '리어카', asset: 'handcart', fn: 'createHandcart', opts: {},
    input: '짐칸 뒤에 무거운 물건(말통)이 부딪히면',
    output: '손잡이가 확 솟아서 손잡이 끝에 놓인 물건을 앞으로 던져요',
    noise: 6, footprint: [[0, -.1, .55], [0, .85, .22]],
  },
  // 3장
  tiller: {
    name: '경운기', asset: 'tiller', fn: 'createTiller', opts: { proportions: 'metric' }, scale: .72,
    input: '무언가 부딪히면 시동이 걸려요',
    output: '"탈탈탈" 2.4초 동안 보는 쪽으로 약 1.4 m 밀고 가요. 온 동네에 다 들리는 소리예요(60, 그 뒤 0.5초마다 12)',
    noise: 60, footprint: [[0, -.45, .42], [0, .45, .42]],
  },
  kimchi: {
    name: '포기김치', asset: 'kimchi', fn: 'createKimchi', opts: { proportions: 'metric' }, scale: 1, throwable: true,
    input: '던지거나 밀면 움직여요. 축축해서 떨어진 자리에 착 붙어요',
    output: '떨어질 때 "철퍼덕" 작은 소리만 나요',
    noise: 1, footprint: [[0, 0, .2]],
  },
  walker: {
    name: '할머니 유모차', asset: 'walker-cart', fn: 'createWalkerCart', opts: { proportions: 'metric' }, scale: 1,
    input: '물건이 부딪히면 놀라서 굴러가요',
    output: '보는 쪽으로 약 1 m 내달려요. 위쪽 장바구니에 물건을 받을 수 있어요',
    noise: 4, footprint: [[0, 0, .33]],
  },
  phone: {
    name: '공중전화 부스', asset: 'phone-booth', fn: 'createPhoneBooth', opts: {}, scale: 1,
    input: '물건이 부딪히면 수화기가 튀어 내려와요',
    output: '정해진 시각에 "따르르릉" 벨이 울려요(110). 수화기가 내려와 있으면 안 울려요',
    noise: 4, footprint: [[0, 0, .5]],
  },
  gam: {
    name: '감', proc: true,
    input: '가볍고(0.15 kg) 동그래서 바람에 잘 굴러요',
    output: '좌판에서 떨어지면 데굴데굴 굴러가요',
    noise: 1, footprint: [[0, 0, .1]],
  },
  sack: {
    name: '쌀자루', proc: true,
    input: '무겁고(1.5 kg) 잘 안 미끄러져요',
    output: '경운기로 밀거나 뻥튀기 폭발로 날려야 움직여요',
    noise: 3, footprint: [[0, 0, .32]],
  },
  // 4장: 지렛대(널뛰기 널). 앞쪽 끝(얹는 자리)에 작은 물건을 올리고, 뒤쪽 끝(떨굼 자리)에 위에서 물건을 떨어뜨리면 얹은 물건이 앞으로 날아가요.
  lever: {
    name: '널뛰기 널', proc: true, top: .33, seat: [0, .6],
    input: '뒤쪽 끝(떨굼 자리)에 위에서 물건이 떨어지면',
    output: '앞쪽 끝(얹는 자리)에 올린 물건을 보는 쪽 위로 휙 날려요. 떨어뜨린 물건이 무거울수록 세게 날아가요. 받침을 옮기면 팔 길이 비율이 바뀌어요',
    noise: 4, footprint: [[0, -.5, .2], [0, 0, .2], [0, .5, .2]],
    options: [['mid', '받침 가운데'], ['long', '받침 떨굼 쪽'], ['short', '받침 얹는 쪽']],
  },
  gate: {
    name: '철대문', proc: true,
    input: '무언가 부딪히면',
    output: '"쾅!" 하고 울려요',
    noise: 25, footprint: [[0, 0, .35]],
  },
};

// 고정 건물 장치예요. 판의 stages.js buildings에 놓고, 플레이어는 옮길 수 없어요.
export const BUILDINGS = {
  pump: {
    name: '작두펌프', asset: 'village-pump', fn: 'createVillagePump', hide: ['apron', 'pyeongsang', 'trellisTree'], offset: [.97, 0, .04],
    input: '손잡이 끝에 0.4 kg 넘는 물건이 떨어지거나 세게 부딪히면',
    output: '펌프질 3번 뒤 물줄기가 주둥이 쪽 1.8 m 앞에 2초 동안 떨어져요',
    handle: [0, 1.12, -.9], spout: [0, .62, .45],
  },
};

// 재질 표: 마찰(friction), 반발(bounce), 그리고 부딪힐 때 나는 소리 묶음(sound)을 함께 정해요.
// 마찰은 두 물체 값의 평균으로 계산돼요. 소리 묶음 이름은 audio.js의 MAT_SOUND와 같아요.
export const MATERIALS = {
  dirt:    { name: '흙 마당', friction: .8, bounce: 0, sound: 'dirt' },
  stone:   { name: '돌', friction: .9, bounce: .05, sound: 'stone' },
  wood:    { name: '나무', friction: .65, bounce: .1, sound: 'wood' },
  rubber:  { name: '고무', friction: .95, bounce: .08, sound: 'rubber' },
  basin:   { name: '고무 다라이', friction: .3, bounce: .2, sound: 'basin' },
  tin:     { name: '양은', friction: .35, bounce: .3, sound: 'tin' },
  brass:   { name: '놋쇠', friction: .3, bounce: .15, sound: 'brass' },
  clay:    { name: '옹기', friction: .7, bounce: .05, sound: 'clay' },
  metal:   { name: '쇠', friction: .5, bounce: .1, sound: 'metal' },
  plastic: { name: '플라스틱', friction: .5, bounce: .2, sound: 'plastic' },
  cloth:   { name: '천', friction: .6, bounce: 0, sound: 'cloth' },
};
export const PROP_MATERIAL = {
  fan: 'metal', mompe: 'cloth', speaker: 'metal', gomusin: 'rubber', popper: 'metal',
  darai: 'basin', jangdok: 'clay', dosirak: 'tin', bowl: 'brass', cooker: 'plastic', hojokban: 'wood', stove: 'metal', pump: 'metal', najeon: 'wood', ricebox: 'plastic', tv: 'wood', dog: 'wood', bike: 'metal', cart: 'metal', gate: 'metal', jug: 'plastic', tiller: 'metal', sack: 'cloth', kimchi: 'cloth', walker: 'metal', gam: 'rubber', phone: 'metal', lever: 'wood',
};

export const PROP_ORDER = ['fan', 'mompe', 'gomusin', 'darai', 'speaker', 'jangdok', 'dosirak', 'cooker', 'bowl', 'popper', 'hojokban', 'tv', 'dog', 'tiller', 'kimchi', 'walker', 'lever'];

export const TUNE = {
  windRange: 3, swingPeriod: 4, windCos: .82, windForce: 7.5, windTop: 2.1,
  // 선풍기 바람 세기: 1 약, 2 중(기본), 3 강. 힘·거리·소음을 곱해요
  fanPower: [0, { force: .6, range: 2.2, noise: 3 }, { force: 1, range: 3, noise: 5 }, { force: 1.45, range: 3.8, noise: 8 }],
  stackRadius: .26, // 받침 위에 올릴 수 있는 중심 거리
  steamDelay: 8, steamTime: 2.5, steamRadius: .45, steamTop: 1.9, steamForce: 9,
  releaseExposure: .15, pantsArea: .3,
  hopUp: 4.3, hopForward: 1.45, hopCooldown: .7,
  waveRadius: 4, pulses: 4, pulseGap: 1,
  blastRadius: 2.2, blastImpulse: 3.2,
  wrongNoise: 25, ringUp: 3.2, ringOut: .9, // 7판: 틀린 그릇이 열리면 +25, 가락지가 튀어나오는 속도
  impactMin: .8, jangdokBreak: 4.2, hitMin: .6,
  throwSpeed: [0, 2.0, 3.2, 4.4], throwUp: 3.6, throwTimes: [0, 1, 2, 3, 4, 5, 6, 8],
  clangMin: 1.5, shatterMin: 4.4, wallMuffle: .7,
  noiseNear: 2, noiseFar: 6, noiseFarFactor: .3,
  quietDelay: 3, decay: 2,
  // 2장
  kickUp: 4.6, kickForward: 1.5, kickCooldown: .6, // 호족반이 튕기는 세기
  pumpMass: .4, pumpHard: 3, pumpStroke: 1.4, waterTime: 2, waterReach: 1.8, waterRadius: .5,
  whistleTime: 3, whistleNoise: 110, // 주전자 소리는 거리와 상관없이 할매를 깨워요. 몸빼로 덮으면 55예요
  // 8판: 말통이 굴러가는 속도(앞, 뒤), 리어카가 던지는 속도와 손잡이 끝에서 집는 거리
  bikeTopple: 1, bellNoise: 6, // 이 무게(kg) 넘는 물건이 부딪혀야 짐자전거가 쓰러져요. 가벼우면 벨만 울려요
  lullTime: 6, lullRate: 7, tvStatic: 15, melodyGap: 4.5, // 9판: 트로트 자장가(초, 1초에 내려가는 게이지), 음 사이 최대 쉼
  // 12차: 돌발 이벤트와 기상천외 상호작용
  mosqSpeed: 1.1, mosqNoise: 1.5, mosqGap: .5, mosqTime: 6, mosqBite: 5, // 모기: 0.5초마다 소음 1.5(1초에 3), 6초 버티면 물고 +5
  humCalm: 6, harmonyWindow: 3, harmonyCalm: 20, // 빈 장독: 한 번 울릴 때 −6, 3초 안에 3개면 화음 −20
  dogMass: .7, dogReach: .5, dogFront: .78, dogDelay: .35, dogTossFwd: 2.6, dogTossUp: 3.4, dogFetchMax: 3, barkNoise: 14,
  // 3장 10판: 경운기(속도 m/s, 달리는 시간, 시동 소리, 0.5초마다 탈탈 소리), 방앗간 쿵더쿵(소리 숨김 창 길이)
  tillerSpeed: .6, tillerTime: 2.4, tillerNoise: 60, tillerPutt: 12, tillerPuttGap: .5, millLen: 3, sackMass: 1.5,
  walkerDash: 2.2, walkerDamp: .3, walkerHit: 1.2, crashFling: 2.6, crashUp: 3, crashNoise: 6, gamRoll: 1.2, gamUp: 1.5, sortHold: 1, wrongSort: 10, phoneRing: 110, phoneRingTime: 3,
  whisperLow: 60, whisperHigh: 85, whisperHold: 3, whisperCalm: 30, whisperWindow: 15, // 13판: 잠꼬대 구간(게이지), 버틸 시간, 다시 재울 기준과 제한 시간 // 11판: 유모차가 내달리는 속도(m/s)·깨우는 충돌 세기, 짝 맞춘 채 버티는 시간, 엉뚱한 그릇 벌점
  // 4장 지렛대: 받침 위치별 받침 z(널 기준, 떨굼 자리 -0.6 / 얹는 자리 +0.6), 떨굼 반발, 날아가는 각도(60도), 최고 속도
  leverPivot: { mid: 0, long: -.2, short: .2 }, leverBounce: .6, leverMin: 1.5, leverMax: 7.5, leverUp: .866, leverFwd: .5, leverNoise: 4,
  // 손으로 위에서 떨어뜨리기(던지기 단계 4): 놓인 자리 위 이 높이에서 손을 놓아요
  dropHeight: 1.25,
  // 바람(판 변수): 풍속 1 m/s당 바람을 받는 넓이 1에 주는 힘(N). 돌풍은 gustPeriod초마다 ±gustAmp만큼 오르내려요
  gustK: 1.1, gustPeriod: 5, gustAmp: .3,
  jugFwd: 4.4, jugBack: 4.2, jugMass: 2, flingUp: 3.5, flingFwd: 1.4, flingReach: .42, cartHandle: 1.5,
};

// 12판 엽전 값(냥). 예산이 있는 판에서 서랍 카드에 보여 주고, 놓은 소품 값의 합이 예산을 넘으면 놓을 수 없어요.
export const PRICES = { lever: 2, gomusin: 1, dosirak: 1, kimchi: 1, mompe: 2, darai: 2, hojokban: 2, bowl: 2, jangdok: 2, fan: 3, cooker: 3, walker: 3, tv: 3, dog: 3, speaker: 4, tiller: 5, popper: 6 };
