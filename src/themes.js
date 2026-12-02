// 화면 색 테마(컬러칩)예요. ui는 CSS 변수, scene은 3D 장면 색이에요.
// 주소에 ?theme=<이름> 을 붙이면 그 테마로 열려요. 고른 테마는 이 브라우저에 저장돼요.

export const THEMES = {
  summer: {
    name: '여름 마당', desc: '크림 종이와 주황 단추, 맑은 한낮',
    chips: ['#fffaf0', '#e2572b', '#2f8a5b', '#8a5a2b', '#f2b705', '#8cc4e8'],
    ui: {
      btn: '#fffaf0', 'btn-ink': '#2d2a22', 'btn-line': '#e0cfa9', 'card-ink': '#2d2a22',
      page: '#cfe3df', panel: 'rgba(255,250,238,.94)', 'panel-line': '#e0cfa9', 'panel-shadow': 'rgba(120,90,40,.18)',
      ink: '#2d2a22', muted: '#6b6352', title: '#a83a15', soft: '#f1e5c6',
      accent: '#e2572b', 'accent-d': '#a83a15', 'accent-ink': '#fff7ed', go: '#2f8a5b', 'go-d': '#1c5c3b',
      'tray-a': '#a8743f', 'tray-b': '#8a5a2b', 'tray-d': '#5e3b18', 'tray-ink': '#fbe9c6',
      card: '#fffaf0', 'card-line': '#e8d3a8', gold: '#f2b705',
      'screen-a': 'rgba(255,250,235,.9)', 'screen-b': 'rgba(246,232,200,.96)',
      bubble: '#ffffff', 'bubble-ink': '#2d2a22', 'bubble-line': '#2d2a22', angry: '#ffe14d', 'angry-ink': '#8a1c0c',
    },
    scene: {
      sky: ['#8cc4e8', '#cfe6ea', '#eef0dc'], fog: '#dfe9de', exposure: 1.08,
      hemi: ['#fff4e0', '#9c8a62', .75], sun: ['#ffe2b8', 2.6], fill: '#c9dcff',
      grass: '#ffffff', dirt: '#ffffff', hills: ['#7ea36a', '#8fa8a8'], leaves: ['#4f7a3a', '#5f8c42', '#3f6a33'],
    },
  },
  dancheong: {
    name: '단청 군청', desc: '맑은 군청 판에 단청 주홍·옥색·금색',
    chips: ['#1c3584', '#f0532f', '#1fb39f', '#f5c242', '#fff8e8', '#7fb3d5'],
    ui: {
      btn: '#24409a', 'btn-ink': '#fff8e8', 'btn-line': '#4e74d6', 'card-ink': '#1c3584',
      page: '#16296a', panel: 'rgba(28,53,132,.93)', 'panel-line': '#4e74d6', 'panel-shadow': 'rgba(6,14,48,.45)',
      ink: '#fff8e8', muted: '#c9d4f2', title: '#f7c948', soft: '#2a4aa8',
      accent: '#f0532f', 'accent-d': '#a8301a', 'accent-ink': '#fff8e8', go: '#1fb39f', 'go-d': '#0f7d6e',
      'tray-a': '#2446a6', 'tray-b': '#1c3584', 'tray-d': '#0d1c52', 'tray-ink': '#e6ecff',
      card: '#fff8e8', 'card-line': '#f5c242', gold: '#f5c242',
      'screen-a': 'rgba(36,70,166,.9)', 'screen-b': 'rgba(18,36,96,.97)',
      bubble: '#fff8e8', 'bubble-ink': '#1c3584', 'bubble-line': '#1c3584', angry: '#f0532f', 'angry-ink': '#fff8e8',
    },
    scene: {
      sky: ['#5f9fe0', '#bcd8ec', '#f4ead2'], fog: '#dbe3dc', exposure: 1.06,
      hemi: ['#f6efe0', '#6b6a5a', .74], sun: ['#fff0d2', 2.75], fill: '#9fb6f0',
      grass: '#c4dcae', dirt: '#f7ecd6', hills: ['#5f9a6a', '#7f9bc0'], leaves: ['#3f7a4a', '#4f8c52', '#2f6a3e'],
    },
  },
  pastel: {
    name: '말랑 파스텔', desc: '장난감 같은 민트·복숭아·라일락',
    chips: ['#fff7fb', '#ff7aa2', '#4cc9a6', '#b8a6e8', '#ffd166', '#a8d8ff'],
    ui: {
      btn: '#ffffff', 'btn-ink': '#3b3355', 'btn-line': '#f1d3e2', 'card-ink': '#3b3355',
      page: '#e8f4ff', panel: 'rgba(255,247,251,.94)', 'panel-line': '#f1d3e2', 'panel-shadow': 'rgba(150,90,140,.18)',
      ink: '#3b3355', muted: '#7a7092', title: '#e0527f', soft: '#fbe7f0',
      accent: '#ff7aa2', 'accent-d': '#d64f7b', 'accent-ink': '#ffffff', go: '#4cc9a6', 'go-d': '#2e9a7c',
      'tray-a': '#c9b9f2', 'tray-b': '#b8a6e8', 'tray-d': '#8a76c8', 'tray-ink': '#ffffff',
      card: '#ffffff', 'card-line': '#f1d3e2', gold: '#ffc23d',
      'screen-a': 'rgba(255,247,251,.9)', 'screen-b': 'rgba(232,244,255,.96)',
      bubble: '#ffffff', 'bubble-ink': '#3b3355', 'bubble-line': '#3b3355', angry: '#ffd166', 'angry-ink': '#b0234f',
    },
    scene: {
      sky: ['#9fd3ff', '#d6ecff', '#ffe9f2'], fog: '#f2e9f2', exposure: 1.16,
      hemi: ['#fff0f6', '#b39ac8', .85], sun: ['#fff1e0', 2.4], fill: '#d8c8ff',
      grass: '#e2f7d8', dirt: '#ffe9dc', hills: ['#9fd2a6', '#b9c4e8'], leaves: ['#6cc08a', '#86d39a', '#5aae7a'],
    },
  },
  retro: {
    name: '레트로 노을', desc: '자두색 판에 주황·청록, 늘 해 질 녘',
    chips: ['#2a1e33', '#ff8c42', '#23b5a8', '#ffc857', '#ffe8cc', '#f6a96b'],
    ui: {
      btn: '#3b2b47', 'btn-ink': '#ffe8cc', 'btn-line': '#5d4670', 'card-ink': '#2a1e33',
      page: '#2a1e33', panel: 'rgba(42,30,51,.92)', 'panel-line': '#4d3a5c', 'panel-shadow': 'rgba(0,0,0,.35)',
      ink: '#ffe8cc', muted: '#c9b3b0', title: '#ffc857', soft: '#3b2b47',
      accent: '#ff8c42', 'accent-d': '#b8541a', 'accent-ink': '#2a1e33', go: '#23b5a8', 'go-d': '#147a71',
      'tray-a': '#3d2a4a', 'tray-b': '#2a1e33', 'tray-d': '#170f1d', 'tray-ink': '#ffe8cc',
      card: '#ffe8cc', 'card-line': '#ff8c42', gold: '#ffc857',
      'screen-a': 'rgba(42,30,51,.86)', 'screen-b': 'rgba(24,16,30,.96)',
      bubble: '#ffe8cc', 'bubble-ink': '#2a1e33', 'bubble-line': '#2a1e33', angry: '#ff8c42', 'angry-ink': '#2a1e33',
    },
    scene: {
      sky: ['#6b5a9c', '#f0a07a', '#ffd9a0'], fog: '#f2c39a', exposure: 1.0,
      hemi: ['#ffd2b0', '#6a4a6a', .65], sun: ['#ffb070', 2.8], fill: '#8f8cd8',
      grass: '#f0cf98', dirt: '#ffd4b0', hills: ['#8a7a6a', '#8a7ea8'], leaves: ['#5a7a3a', '#6f8a42', '#4a6a33'],
    },
  },
  forest: {
    name: '이끼 감빛', desc: '짙은 이끼색 판에 감 주황, 싱그러운 초록',
    chips: ['#263d2f', '#f28b30', '#8fbf4d', '#6b4a2f', '#f1ead6', '#bcd9c8'],
    ui: {
      btn: '#31503d', 'btn-ink': '#f1ead6', 'btn-line': '#4a6e55', 'card-ink': '#263d2f',
      page: '#263d2f', panel: 'rgba(38,61,47,.92)', 'panel-line': '#3f5e49', 'panel-shadow': 'rgba(0,0,0,.3)',
      ink: '#f1ead6', muted: '#bcc5b0', title: '#f2b25c', soft: '#31503d',
      accent: '#f28b30', 'accent-d': '#b25a12', 'accent-ink': '#20140a', go: '#8fbf4d', 'go-d': '#5d8a26',
      'tray-a': '#7a5636', 'tray-b': '#6b4a2f', 'tray-d': '#3e2a19', 'tray-ink': '#f1ead6',
      card: '#f1ead6', 'card-line': '#d8c9a0', gold: '#f2c14e',
      'screen-a': 'rgba(38,61,47,.86)', 'screen-b': 'rgba(24,40,30,.96)',
      bubble: '#f1ead6', 'bubble-ink': '#263d2f', 'bubble-line': '#263d2f', angry: '#f28b30', 'angry-ink': '#20140a',
    },
    scene: {
      sky: ['#9cc8b8', '#d2e6da', '#f0ecd6'], fog: '#d4e2d2', exposure: 1.05,
      hemi: ['#f4f0dc', '#6f7a52', .75], sun: ['#ffe6bf', 2.6], fill: '#b8d8c8',
      grass: '#a8d890', dirt: '#f0e4cc', hills: ['#5f9a5a', '#7fa39a'], leaves: ['#3f7a3a', '#55913f', '#2f6a33'],
    },
  },
};
export const THEME_ORDER = ['dancheong', 'summer', 'pastel', 'retro', 'forest'];
export const DEFAULT_THEME = 'dancheong'; // 2026-12-02 San이 고른 기본 테마
