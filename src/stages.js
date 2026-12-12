// 스테이지 5개 데이터예요. 기획안 5장을 따르고, 시간과 위치는 물리 테스트로 맞췄어요.
// 좌표: x 오른쪽, z 화면 앞쪽(카메라 쪽), 단위 m. rot은 45도 단위 방향(0 = 화면 앞쪽, 2 = 오른쪽, 4 = 집 쪽).

export const YARD = { minX: -4.4, maxX: 4.4, minZ: -1.95, maxZ: 3.5 };
export const PYEONGSANG = { x: 2.9, z: -0.65, hx: 1.0, hz: .7, h: .45 };
export const HALMAE_HEAD = { x: 2.2, y: .62, z: -.65 };
export const STONE = { x: 2.9, z: .45, hx: .42, hz: .22, h: .2 };
export const EAVE = { minX: -3.2, maxX: 3.2, minZ: -2.15, maxZ: -1.25 };

export const STAGES = [
  {
    id: 1, time: 'morning', chapter: 1, name: '빨래 걷기', goal: 'basket',
    brief: '바람으로 빨랫줄의 몸빼를 소쿠리에 넣어요.',
    learn: '서랍 소품을 누르거나 끌어서 마당에 놓고, 휠이나 ⟳ 버튼으로 돌린 뒤 ▶ 재생을 눌러요.',
    unlock: ['fan', 'mompe'], limit: 14, hands: 0,
    obstacles: [{ kind: 'tree', x: -1.6, z: .85 }],
    basket: { x: -1.6, z: 2.0, r: .5 },
    fixtures: [{ type: 'mompe', x: -1.6, z: -.4, rot: 0, tag: 'goal' }],
    star3: { kind: 'maxGauge', below: 30, text: '할매 잠 게이지가 30을 넘지 않아요' },
    hint: '감나무가 곧은 길을 막아요. 비스듬한 바람으로 나무를 비켜 간 뒤, 옆바람으로 소쿠리 쪽으로 꺾어 보세요.',
    // 15차 따라 하기: 처음 하는 사람이 이 자리·방향 그대로 놓으면 성공해요(tools/solutions.js 1판 풀이 1과 같아요).
    tutorial: [{ type: 'fan', x: -2.2, z: -1.4, rot: 1 }, { type: 'fan', x: .5, z: .6, rot: 6 }],
  },
  {
    id: 2, time: 'noon', chapter: 1, name: '고무신 제자리', goal: 'stone',
    brief: '고무신을 평상 앞 댓돌에 올려요.',
    learn: '움직이는 물체가 부딪히면 다른 소품이 깨어나요. 고무신은 손으로 던질 수도 있어요(손 1번).',
    unlock: ['gomusin', 'darai', 'dog'], limit: 14, hands: 1,
    obstacles: [{ kind: 'wood', x: .55, z: .45, axis: 'z' }],
    fixtures: [
      { type: 'gomusin', x: 1.55, z: .45, rot: 2, tag: 'goal' },
      { type: 'darai', x: -.3, z: .45, rot: 0 },
      { type: 'jangdok', x: -2.6, z: -1.1, rot: 0 },
    ],
    star3: { kind: 'maxGauge', below: 20, text: '할매 잠 게이지가 20을 넘지 않아요' },
    hint: '장작더미가 다라이 길을 막아요. 고무신을 하나 더 놓고 "던지기"로 고정 고무신을 맞혀 보세요.',
    tip: { target: '#throw-power', text: '"던지기"를 누르면 고무신을 손으로 던져요. 누를 때마다 끔 → 약 → 중 → 강으로 바뀌어요(이 판은 손 1번).' }, // 16차 A2
  },
  {
    id: 3, time: 'noon', chapter: 1, name: '조용한 방송', goal: 'broadcast',
    brief: '10초에 나오는 이장 방송이 끝날 때까지 할매가 계속 자요.',
    learn: '몸빼로 시끄러운 소품을 덮으면 소리가 절반이 돼요.',
    unlock: ['speaker', 'jangdok', 'dosirak'], limit: 17, broadcastAt: 10, hands: 1,
    obstacles: [{ kind: 'tree', x: -.6, z: -.25 }],
    fixtures: [
      { type: 'speaker', x: -.6, z: -1.3, rot: 0, tag: 'goal' },
      { type: 'jangdok', x: -3.2, z: -1.0, rot: 0 },
    ],
    star3: { kind: 'noRattle', text: '장독 뚜껑이 한 번도 울리지 않아요' },
    hint: '감나무가 앞을 막아요. 옆에서 몸빼를 날려 확성기 기둥을 덮어 보세요.',
    tip: { target: '#drawer .card[data-type="mompe"]', text: '몸빼를 확성기 바로 위로 날려 보내 덮으면, 방송 소리가 절반이 돼요.' }, // 16차 A2
  },
  {
    id: 4, time: 'cloudy', chapter: 1, name: '소나기 전에', goal: 'eave', rainAt: 16,
    brief: '16초에 소나기가 와요. 그 전에 몸빼와 고무신을 처마 밑으로 옮겨요.',
    learn: '보온밥솥은 8초가 지나면 저절로 김을 뿜어요. 4초에 모기 한 마리가 할매 귀 옆에 와서 앵앵거려요(1초에 +3, 6초 버티면 물고 +5). 선풍기 바람이나 밥솥 김으로 쫓을 수 있어요.',
    unlock: ['cooker', 'bowl'], limit: 16, hands: 2,
    mosquito: { at: 4, from: [4.3, 1.8] }, // 4초에 모기 한 마리가 오른쪽 앞에서 날아와 할매 귀 옆에서 앵앵거려요
    obstacles: [{ kind: 'wall', x: -2.2, z: -.85, axis: 'x', len: 2.4 }],
    fixtures: [
      { type: 'mompe', x: -2.2, z: 1.0, rot: 0, tag: 'goal' },
      { type: 'gomusin', x: .6, z: 0, rot: 4, tag: 'goal' },
      { type: 'darai', x: .6, z: 1.45, rot: 0 },
    ],
    star3: { kind: 'maxGauge', below: 50, text: '할매 잠 게이지가 50을 넘지 않아요' },
    hint: '돌담이 몸빼 길을 막아요. 빨랫줄 밑에 밥솥을 두면 김이 몸빼를 띄워요. 고무신은 다라이로 밀어 보세요.',
  },
  {
    id: 5, chapter: 1, name: '뻥이요! 저녁 먹어요', goal: 'wake', sunset: true,
    brief: '이번에는 반대로, 뻥튀기 기계를 터뜨려 할매를 깨워요.',
    learn: '지금까지 배운 연쇄를 모두 이어 보세요.',
    unlock: ['popper'], limit: 25, hands: 2,
    obstacles: [{ kind: 'wall', x: 1.45, z: -.9, axis: 'z', len: 1.6 }],
    fixtures: [{ type: 'popper', x: .4, z: -1.2, rot: 0, tag: 'goal' }],
    star3: { kind: 'chainTypes', count: 8, text: '소품 8종이 모두 연쇄에 들어가요' },
    hint: '돌담이 뻥튀기 소리를 30% 막아요. 발판에 물건을 보내고, 확성기나 깨지는 놋주발로 소리를 보태 보세요.',
  },
  {
    id: 6, time: 'afternoon', chapter: 2, name: '주전자가 끓기 전에', goal: 'defuse', boilAt: 12,
    brief: '12초에 연탄 화덕 주전자가 "삐이익" 울려요. 그 전에 펌프 물로 불을 꺼요.',
    learn: '호족반은 부딪힌 물건을 보는 쪽 위로 튕겨 올려요. 펌프 손잡이 끝에 0.4 kg 넘는 물건이 닿으면 물이 나와요.',
    unlock: ['hojokban'], limit: 16, hands: 1,
    buildings: [{ kind: 'pump', x: -2.5, z: -1.25, rot: 2 }],
    obstacles: [{ kind: 'wood', x: -1.0, z: .2, axis: 'z' }],
    fixtures: [
      { type: 'stove', x: -.25, z: -1.25, rot: 0, tag: 'goal' },
      { type: 'mompe', x: -2.2, z: 1.4, rot: 0 },
    ],
    star3: { kind: 'noWhistle', text: '주전자가 한 번도 울리지 않아요' },
    hint: '펌프 손잡이 끝은 키보다 높아요. 호족반을 손잡이 앞에 두고 무거운 물건을 호족반에 맞혀 보세요. 고무신은 너무 가벼워요.',
  },  {
    id: 7, time: 'afternoon', chapter: 2, name: '할매 금가락지', goal: 'find',
    brief: '할매가 잠꼬대로 가락지 둔 곳을 흘려요. 그릇 셋 중 맞는 하나를 열어 가락지를 꺼내요.',
    learn: '잠꼬대 두 줄은 아닌 곳을, 한 줄은 맞는 곳을 알려 줘요. 틀린 그릇을 열면 할매가 크게 뒤척여요(+25). 정답 그릇은 판을 열 때마다 바뀌어요.',
    unlock: [], limit: 18, hands: 2,
    obstacles: [{ kind: 'tree', x: -1.2, z: 1.4 }],
    fixtures: [
      { type: 'najeon', x: -2.4, z: .2, rot: 0 },
      { type: 'ricebox', x: -.6, z: -1.5, rot: 0 },
      { type: 'jangdok', x: -3.4, z: -1.2, rot: 0 },
    ],
    answers: ['najeon', 'ricebox', 'jangdok'],
    star3: { kind: 'noWrong', text: '틀린 그릇을 한 번도 안 열어요' },
    hint: '잠꼬대에서 "아닌 곳" 두 군데를 지우세요. 자개함은 부딪히면, 쌀통은 파란 레버를 치면, 장독은 약하게 맞히면 열려요. 장독을 세게 맞히면 깨져요.',
  },
  {
    id: 8, time: 'afternoon', chapter: 2, name: '철수의 장난', goal: 'sabotage',
    brief: '옆집 철수가 장치를 깔아 뒀어요. 그대로 두면 리어카가 놋주발을 마당에 내던져 "쨍그랑!" 해요. 딱 1수로 고쳐서 놋주발을 소쿠리에 넣어요.',
    learn: '1수는 소품 1개 놓기, 또는 철수 장치 1개 옮기기·돌리기예요. 재생해서 장치가 어떻게 움직이는지 먼저 보세요.',
    unlock: [], limit: 16, hands: 0, moves: 1,
    basket: { x: 1.7, z: 2.1, r: .5 },
    fixtures: [
      { type: 'fan', x: -1.8, z: 2.3, rot: 4, opt: 'on', rig: true },
      { type: 'darai', x: -1.8, z: 1.35, rot: 0, rig: true },
      { type: 'bike', x: -1.8, z: .4, rot: 0, rig: true },
      { type: 'cart', x: -.5, z: .4, rot: 2, rig: true },
      { type: 'bowl', x: 1.0, z: .4, rot: 0, rig: true, tag: 'goal' },
      { type: 'gate', x: -4.15, z: .4, rot: 2, rig: true },
    ],
    star3: { kind: 'maxGauge', below: 30, text: '할매 잠 게이지가 30을 넘지 않아요' },
    hint: '장치를 멈추지 말고, 마지막 한 칸의 방향만 바꿔 보세요. 리어카를 돌리면 손잡이 끝의 놋주발도 같이 돌아요. 놋주발이 떨어지는 길에 호족반을 두어도 돼요.',
  },
  {
    id: 9, time: 'afternoon', chapter: 2, name: '할배 자장가', goal: 'melody', startGauge: 40,
    brief: '할매가 뒤척여요. "할배가 깡, 따르릉, 쨍, 그라고 노래 틀어 주믄 잠이 잘 왔는데…" 그 순서대로 소리를 내 드려요.',
    learn: '악보 칸 4개가 소리 날 때마다 채워져요. 순서가 틀리거나 4.5초 넘게 쉬면 처음부터예요. 브라운관 TV는 부딪히면 켜지고, "트로트"는 자장가가 돼요.',
    unlock: ['tv'], limit: 20, hands: 2,
    melody: ['clang', 'bell', 'ting', 'song'],
    obstacles: [{ kind: 'wall', x: -.4, z: 2.3, axis: 'x', len: 1.6 }],
    fixtures: [
      { type: 'bike', x: -2.6, z: .3, rot: 0 },
    ],
    star3: { kind: 'hands', max: 1, text: '손으로 1번만 던져요' },
    hint: '깡은 도시락, 따르릉은 짐자전거 벨, 쨍은 돌담에 세게 던진 놋주발이에요. 쓰러진 자전거의 말통이 TV를 치게 해 보세요.',
  },
  // 3장 읍내 장날: 할매는 시장 골목 평상에서 졸아요(자리와 소리 규칙은 1·2장과 같아요).
  {
    id: 10, time: 'noon', chapter: 3, scene: 'market', name: '방앗간 쿵더쿵', goal: 'mask',
    brief: '장날이에요. 쌀자루를 왼쪽 파렛트까지 옮겨야 해요. 경운기는 시끄럽지만, 방앗간이 "쿵더쿵" 찧는 동안에는 아무 소리도 할매에게 안 들려요.',
    learn: '방앗간은 8초와 16초에 3초씩 찧어요. 그동안 난 소리는 할매 잠 게이지에 안 올라가요. 경운기는 부딪히면 시동이 걸려서 2.4초 동안 앞으로 밀고 가요.',
    unlock: ['tiller'], limit: 22, hands: 1,
    mill: { at: [8, 16], len: 3, zone: { minX: -1.4, maxX: 1.4, minZ: 1.5, maxZ: 3.5 } },
    pallet: { x: -3.2, z: .9, hx: .6, hz: .45 },
    obstacles: [],
    fixtures: [
      { type: 'tiller', x: -.5, z: .9, rot: 6 },
      { type: 'sack', x: -1.6, z: .9, rot: 0, tag: 'goal' },
    ],
    star3: { kind: 'hands', max: 0, text: '손을 한 번도 안 써요' },
    hint: '경운기를 쿵더쿵이 시작하는 8초쯤에 깨워 보세요. 방앗간 앞(점선 칸)에 둔 고무신은 쿵더쿵에 맞춰 혼자 뛰어요.',
  },
  {
    id: 11, time: 'noon', chapter: 3, scene: 'market', name: '좌판 정리', goal: 'sort',
    brief: '할매가 장사하다 졸아요. 포기김치는 다라이에, 감은 유모차 장바구니에, 고무신은 신발 자리에 넣어 주세요.',
    learn: '세 물건이 모두 제자리에 1초 있으면 성공이에요. 엉뚱한 그릇에 들어가면 할매가 "그기 아이다!" 하고 뒤척여요(게이지 +10). 유모차는 물건에 맞으면 놀라서 내달리고, 좌판에 쾅 부딪히면 급정거해요.',
    unlock: ['walker', 'kimchi'], limit: 16, hands: 2,
    sort: [{ tag: 'kimchi', into: 'darai' }, { tag: 'gam', into: 'walker' }, { tag: 'shoe', into: 'shoe' }],
    shoe: { x: -2.5, z: .05, r: .35 },
    obstacles: [{ kind: 'counter', x: -2.9, z: 1.2, axis: 'z' }],
    fixtures: [
      { type: 'walker', x: -.3, z: 1.2, rot: 6 },
      { type: 'kimchi', x: -.3, z: 1.2, y: .52, rot: 0, tag: 'kimchi' },
      { type: 'gam', x: -2.9, z: 1.0, y: .75, rot: 0, tag: 'gam' },
      { type: 'gomusin', x: -1.3, z: 1.2, rot: 4, tag: 'shoe' },
    ],
    star3: { kind: 'hands', max: 0, text: '손을 한 번도 안 써요' },
    hint: '유모차가 내달리면 길에 있는 고무신을 차고, 좌판에 부딪혀 김치를 앞으로 던져요. 김치가 떨어지는 자리에 다라이를 놓아 보세요.',
  },
  {
    id: 12, time: 'noon', chapter: 3, scene: 'market', name: '외상 사절', goal: 'phone',
    brief: '"외상 사절"이래요. 손주 주머니에는 엽전 8냥뿐이에요. 10초에 공중전화 벨이 울리기 전에 수화기를 내려 주세요.',
    learn: '소품마다 값이 있어요(서랍 카드의 냥). 놓은 소품 값의 합이 8냥을 넘으면 더 놓을 수 없어요. 공중전화 부스는 물건이 부딪히면 수화기가 내려와요. 부스 둘레 점선 안에는 소품을 못 놓아요.',
    unlock: [], limit: 16, hands: 1, budget: 8, ringAt: 10,
    noPlace: { x: -3.6, z: -1.4, r: 1.5 },
    obstacles: [{ kind: 'crate', x: -1.6, z: -1.4 }],
    fixtures: [
      { type: 'phone', x: -3.6, z: -1.4, rot: 2 },
    ],
    star3: { kind: 'cost', max: 3, text: '3냥 이하로 깨요' },
    hint: '비싼 소품이 꼭 좋은 건 아니에요. 1냥짜리 도시락을 세게 던지면 상자를 넘어 부스까지 날아가요.',
  },
  {
    id: 13, time: 'afternoon', chapter: 3, scene: 'market', name: '할매 잠꼬대 암호', goal: 'whisper',
    brief: '외상 장부 자물쇠 번호는 할매만 알아요. 할매를 반쯤 깨워 잠꼬대로 번호 3개를 듣고, 다시 푹 재워 주세요.',
    learn: '잠 게이지를 60~85 사이에 3초 두면 할매가 숫자를 하나씩 말해요. 85를 넘거나 60 아래로 내려가면 처음부터예요. 다 들은 뒤 15초 안에 게이지를 30 아래로 내려야 해요. 트로트 TV는 1초에 7씩 내려 줘요.',
    unlock: [], limit: 24, hands: 2,
    fixtures: [
      { type: 'tv', x: -1.2, z: -1.0, rot: 1, opt: 'trot' },
    ],
    star3: { kind: 'maxGauge', below: 86, text: '게이지가 한 번도 86을 넘지 않아요' },
    hint: '게이지는 소리가 멈추고 3초 동안 그대로 있어요. 큰 소리 한 번으로 60을 넘기고, 숫자를 다 들은 뒤에 TV를 켜 보세요.',
  },
  {
    id: 14, time: 'dusk', sunset: true, chapter: 3, scene: 'market', name: '장날 파장', goal: 'exit',
    brief: '해가 기울어 파장이에요. 할매 장바구니 유모차를 시장 아치 밖(앞쪽 점선)으로 내보내 주세요. 12초에는 공중전화 벨이 울려요.',
    learn: '유모차가 아치 선을 넘고, 공중전화 수화기도 내려가 있어야 성공이에요. 방앗간은 8초와 16초에 3초씩 쿵더쿵 찧어서 그동안 소리를 숨겨 줘요. 좌판이 유모차의 곧은 길을 막고 있어요.',
    unlock: [], limit: 22, hands: 2, ringAt: 12, exitZ: 2.5,
    mill: { at: [8, 16], len: 3 },
    obstacles: [{ kind: 'counter', x: -2.6, z: 1.7, axis: 'x' }],
    fixtures: [
      { type: 'walker', x: -2.6, z: -.4, rot: 0, tag: 'goal' },
      { type: 'phone', x: -.9, z: 3.55, rot: 4 },
    ],
    star3: { kind: 'hands', max: 1, text: '손으로 1번만 던져요' },
    hint: '유모차는 맞은 쪽이 아니라 보는 쪽(앞)으로 내달려요. 옆에서 다라이로 밀어 좌판을 비켜 가게 하거나, 경운기로 밀어 보세요.',
  },
  // 4장 널뛰기와 바람: 지렛대(널뛰기 널)와 손으로 위에서 떨어뜨리기, 판 바람(stage.wind)
  {
    id: 15, time: 'morning', chapter: 4, name: '홍시 따기', goal: 'gam',
    brief: '감나무에 매달린 홍시를 맞혀서 아래 소쿠리에 떨어뜨려요.',
    learn: '널뛰기 널의 앞쪽 끝(얹는 자리)에 고무신을 올리고, 뒤쪽 끝(떨굼 자리) 위에서 물건을 "툭" 떨어뜨리면 고무신이 날아가요. 무거운 물건을 떨어뜨릴수록 높이 날아가요.',
    unlock: ['lever'], limit: 12, hands: 1,
    obstacles: [{ kind: 'tree', x: -2.4, z: 0 }],
    basket: { x: -1.9, z: 0, r: .45 },
    fixtures: [{ type: 'gam', x: -1.9, y: 1.05, z: 0, rot: 0, hang: true, tag: 'goal' }],
    star3: { kind: 'maxGauge', below: 15, text: '할매 잠 게이지가 15를 넘지 않아요' },
    hint: '널을 홍시 쪽으로 돌려 두고, 고무신을 얹는 자리에 올려요. 도시락을 떨굼 자리 위에 두고 "던지기"를 "위에서 툭"까지 누르세요. 안 닿으면 더 무거운 놋주발이나 김치를 떨어뜨려 보세요.',
    tip: { target: '#throw-power', text: '"던지기"를 네 번 누르면 "위에서 툭"이 돼요. 소년이 물건을 높이 들고 있다가 정한 시각에 떨어뜨려요(손 1번).' },
  },
  {
    id: 16, time: 'afternoon', chapter: 4, name: '바람 부는 날', goal: 'gam',
    brief: '바람이 앞쪽으로 불어요. 돌담 너머 홍시를 맞혀서 소쿠리에 떨어뜨려요.',
    learn: '오른쪽 위 바람 표시가 풍향과 풍속이에요. 바람은 날아가는 고무신과 떨어지는 홍시를 바람 부는 쪽으로 밀어요. 돌풍이 5초마다 세졌다 약해져요.',
    unlock: [], limit: 12, hands: 1,
    wind: { dir: 0, speed: 2 },
    obstacles: [{ kind: 'tree', x: -3.0, z: 1.3 }, { kind: 'wall', x: -1.55, z: 1.5, axis: 'z', len: 1.4 }],
    basket: { x: -2.5, z: 1.75, r: .42 },
    fixtures: [{ type: 'gam', x: -2.5, y: 1.05, z: 1.3, rot: 0, hang: true, tag: 'goal' }],
    star3: { kind: 'hands', max: 1, text: '손으로 1번만 써요' },
    hint: '바람 없이 똑바로 쏘면 홍시는 맞혀도 소쿠리 뒤로 떨어져요. 널을 바람이 불어오는 쪽(집 쪽)으로 조금 옮겨서 쏘면 바람이 고무신을 홍시 쪽으로 데려가요.',
  },
];

// 장(chapter) 이름. 낮잠 지도에서 장마다 칸을 나눠요.
export const CHAPTERS = { 1: '1장 마당 낮잠', 2: '2장 뒤뜰과 대문', 3: '3장 읍내 장날', 4: '4장 널뛰기와 바람' };
// 아직 만들지 않은 판. 낮잠 지도에 잠긴 카드로 미리 보여 줘요.
export const COMING = [
];

// 7판 잠꼬대 단서. 정답 그릇마다 3줄: 맞는 곳 1줄, 아닌 곳 2줄이에요. 순서는 섞어서 보여 줘요.
export const CLUES = {
  najeon: ['반짝이는 거는 반짝이는 데 둬야제…', '쌀은 매일 퍼서 안 된다…', '된장 냄새 배믄 못 낀다…'],
  ricebox: ['딸깍 하고 쌀 풀 때 봤제…', '자개함은 도둑이 먼저 연다…', '장독은 니 할배 꺼다…'],
  jangdok: ['젤 쪼맨한 놈한테 맡겼다…', '반짝이는 데는 도둑이 먼저 본다…', '쌀통은 손주가 맨날 연다…'],
};
export const LINES = {
  // 플레이어(소년) 속말. 어깨너머 컷씬 첫 장면에 나와요.
  boyIntro: ['쉿… 할매 주무신다. 깨우면 큰일 난다.', '살금살금… 오늘도 조용히 해치우자.', '할매 코 고는 소리… 지금이다.', '숨 참고… 소리 내면 끝이다.'],
  chulsoo: '철수 이노무 시끼… 또 무슨 짓을…',
  lullaby: '깡… 따르릉… 쨍…\n(흥얼) 자장 자장 우리 강새이…',
  grandpa: '할배가 깡, 따르릉, 쨍,\n그라고 노래 틀어 주믄…',
  harmony: '(우웅~) 아이고 좋다…\n절에 온 거 같네… 드르렁…',
  mosquito: '(찰싹) …이노무 모기…\n어데 앵앵거리노…',
  mosquitoBite: '아이 가려바라!\n이노무 모기 새끼…',
  shattered: '내 놋주발! 시집올 때 가 온 긴데,\n이 철수 이노무 시끼!',
  wrongBox: ['누가 내 함 뒤지노…!', '거는 아이다… 음냐…', '어데 손대노… 드르렁…'],
  sleep: ['드르렁… 퓨우…'],
  talk: { A: '음냐… 이 바람막이\n오만 원 아이다…', C: '음냐… 고추 다 땄나…', both: '음냐… 우리 강새이\n밥 뭇나…' },
  stir: ['으응… 머꼬…', '쪼매만 더 자자…'],
  annoyed: ['어떤 문디 자식이\n시끄럽노…', '고마 조용히 해래이…'],
  brink: ['이노무 시끼… 퍼뜩\n안 치우나!', '하나… 두울…\n조용해래이!'],
  wake: {
    A: ['아이고 이 문디 자식아!\n할매 잠 다 깼다 아이가!', '니 거 딱 서래이! 오늘\n빗자루 맛 좀 볼래?', '이노무 시끼!\n…그래도 다친 데는 없재?'],
    C: ['아이고 이 문디 자식아!\n할매 잠 다 깼다 아이가!', '니 거 딱 서래이! 오늘\n호미 맛 좀 볼래?', '염병할… 꿈에 니 할배\n나왔는데 다 날아갔다!'],
  },
  clear: ['(쿨쿨) …우리 손주\n착하재…', '(쿨쿨) …니 커서 뭐 될라꼬\n이래 영리하노…', '(쿨쿨) …할매가\n용돈 주께…'],
  prop: {
    fan: '아이 시원타… 근데\n와 이래 세게 트노!',
    mompe: '내 몸빼! 내 몸빼\n어데 갔노!',
    speaker: '이장 저 양반은 와\n낮에 방송질이고!',
    gomusin: '고무신이 와 혼자\n뛰댕기노…',
    popper: '아이고 깜짝이야!\n심장 떨어질 뻔했다!',
    darai: '다라이 굴리지 마래이,\n김장할 때 써야 된다!',
    jangdok: '장독 건드리지\n마래이…',
    cooker: '밥 다 됐나…\n쪼매 있다 무께…',
    hojokban: '상 엎지 마래이,\n그거 혼수품이다…',
    pump: '누가 물 퍼 쓰노…\n물세 아깝다…',
    stove: '주전자 물 다 쫄았나…',
    dog: '누렁아, 고마 짖어라…\n할매 잔다…',
    tiller: '누가 경운기 시동\n걸었노! 장 다 봤나!',
    phone: '누가 전화질이고…\n외상값 받으러 왔나…',
    walker: '내 유모차 어데 가노!\n장바구니 다 쏟는다!',
  },
  whistle: '아이고 시끄러바라!\n주전자 누가 올렸노!',
  douse: '(쿨쿨) …불 껐재?\n연탄 아깝다…',
  wrongSort: ['그기 아이다… 김치는\n다라이에 담아야제…', '감을 와 거따 넣노…\n음냐…'],
  whisper: ['음냐… 외상 장부…', '…{d}…', '…{d}… 그라고…', '…{d}… 드르렁…'],
  broken: '내 장독! 삼 년 묵은 된장\n우짜노, 이노무 시끼야!',
  stage5Start: '(쿨쿨) …저녁은 해가\n져야 묵는 기다…',
  stage5Win: '뭐꼬 이 난리는! …저녁\n무라꼬? 우리 강새이 다 컸네!',
  stage5Win6: '뻥튀기 소리에 혼이 쏙,\n이 문디 자식아! …튀밥 맛있네.',
  stage5Win8: '온 동네가 난리가 났네!\n이장, 니도 와서 밥 무라!',
};
