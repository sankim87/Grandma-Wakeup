// 판 시작 잠꼬대 컷씬과 할매 기상 컷씬 목록이에요.
// 판을 시작할 때마다, 할매가 깰 때마다 아래 목록에서 겹치지 않게 돌려 가며 하나씩 골라요.
// 말풍선은 2줄, 줄마다 14자 안쪽으로 써요. 문자열 대신 { A, C } 를 주면 할매 시안마다 대사가 달라져요.
//
// 잠꼬대 박자(beat): e 표정, say 대사, ms 머무는 시간, sfx 효과음, fx 연출
//   fx: 'z' Z 몇 개 / 'flinch' 몸 들썩 / 'sweat' 땀 / 'vein' 핏대 / 'peek' 한쪽 눈 번쩍 + 코골이 뚝 / 'close' 얼굴로 바짝
// 기상 컷씬:
//   pre  — 벌떡 일어나기 전 박자(잠꼬대와 같은 꼴)
//   line — 일어나서 호통치는 첫 대사, after — 3초쯤 뒤에 바꿔 띄우는 둘째 대사
//   moves — 깨기 시작한 뒤 몇 초(at)에 할 동작. 1.3초에 다 일어서고, 3초쯤 숨을 고르고, 4초에 끝나요.
//     clip 동작 이름(KayKit 동작), loop 반복, speed 빠르기, e 표정, sfx 효과음, fx 'shake'·'stomp'·'sweat'·'vein'·'zoom'·'dust', text 머리 위 글자
//   hold — 기본 4초 뒤에 더 머무는 시간(ms)
//   avoid — 이 판 목표(goal)에서는 쓰지 않아요

export const SLEEP_TALKS = [
  { id: 'mumble', name: '밥 걱정', beats: [
    { e: 'stir', say: { A: '음냐… 이 바람막이\n오만 원 아이다…', C: '음냐… 고추 다 땄나…' }, sfx: 'mumble', ms: 1500 },
  ] },
  { id: 'snore-choke', name: '코골다 켁', beats: [
    { e: 'sleep', say: '드르렁… 퓨우…\n드르렁…', sfx: 'snore', fx: 'z', ms: 1200 },
    { e: 'stir', say: '커헉! …음냐…\n…드르렁…', sfx: 'stir', fx: 'flinch', ms: 1300 },
  ] },
  { id: 'hwatu', name: '화투 꿈', beats: [
    { e: 'smug', say: '광 팔아라… 음냐…\n고! 한 번 더 고!', sfx: 'mumble', ms: 1400 },
    { e: 'pleased', say: '…이 판은 할매\n끼다… 쿨쿨…', sfx: 'mumble', ms: 1200 },
  ] },
  { id: 'scold-dream', name: '꿈에서 혼냄', beats: [
    { e: 'grumble', say: '이노무 시끼…\n거 딱 서래이…', sfx: 'grumble', fx: 'vein', ms: 1400 },
    { e: 'sleep', say: '…그래도 밥은\n뭇나… 음냐…', sfx: 'mumble', ms: 1200 },
  ] },
  { id: 'peek', name: '실눈 뜨기', beats: [
    { e: 'oing', say: '…누고?', sfx: 'oing', fx: 'peek', ms: 1100 },
    { e: 'sleep', say: '…아이가… 바람이네…\n쿨쿨…', sfx: 'snore', fx: 'z', ms: 1300 },
  ] },
  { id: 'grandpa', name: '영감 꿈', beats: [
    { e: 'pleased', say: '영감… 오랜만이네…\n얼굴 좋아 비네…', sfx: 'mumble', ms: 1500 },
    { e: 'stir', say: '…와 벌써 가노…\n음냐…', sfx: 'mumble', ms: 1200 },
  ], avoid: ['melody'] },
  { id: 'watermelon', name: '수박 꿈', beats: [
    { e: 'pleased', say: '쩝쩝… 수박\n시원타…', sfx: 'mumble', ms: 1300 },
    { e: 'stir', say: '…씨는 퉤 뱉어래이,\n배꼽에 수박 난다…', sfx: 'mumble', ms: 1400 },
  ] },
  { id: 'drama', name: '연속극 꿈', beats: [
    { e: 'angry', say: '저 시어매 저거…\n못돼 처묵었네!', sfx: 'grumble', fx: 'vein', ms: 1400 },
    { e: 'sleep', say: '…내일 또 해 주나…\n쿨쿨…', sfx: 'snore', ms: 1200 },
  ] },
  { id: 'grandkid', name: '손주 자랑', beats: [
    { e: 'pleased', say: '우리 손주가 서울서\n출세했다 카이…', sfx: 'mumble', ms: 1500 },
    { e: 'smug', say: '…명절엔 꼭 온나…\n음냐…', sfx: 'mumble', ms: 1200 },
  ] },
  { id: 'trot', name: '흥얼흥얼', beats: [
    { e: 'pleased', say: '(흥얼) 띠리리 띠리~\n음냐…', sfx: 'trot', ms: 1500 },
    { e: 'sleep', say: '…뽕짝이 최고다…\n드르렁…', sfx: 'snore', fx: 'z', ms: 1200 },
  ], avoid: ['melody', 'whisper'] },
  { id: 'kimchi', name: '김장 걱정', beats: [
    { e: 'grumble', say: '배추 절여 놨나…\n소금 더 쳐래이…', sfx: 'grumble', ms: 1400 },
    { e: 'sleep', say: '…쪼매만 더\n자고…', sfx: 'snore', fx: 'z', ms: 1100 },
  ], avoid: ['sort'] },
];

// 특정 판은 판 이야기와 이어지는 잠꼬대를 그대로 써요. (main.js에서 LINES와 연결)
export const STAGE_TALK_GOALS = ['wake', 'sabotage', 'melody'];

export const WAKE_SCENES = [
  { id: 'classic', name: '벌떡 호통',
    line: '아이고 이 문디 자식아!\n할매 잠 다 깼다 아이가!' },
  { id: 'double-take', name: '실눈 → 벌떡',
    pre: [
      { e: 'oing', say: '…?', sfx: 'oing', fx: 'peek', ms: 900 },
      { e: 'shock', say: '……!!', sfx: 'heartbeat', fx: 'close', ms: 700 },
    ],
    line: '이노무 시끼!\n니 거기 딱 서래이!' },
  { id: 'hoe-chase', name: '호미·빗자루 휘두르기',
    line: { A: '니 거 딱 서래이! 오늘\n빗자루 맛 좀 볼래?', C: '니 거 딱 서래이! 오늘\n호미 맛 좀 볼래?' },
    moves: [
      { at: 1.32, clip: '1H_Melee_Attack_Chop', speed: 1.3, e: 'angry', sfx: 'swoosh' },
      { at: 2.15, clip: '1H_Melee_Attack_Chop', speed: 1.3, sfx: 'swoosh', fx: 'shake' },
      { at: 3.1, e: 'grumble' },
    ] },
  { id: 'stretch', name: '기지개 켜다 버럭',
    line: '하아암… 잘 잤…',
    after: '…가만, 누가 깨웠노?!\n이 문디 자식아!',
    moves: [
      { at: 1.32, clip: 'Spellcast_Raise', speed: 1.1, e: 'pleased', sfx: 'mumble' },
      { at: 3.1, clip: 'Cheer', speed: 1.5, e: 'angry', sfx: 'drum', fx: 'vein' },
      { at: 4.6, clip: 'Idle', e: 'grumble' },
    ], hold: 1300 },
  { id: 'startle', name: '깜짝 뒷걸음',
    line: '아이고 깜짝이야!\n심장 떨어질 뻔했다!',
    after: '…이노무 시끼,\n할매 잡을 일 있나!',
    moves: [
      { at: 1.32, clip: 'Hit_A', speed: .9, e: 'shock', fx: 'sweat' },
      { at: 2.0, clip: 'Dodge_Backward', speed: .7, sfx: 'thud' },
      { at: 3.1, clip: 'Cheer', speed: 1.4, e: 'angry', sfx: 'drum' },
      { at: 4.4, clip: 'Idle', e: 'grumble' },
    ], hold: 900 },
  { id: 'point', name: '손가락질',
    line: '니! 그래, 니 말이다!\n이 문디 자식아!',
    moves: [
      { at: 1.32, clip: '1H_Ranged_Aiming', loop: true, speed: .8, e: 'angry', fx: 'zoom', sfx: 'drum' },
      { at: 3.1, clip: 'Idle', e: 'grumble' },
    ] },
  { id: 'stomp', name: '발 동동',
    line: '아이고 내 팔자야!\n잠 한숨 몬 자나!',
    moves: [
      { at: 1.32, clip: 'Jump_Full_Short', speed: 1.5, e: 'angry' },
      { at: 1.95, fx: 'stomp', sfx: 'thud' },
      { at: 2.1, clip: 'Jump_Full_Short', speed: 1.5 },
      { at: 2.75, fx: 'stomp', sfx: 'thud', text: '쿵!' },
      { at: 3.1, clip: 'Idle', e: 'grumble' },
    ] },
  { id: 'dream-lost', name: '꿈 날아감',
    line: '염병할… 꿈에 니 할배\n나왔는데 다 날아갔다!',
    moves: [
      { at: 1.32, clip: 'Hit_B', speed: .8, e: 'grumble' },
      { at: 2.2, clip: 'Cheer', speed: 1.3, e: 'angry', sfx: 'drum' },
      { at: 3.1, clip: 'Idle', e: 'grumble' },
    ] },
  { id: 'worry', name: '욕하고 걱정',
    line: '이노무 시끼!\n뭐 하는 짓이고!',
    after: '…그래도 다친 데는\n없재? 밥은 뭇나?',
    moves: [
      { at: 3.1, clip: 'Idle', e: 'pleased', sfx: 'mumble' },
    ], hold: 900 },
  { id: 'kick', name: '발길질 시늉',
    line: '썩을 노무 거!\n궁디를 차 삘라!',
    moves: [
      { at: 1.32, clip: 'Unarmed_Melee_Attack_Kick', speed: 1, e: 'angry', sfx: 'swoosh' },
      { at: 1.8, fx: 'dust' },
      { at: 2.4, clip: 'Unarmed_Melee_Attack_Kick', speed: 1.1, sfx: 'swoosh', fx: 'shake' },
      { at: 3.1, clip: 'Idle', e: 'grumble' },
    ] },
];

// 고른 차례를 저장해서, 목록을 한 바퀴 다 볼 때까지 같은 장면이 다시 나오지 않게 해요.
// bag = 남은 장면 id, last = 바로 전 장면 id. 한 바퀴 돌면 다시 섞되 바로 전 장면은 처음에 오지 않게 해요.
export function drawScene(list, store, key, goal) {
  const ok = list.filter(s => !(s.avoid || []).includes(goal));
  if (!ok.length) return list[0];
  const st = store[key] ||= { bag: [], last: null };
  st.bag = st.bag.filter(id => ok.some(s => s.id === id));
  if (!st.bag.length) {
    st.bag = ok.map(s => s.id).sort(() => Math.random() - .5);
    if (st.bag.length > 1 && st.bag[0] === st.last) st.bag.push(st.bag.shift());
  }
  const id = st.bag.shift(); st.last = id;
  return ok.find(s => s.id === id);
}
export const lineFor = (l, variant) => (l && typeof l === 'object' ? (l[variant] || l.C || l.A) : l) || '';
