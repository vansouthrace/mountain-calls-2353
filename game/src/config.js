// Every tuning number, colour and name in one place. The map is a fixed text
// grid of 60 columns by 34 rows; the renderer draws one monospace character
// per cell, so no rule below depends on the size of the browser window.

export const GRID = { cols: 60, rows: 34 };
export const CELL = { width: 16, height: 18 };
export const MAP_ORIGIN = { x: 8, y: 46 };
export const PANEL_X = 984;
export const PANEL_WIDTH = 288;
export const CANVAS = { width: 1280, height: 720 };

export const PLAYER_MAX_HP = 30;
export const REST_HEAL = 1;
export const BLIZZARD_HURT = 2;

/** The nine regions: a 3 by 3 grid of rooms, each 18 wide and 10 tall. */
export const REGION = { width: 18, height: 10, gapX: 2, gapY: 2 };
export const REGION_ROWS = 3;
export const REGION_COLS = 3;

/** Region names, in region order 0 to 8, top-left to bottom-right. */
export const REGION_NAMES = [
  'Trailhead Meadow',
  'Pine Switchbacks',
  'Rope Bridge Gorge',
  'The Dark Caves',
  'Windcut Col',
  'Frozen Tarn',
  'Old Shrine Steps',
  'Blizzard Approach',
  'The Summit Crown',
];

/** What a map cell holds. Only printable ASCII, drawn as text. */
export const TILE = {
  snow: '.',
  path: ',',
  rock: '#',
  pine: 'T',
  boulder: '*',
  stream: '~',
  peak: '^',
  crevasse: '=',
  steepIce: '/',
  blizzard: ';',
  darkMouth: 'D',
  shrine: 'S',
  altar: 'A',
  lair: 'B',
  gear: '!',
};

/** The three quests one seed can set. Only one is ever active. */
export const QUESTS = [
  {
    id: 'relic',
    name: 'Recover the Sunstone Relic',
    targetRegion: 8,
    targetTile: 'S',
    clue: 'Old Mara\u2019s note: the relic sleeps where the pines end and the stone stairs climb. Region 9, the Summit Crown.',
    doneText: 'You lift the Sunstone Relic from its shrine. It is warm as a coal.',
  },
  {
    id: 'curse',
    name: 'Break the White Curse',
    targetRegion: 6,
    targetTile: 'A',
    clue: 'A pilgrim\u2019s carving: the curse breaks where the old shrine steps rise. Region 7, the Old Shrine Steps.',
    doneText: 'You speak the unbinding words at the altar. The white curse lets go.',
  },
  {
    id: 'beast',
    name: 'Drive Out the Pale Beast',
    targetRegion: 8,
    targetTile: 'B',
    clue: 'Claw marks climb the last pass: the beast dens where the wind dies. Region 9, the Summit Crown.',
    doneText: 'The Pale Beast flees down the far slope, howling. The pass is yours again.',
  },
];

/** Gear found in the pass. Each one opens a danger or wins a fight. */
export const GEAR = {
  rope: { name: 'Climbing Rope', blurb: 'crosses crevasses' },
  lantern: { name: 'Storm Lantern', blurb: 'opens dark mouths' },
  cloak: { name: 'Warm Cloak', blurb: 'shrugs off blizzards' },
  crampons: { name: 'Crampons', blurb: 'climbs steep ice' },
  axe: { name: 'Ice Axe', blurb: '+3 fight damage' },
  torch: { name: 'Pitch Torch', blurb: 'banishes wraiths' },
  meat: { name: 'Dried Meat', blurb: 'feeds wolves' },
  herbs: { name: 'Mountain Herbs', blurb: 'heals 8 HP when used' },
};

/** Creatures met on the pass. The beast is the quest target, not a stray. */
export const CREATURES = {
  wolf: { glyph: 'w', name: 'Snow Wolf', hp: 10, low: 3, high: 5, item: 'meat' },
  wraith: { glyph: 'W', name: 'Ice Wraith', hp: 12, low: 4, high: 6, item: 'torch' },
  troll: { glyph: 't', name: 'Rock Troll', hp: 18, low: 5, high: 8, item: null },
  climber: { glyph: 'c', name: 'Lost Climber', hp: 1, low: 0, high: 0, item: null },
  beast: { glyph: 'B', name: 'The Pale Beast', hp: 26, low: 5, high: 8, item: null },
};

export const PALETTE = {
  backdrop: '#0d1117',
  mapBack: '#12161f',
  panel: '#171d29',
  panelEdge: '#2c3648',
  text: '#e8eef7',
  muted: '#93a1b5',
  dim: '#5d6b80',
  gold: '#f2c94c',
  snow: '#c9d4e3',
  path: '#8f9db0',
  rock: '#6b7686',
  pine: '#4f9d6b',
  water: '#4fa8c9',
  hazard: '#e5534b',
  player: '#ffd166',
  wolf: '#c9a0dc',
  wraith: '#7fe3f0',
  troll: '#d98a4b',
  climber: '#8fd0a0',
  beast: '#ff6b6b',
  quest: '#f2c94c',
  good: '#7fd08a',
  bad: '#ff7a6b',
};

export const FONT = 'ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace';
export const CREDITS = 'All art original ASCII, no external assets.';
