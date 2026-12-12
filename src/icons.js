// 낮잠 지도 카드에 쓰는 게임 아이콘이에요. 이모지 대신 직접 그린 SVG예요.
// 64×64 칸, 굵은 갈색 테두리와 밝은 면, 아래쪽 그늘 한 겹으로 통일했어요.
const O = '#4a3020'; // 테두리 (11차: 얇고 부드럽게)
const svg = (body, label) => `<svg class="gi" viewBox="0 0 64 64" role="img" aria-label="${label}"><ellipse cx="32" cy="58" rx="18" ry="3.2" fill="rgba(0,0,0,.14)"/>${body}</svg>`;
const S = `stroke="${O}" stroke-width="1.76" stroke-linejoin="round" stroke-linecap="round"`;

export const ICONS = {
  // 1판 몸빼 → 소쿠리
  basket: svg(`
    <path d="M10 34 Q32 62 54 34 Z" fill="#d9a35a" ${S}/>
    <path d="M14 40 L50 40 M18 47 L46 47" stroke="#a8742f" stroke-width="1.32" fill="none"/>
    <path d="M20 34 L24 12 L32 15 L40 12 L44 34 Z" fill="#e8508a" ${S}/>
    <circle cx="27" cy="22" r="2.6" fill="#ffd1e3"/><circle cx="37" cy="26" r="2.6" fill="#ffd1e3"/><circle cx="31" cy="30" r="2" fill="#ffe14d"/>
    <path d="M32 15 L32 30" stroke="${O}" stroke-width="1.32"/>
    <path d="M8 34 L56 34" ${S} fill="none"/>`, '소쿠리'),
  // 2판 고무신 → 댓돌
  stone: svg(`
    <path d="M8 46 Q10 38 20 38 L46 38 Q56 38 56 46 L54 52 L10 52 Z" fill="#b9b3a6" ${S}/>
    <path d="M14 38 Q14 22 30 24 Q38 25 44 30 Q52 33 52 37 L50 40 L16 40 Z" fill="#2c2c34" ${S}/>
    <path d="M22 29 Q30 26 40 31" stroke="#6f6f80" stroke-width="1.43" fill="none"/>
    <path d="M47 14 l3 6 l6 1 l-4.5 4 l1 6 l-5.5 -3 l-5.5 3 l1 -6 l-4.5 -4 l6 -1 Z" fill="#ffd23f" ${S}/>`, '고무신과 댓돌'),
  // 3판 확성기
  broadcast: svg(`
    <rect x="29" y="30" width="6" height="24" rx="2" fill="#8c95a6" ${S}/>
    <path d="M14 20 L34 12 L34 40 L14 32 Z" fill="#f2f2f2" ${S}/>
    <rect x="8" y="20" width="8" height="12" rx="2" fill="#9aa3b5" ${S}/>
    <path d="M42 18 Q48 26 42 34 M48 13 Q58 26 48 39" fill="none" stroke="#ff7a2f" stroke-width="1.98" stroke-linecap="round"/>
    <path d="M22 28 L28 30" stroke="#d6342c" stroke-width="1.65"/>`, '확성기'),
  // 4판 소나기 전 처마
  eave: svg(`
    <path d="M6 30 L32 14 L58 30 Z" fill="#4d7fbf" ${S}/>
    <rect x="14" y="30" width="36" height="22" fill="#f4e4c4" ${S}/>
    <rect x="27" y="38" width="10" height="14" fill="#a8742f" ${S}/>
    <path d="M20 4 Q14 4 14 9 Q8 9 9 14 L34 14 Q38 9 32 8 Q30 3 20 4 Z" fill="#ffffff" ${S}/>
    <path d="M14 18 l-2 5 M22 18 l-2 5 M30 18 l-2 5" stroke="#38a0e8" stroke-width="1.65" stroke-linecap="round"/>`, '처마와 소나기'),
  // 5판 뻥튀기 펑!
  wake: svg(`
    <path d="M32 4 L37 18 L52 12 L45 26 L60 32 L45 37 L52 52 L37 45 L32 60 L27 45 L12 52 L19 37 L4 32 L19 26 L12 12 L27 18 Z" fill="#ffd23f" ${S}/>
    <path d="M32 16 L35 25 L44 21 L40 30 L48 33 L40 36 L43 44 L35 40 L32 48 L29 40 L21 44 L24 36 L16 33 L24 30 L20 21 L29 25 Z" fill="#ff6b3d"/>
    <circle cx="32" cy="32" r="6" fill="#fff7dc" ${S}/>`, '뻥튀기 폭발'),
  // 6판 주전자
  defuse: svg(`
    <path d="M22 8 Q26 2 22 -2 M32 8 Q36 2 32 -2" transform="translate(4 6)" fill="none" stroke="#e8eef5" stroke-width="1.87" stroke-linecap="round"/>
    <path d="M14 50 Q10 30 32 28 Q54 30 50 50 Z" fill="#cfd6df" ${S}/>
    <path d="M48 38 L60 28 L58 34 L50 44" fill="#cfd6df" ${S}/>
    <path d="M18 34 Q8 34 10 44" fill="none" ${S}/>
    <rect x="26" y="22" width="12" height="7" rx="3" fill="#2c2c34" ${S}/>
    <path d="M16 44 L48 44" stroke="#9aa3b5" stroke-width="1.32"/>
    <path d="M12 52 L52 52 L48 58 L16 58 Z" fill="#ff6b3d" ${S}/>`, '주전자'),
  // 14판 시장 아치와 유모차
  exit: svg(`
    <path d="M6 58 V18 Q32 2 58 18 V58" fill="none" stroke="#d94f3a" stroke-width="6" stroke-linejoin="round"/>
    <rect x="14" y="12" width="36" height="9" rx="2" fill="#e8b84a" ${S}/>
    <rect x="22" y="34" width="20" height="14" rx="2" fill="#2f4aa8" ${S}/>
    <circle cx="25" cy="52" r="3.5" fill="#fff8e6" ${S}/><circle cx="39" cy="52" r="3.5" fill="#fff8e6" ${S}/>
    <path d="M42 34 L46 28" ${S}/>`, '아치'),
  // 13판 자물쇠와 말풍선
  whisper: svg(`
    <path d="M8 10 H40 Q46 10 46 16 V28 Q46 34 40 34 H22 L14 42 V34 H8 Q4 34 4 28 V16 Q4 10 8 10 Z" fill="#fff8e6" ${S}/>
    <path d="M14 22 H36" stroke="#7c3aed" stroke-width="2.4" stroke-dasharray="3 4" stroke-linecap="round"/>
    <rect x="32" y="38" width="26" height="20" rx="3" fill="#e8b84a" ${S}/>
    <path d="M37 38 V32 Q45 24 53 32 V38" fill="none" ${S}/>
    <circle cx="45" cy="48" r="3" fill="${O}"/>`, '자물쇠'),
  // 12판 공중전화와 엽전
  phone: svg(`
    <rect x="14" y="6" width="30" height="52" rx="4" fill="#d94f3a" ${S}/>
    <rect x="19" y="12" width="20" height="16" rx="2" fill="#bfe3f2" ${S}/>
    <path d="M22 34 Q20 44 24 46 L34 46 Q38 44 36 34" fill="#2c2c34" ${S}/>
    <circle cx="48" cy="46" r="10" fill="#e8b84a" ${S}/>
    <rect x="45" y="43" width="6" height="6" fill="#fff8e6" ${S}/>`, '공중전화'),
  // 11판 좌판 정리: 감·김치·고무신 세 칸
  sort: svg(`
    <rect x="6" y="38" width="52" height="18" rx="3" fill="#a77b4a" ${S}/>
    <circle cx="18" cy="30" r="8" fill="#f07a1a" ${S}/>
    <path d="M14 23 L22 23" stroke="#4d6b2a" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M28 34 Q32 20 38 34 Z" fill="#d94f3a" ${S}/>
    <path d="M42 36 Q44 28 54 30 Q58 34 54 37 Z" fill="#2c2c34" ${S}/>`, '좌판'),
  // 10판 쌀자루 + 쿵더쿵 (소리 묻기)
  mask: svg(`
    <path d="M18 24 Q16 16 22 14 L42 14 Q48 16 46 24 L50 52 Q50 58 44 58 L20 58 Q14 58 14 52 Z" fill="#efe4c8" ${S}/>
    <path d="M20 18 L44 18" stroke="${O}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M24 36 L40 36 M26 44 L38 44" stroke="#b5482f" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M6 30 Q2 36 6 42 M58 30 Q62 36 58 42" fill="none" stroke="#e8a33a" stroke-width="2.4" stroke-linecap="round"/>`, '쌀자루'),
  // 7판 가락지 (만드는 중)
  find: svg(`
    <ellipse cx="32" cy="36" rx="18" ry="16" fill="none" stroke="${O}" stroke-width="6.05"/>
    <ellipse cx="32" cy="36" rx="18" ry="16" fill="none" stroke="#ffcf3a" stroke-width="3.3"/>
    <path d="M22 24 Q28 20 34 22" stroke="#fff6c2" stroke-width="1.65" fill="none" stroke-linecap="round"/>
    <path d="M48 8 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" fill="#ffffff" ${S}/>`, '금가락지'),
  // 8판 장난 (리어카 바퀴와 번개)
  sabotage: svg(`
    <circle cx="24" cy="40" r="14" fill="#6b4a2b" ${S}/><circle cx="24" cy="40" r="5" fill="#d9a35a" ${S}/>
    <path d="M24 26 L24 54 M10 40 L38 40" stroke="#d9a35a" stroke-width="1.32"/>
    <path d="M44 6 L34 30 L44 30 L38 52 L58 22 L47 22 L54 6 Z" fill="#ffd23f" ${S}/>`, '철수의 장난'),
  // 9판 자장가 (음표)
  melody: svg(`
    <path d="M24 46 L24 14 L50 8 L50 40" fill="none" ${S} stroke-width="2.2"/>
    <path d="M24 14 L50 8 L50 16 L24 22 Z" fill="${O}"/>
    <ellipse cx="18" cy="47" rx="8" ry="6" fill="#ff8fc8" ${S}/>
    <ellipse cx="44" cy="41" rx="8" ry="6" fill="#7fd0ff" ${S}/>
    <path d="M8 18 q4 -6 8 0 q4 6 8 0" fill="none" stroke="#ffd23f" stroke-width="1.65" stroke-linecap="round"/>`, '자장가'),
  lock: svg(`
    <path d="M20 30 L20 20 Q20 8 32 8 Q44 8 44 20 L44 30" fill="none" ${S} stroke-width="2.75"/>
    <path d="M20 30 L20 20 Q20 8 32 8 Q44 8 44 20 L44 30" fill="none" stroke="#c6ccd6" stroke-width="1.1"/>
    <rect x="12" y="28" width="40" height="28" rx="6" fill="#ffc542" ${S}/>
    <circle cx="32" cy="40" r="4" fill="${O}"/><path d="M32 42 L32 49" stroke="${O}" stroke-width="1.98" stroke-linecap="round"/>`, '잠김'),
  soon: svg(`
    <path d="M22 54 L28 12 L36 12 L42 54 Z" fill="#ff7a2f" ${S}/>
    <path d="M26 28 L38 28 M24 42 L40 42" stroke="#fff6df" stroke-width="2.75"/>
    <rect x="14" y="52" width="36" height="6" rx="2" fill="#5a5a66" ${S}/>`, '만드는 중'),
};

// ── 화면 단추용 작은 아이콘 (24칸, 글자색을 따라가요) ──
const ui = (d, label) => `<svg class="ui-i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.21" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const UI = {
  gear: ui('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9"/><circle cx="12" cy="12" r="6.4"/>'),
  map: ui('<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>'),
  hand: ui('<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10.5V6a1.5 1.5 0 0 1 3 0v7.5c0 4-2.5 6.5-6 6.5-2.6 0-4.2-1.4-5.4-3.6L3.8 13a1.4 1.4 0 0 1 2.3-1.5L8 14"/>'),
  rotL: ui('<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 3.5v5h5"/>'),
  rotR: ui('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.5v5h-5"/>'),
  sound: ui('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  mute: ui('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'),
  phone: ui('<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M11 17.5h2"/>'),
  close: ui('<path d="M6 6l12 12M18 6 6 18"/>'),
  chev: ui('<path d="M6 9.5l6 6 6-6"/>'),
  info: ui('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.1"/>'),
  trash: ui('<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>'),
  help: ui('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.6 2.6 0 1 1 3.4 2.5c-.7.3-1 .8-1 1.5v.7"/><path d="M12 17.2v.1"/>'),
};

// ── 할매 잠 게이지 얼굴 5단계 (쿨쿨 → 뒤척 → 움찔 → 부글부글 → 깼다) ──
const face = (eyes, mouth, extra = '', skin = '#f6d3b5') => `<svg class="gface" viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="20" cy="16" r="9" fill="#d9d9de" stroke="${O}" stroke-width="1.43"/><circle cx="44" cy="16" r="9" fill="#d9d9de" stroke="${O}" stroke-width="1.43"/><circle cx="32" cy="11" r="9" fill="#d9d9de" stroke="${O}" stroke-width="1.43"/>
  <circle cx="32" cy="36" r="21" fill="${skin}" stroke="${O}" stroke-width="1.65"/>
  <path d="M13 28 Q16 14 32 16 Q48 14 51 28 Q46 22 32 23 Q18 22 13 28Z" fill="#d9d9de" stroke="${O}" stroke-width="1.43" stroke-linejoin="round"/>
  <circle cx="18" cy="42" r="4" fill="#ff9aa8" opacity=".6"/><circle cx="46" cy="42" r="4" fill="#ff9aa8" opacity=".6"/>
  ${eyes}${mouth}${extra}</svg>`;
const E = 'stroke="#3a2412" stroke-width="1.65" stroke-linecap="round" fill="none"';
export const FACES_SVG = {
  calm: face(`<path d="M20 35 Q24 39 28 35M36 35 Q40 39 44 35" ${E}/>`, `<ellipse cx="32" cy="47" rx="3" ry="2.4" fill="#3a2412"/>`, `<text x="50" y="12" font-size="12" font-family="Jua,sans-serif" fill="#7cc8ff" stroke="#3a2412" stroke-width="1.1">z</text>`),
  stir: face(`<path d="M20 36 Q24 38 28 36M36 34 L44 35" ${E}/>`, `<path d="M28 48 Q32 46 36 48" ${E}/>`, `<path d="M52 26 q3 4 0 7 q-3-3 0-7z" fill="#7cc8ff" stroke="#3a2412" stroke-width="1.1"/>`),
  warn: face(`<path d="M19 33 L28 35M45 33 L36 35" ${E}/><circle cx="24" cy="38" r="2.2" fill="#3a2412"/><circle cx="40" cy="38" r="2.2" fill="#3a2412"/>`, `<path d="M27 49 L37 49" ${E}/>`, `<path d="M52 24 q4 5 0 9 q-4-4 0-9z" fill="#7cc8ff" stroke="#3a2412" stroke-width="1.1"/><path d="M11 26 q3 4 0 7 q-3-3 0-7z" fill="#7cc8ff" stroke="#3a2412" stroke-width="1.1"/>`),
  hot: face(`<path d="M18 31 L28 35M46 31 L36 35" ${E}/><circle cx="24" cy="39" r="2.4" fill="#3a2412"/><circle cx="40" cy="39" r="2.4" fill="#3a2412"/>`, `<path d="M26 50 Q32 45 38 50" ${E}/>`, `<g stroke="#e23b3b" stroke-width="1.65" stroke-linecap="round" fill="none"><path d="M46 8 q0 5 5 5M56 8 q0 5-5 5M46 18 q0-5 5-5M56 18 q0-5-5-5"/></g>`, '#ffb79a'),
  wake: face(`<circle cx="24" cy="36" r="5" fill="#fff" stroke="#3a2412" stroke-width="1.43"/><circle cx="40" cy="36" r="5" fill="#fff" stroke="#3a2412" stroke-width="1.43"/><circle cx="24" cy="36" r="2" fill="#3a2412"/><circle cx="40" cy="36" r="2" fill="#3a2412"/>`, `<ellipse cx="32" cy="49" rx="5" ry="4.5" fill="#7a2a20" stroke="#3a2412" stroke-width="1.32"/>`, `<path d="M8 10 L14 16M56 10 L50 16M32 0 L32 6" stroke="#ffd23f" stroke-width="1.87" stroke-linecap="round"/>`, '#ffc2a0'),
};

// 낮잠 지도 카드 그림 (26차): 판마다 컨셉 소품을 생성 AI 그림 한 장(4×4)으로 그린 뒤 하나씩 잘라 투명 WebP로 넣었어요.
// 원본 시트와 자르는 법은 img/stage/README.md에 있어요. 위의 SVG는 작은 자리(장 칸 자물쇠 등)에 계속 써요.
const ART_GOALS = ['basket', 'stone', 'broadcast', 'eave', 'wake', 'defuse', 'find', 'sabotage', 'melody', 'mask', 'sort', 'phone', 'whisper', 'exit', 'gam', 'lock', 'soon'];
export const stageArt = (goal, label = '') => `<img class="gi gi-art" src="img/stage/${ART_GOALS.includes(goal) ? goal : 'basket'}.webp" alt="${label}" width="256" height="256" decoding="async" draggable="false">`;
