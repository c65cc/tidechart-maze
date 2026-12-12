// Tidechart — the three charts of the sunken maze, easiest first.
// Each chart changes the rules, not just the size: flooded floors slow
// you, wardens hunt faster, and cracked walls beg for a pick.

export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 28, y: 28, width: 884, height: 664 };
export const PANEL = { x: 932, y: 28, width: 320, height: 664 };

export const LEVELS = [
  {
    name: 'Chart I — The Mossy Threshold',
    short: 'Mossy Threshold',
    cols: 21, rows: 15, seed: 1207,
    keys: 2, stars: 5, torches: 1, picks: 1, cracked: 3,
    wardens: 1, wardenSpeed: 1.8, chaseRadius: 3,
    water: 0, braid: 0.10, hints: 3, par: 75,
    theme: {
      deep: '#0a2027', floorA: '#173f3a', floorB: '#143832',
      wall: '#2e6b5e', wallTop: '#4b9680', wallEdge: '#0d2b26',
      accent: '#7fd8a4', glow: '#ffe9a8', panel: '#0d2b30',
    },
    intro: 'Two brass tide-keys. One sleepy warden. Chart every corridor.',
  },
  {
    name: 'Chart II — The Flooded Vault',
    short: 'Flooded Vault',
    cols: 25, rows: 17, seed: 4413,
    keys: 3, stars: 7, torches: 2, picks: 2, cracked: 5,
    wardens: 2, wardenSpeed: 2.2, chaseRadius: 4,
    water: 26, braid: 0.08, hints: 3, par: 120,
    theme: {
      deep: '#081a2e', floorA: '#173a5c', floorB: '#13324f',
      wall: '#2c5d8a', wallTop: '#4f8fc0', wallEdge: '#0b2238',
      accent: '#7cc7ff', glow: '#ffe9a8', panel: '#0c2740',
    },
    intro: 'Floodwater slows your boots. Three keys, two wardens, no dry shortcuts.',
  },
  {
    name: 'Chart III — The Ember Deep',
    short: 'Ember Deep',
    cols: 29, rows: 19, seed: 9021,
    keys: 3, stars: 9, torches: 2, picks: 3, cracked: 8,
    wardens: 3, wardenSpeed: 2.6, chaseRadius: 5,
    water: 10, braid: 0.07, hints: 2, par: 170,
    theme: {
      deep: '#22101a', floorA: '#47263a', floorB: '#3d2033',
      wall: '#7a4158', wallTop: '#b06a7e', wallEdge: '#2a1420',
      accent: '#ffb37c', glow: '#fff0b0', panel: '#33182a',
    },
    intro: 'The wardens are awake down here. Break cracked walls, keep your lantern lit.',
  },
];

export const RULES_TEXT = [
  'Collect every brass tide-key to unchain the gate.',
  'Wardens cost a heart and 5 seconds — wrong turns bite.',
  'Torches widen your lantern light; picks break cracked walls.',
  'Ink-stars are optional score. H spends a hint thread.',
];
