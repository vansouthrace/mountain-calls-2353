// Drawing only: the world's state and the current screen in, pixels out. The
// map is drawn as one monospace character per cell; the right-hand panel
// names the seed, the region, the quest, the true clue, the gear, the HP and
// the turns, so the game still reads when the screenshot is shrunk.
import {
  CANVAS,
  CELL,
  CREDITS,
  FONT,
  GEAR,
  MAP_ORIGIN,
  PALETTE,
  PANEL_WIDTH,
  PANEL_X,
  REGION_NAMES,
  TILE,
} from './config.js';
import { CREATURES } from './config.js';
import { regionOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TILE_COLORS = {
  [TILE.snow]: PALETTE.snow,
  [TILE.path]: PALETTE.path,
  [TILE.rock]: PALETTE.rock,
  [TILE.pine]: PALETTE.pine,
  [TILE.boulder]: PALETTE.rock,
  [TILE.stream]: PALETTE.water,
  [TILE.peak]: PALETTE.snow,
  [TILE.crevasse]: PALETTE.hazard,
  [TILE.steepIce]: PALETTE.water,
  [TILE.blizzard]: PALETTE.water,
  [TILE.darkMouth]: PALETTE.hazard,
  [TILE.shrine]: PALETTE.quest,
  [TILE.altar]: PALETTE.quest,
  [TILE.lair]: PALETTE.quest,
  [TILE.gear]: PALETTE.gold,
};

const CREATURE_COLORS = {
  wolf: PALETTE.wolf,
  wraith: PALETTE.wraith,
  troll: PALETTE.troll,
  climber: PALETTE.climber,
  beast: PALETTE.beast,
};

function wrapText(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`;
    if (next.length > width && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / CANVAS.width, height / CANVAS.height);
    view.x = (width - CANVAS.width * view.scale) / 2;
    view.y = (height - CANVAS.height * view.scale) / 2;
  }

  function font(size, bold) {
    const key = `${bold ? 'bold ' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'top';
    context.fillText(value, x, y);
  }

  function drawMap(state) {
    context.fillStyle = PALETTE.mapBack;
    context.fillRect(MAP_ORIGIN.x - 4, MAP_ORIGIN.y - 4, 60 * CELL.width + 8, 34 * CELL.height + 8);
    context.font = font(16, false);
    context.textBaseline = 'top';
    for (let y = 0; y < 34; y += 1) {
      for (let x = 0; x < 60; x += 1) {
        const tile = state.grid[y * 60 + x];
        context.fillStyle = TILE_COLORS[tile] || PALETTE.text;
        context.fillText(tile, MAP_ORIGIN.x + x * CELL.width + 2, MAP_ORIGIN.y + y * CELL.height + 1);
      }
    }
    for (const creature of state.creatures) {
      if (!creature.alive) continue;
      const def = CREATURES[creature.kind];
      context.fillStyle = CREATURE_COLORS[creature.kind];
      context.font = font(16, true);
      context.fillText(def.glyph, MAP_ORIGIN.x + creature.x * CELL.width + 2, MAP_ORIGIN.y + creature.y * CELL.height + 1);
    }
    context.fillStyle = PALETTE.player;
    context.font = font(16, true);
    context.fillText('@', MAP_ORIGIN.x + state.player.x * CELL.width + 2, MAP_ORIGIN.y + state.player.y * CELL.height + 1);
  }

  function drawHud(state) {
    const x = PANEL_X;
    const w = PANEL_WIDTH;
    let y = MAP_ORIGIN.y;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x - 8, y - 8, w + 16, 34 * CELL.height + 16);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x - 8.5, y - 8.5, w + 17, 34 * CELL.height + 17);

    text('WHEN THE MOUNTAIN CALLS', x, y, 15, PALETTE.gold, 'left', true);
    y += 26;
    text(`Seed ${state.seed}`, x, y, 14, PALETTE.text, 'left');
    text(`Region ${state.region + 1} / 9`, x + w, y, 14, PALETTE.text, 'right');
    y += 22;
    text(REGION_NAMES[state.region], x, y, 13, PALETTE.gold, 'left', true);
    y += 20;
    text('Quest', x, y, 12, PALETTE.muted, 'left', true);
    y += 17;
    for (const line of wrapText(state.quest.name, 34)) {
      text(line, x, y, 14, PALETTE.text, 'left');
      y += 18;
    }
    y += 4;
    text('Clue', x, y, 12, PALETTE.muted, 'left', true);
    y += 17;
    for (const line of wrapText(state.quest.clue, 34)) {
      text(line, x, y, 13, PALETTE.quest, 'left');
      y += 17;
    }
    y += 4;
    text('Gear', x, y, 12, PALETTE.muted, 'left', true);
    y += 17;
    if (state.gear.length === 0) {
      text('— empty pack —', x, y, 13, PALETTE.dim, 'left');
      y += 18;
    } else {
      // The pack stacks: one line per kind of gear, with a count.
      const counted = new Map();
      for (const id of state.gear) counted.set(id, (counted.get(id) ?? 0) + 1);
      for (const [id, count] of counted) {
        text(`• ${GEAR[id].name}${count > 1 ? ` ×${count}` : ''}`, x, y, 13, PALETTE.text, 'left');
        y += 18;
      }
    }
    y += 4;
    const hpColor = state.player.hp <= 8 ? PALETTE.bad : PALETTE.good;
    text('HP', x, y, 12, PALETTE.muted, 'left', true);
    text(`${state.player.hp} / ${state.player.maxHp}`, x + w, y, 14, hpColor, 'right', true);
    y += 20;
    const barWidth = w;
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(x, y, barWidth, 8);
    context.fillStyle = hpColor;
    context.fillRect(x, y, Math.round(barWidth * (state.player.hp / state.player.maxHp)), 8);
    y += 18;
    text(`Turns ${state.turns}`, x, y, 14, PALETTE.text, 'left');
    text(`Regions ${state.visited.length}/9`, x + w, y, 14, PALETTE.text, 'right');
    y += 22;
    if (state.shifted) {
      text('THE PASS HAS CHANGED', x, y, 13, PALETTE.hazard, 'left', true);
      y += 20;
      text('Rockfall shut the old way.', x, y, 12, PALETTE.muted, 'left');
      y += 16;
      text('A new crack opened below.', x, y, 12, PALETTE.muted, 'left');
      y += 16;
    }
    if (state.questDone) {
      text('QUEST DONE — head home!', x, y, 13, PALETTE.good, 'left', true);
      y += 20;
    }
    y = MAP_ORIGIN.y + 34 * CELL.height - 44;
    text('Arrows / WASD move · . rest', x, y, 12, PALETTE.muted, 'left');
    y += 17;
    text('F fight · R flee · U item · T lure', x, y, 12, PALETTE.muted, 'left');
  }

  function drawLog(state) {
    let y = MAP_ORIGIN.y + 34 * CELL.height + 10;
    context.font = font(13, false);
    context.textBaseline = 'top';
    for (const message of state.messages) {
      context.fillStyle = PALETTE.muted;
      context.fillText(message, MAP_ORIGIN.x, y);
      y += 17;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const lineHeight = 26;
    const height = 120 + lines.length * lineHeight + 56;
    const x = (CANVAS.width - width) / 2;
    const y = (CANVAS.height - height) / 2;
    context.fillStyle = 'rgba(10, 13, 18, 0.88)';
    context.fillRect(0, 0, CANVAS.width, CANVAS.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    text(title, CANVAS.width / 2, y + 34, 34, accent || PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i].text, CANVAS.width / 2, y + 96 + i * lineHeight, lines[i].size || 18, lines[i].color || PALETTE.text, 'center');
    }
    text(prompt, CANVAS.width / 2, y + height - 44, 17, PALETTE.gold, 'center');
  }

  function drawTitle(state) {
    const lines = [
      { text: 'Nine regions. One quest. One way home.', size: 19, color: PALETTE.text },
      { text: state.quest.name, size: 19, color: PALETTE.quest },
      ...wrapText(state.quest.clue, 62).map((line) => ({ text: line, size: 15, color: PALETTE.muted })),
      { text: '', size: 15 },
      { text: 'Move with arrows or WASD. One key, one turn.', size: 16, color: PALETTE.text },
      { text: 'Gear gates the dangers: rope, lantern, cloak, crampons.', size: 16, color: PALETTE.text },
      { text: 'Encounters offer a choice: fight, flee, use an item, or lure.', size: 16, color: PALETTE.text },
    ];
    drawPanel('WHEN THE MOUNTAIN CALLS', lines, 'Press Space to begin the climb', PALETTE.gold);
  }

  function drawEncounter(state, options) {
    const creature = state.creatures[state.encounter.creatureId];
    const def = CREATURES[creature.kind];
    const lines = [
      { text: `A ${def.name} bars the way!  HP ${creature.hp}/${def.hp}`, size: 19, color: PALETTE.text },
      { text: '', size: 15 },
      { text: '[F] Fight it — axe and nerve, blow for blow.', size: 17, color: PALETTE.text },
      { text: '[R] Flee — slip away, if it lets you.', size: 17, color: PALETTE.text },
      {
        text: options.item
          ? `[U] Use ${GEAR[options.item].name} — ${GEAR[options.item].blurb}.`
          : '[U] Use item — nothing in your pack helps here.',
        size: 17,
        color: options.item ? PALETTE.good : PALETTE.dim,
      },
      {
        text: options.lure
          ? '[T] Lure it — bait it onto the thin ice nearby.'
          : '[T] Lure it — no thin ice or loose rock close by.',
        size: 17,
        color: options.lure ? PALETTE.good : PALETTE.dim,
      },
    ];
    if (creature.kind === 'climber') {
      lines[2] = { text: '[K] Talk — hear what the climber knows.', size: 17, color: PALETTE.good };
      lines[3] = { text: '[R] Walk on — leave them shivering.', size: 17, color: PALETTE.text };
      lines[4] = { text: '', size: 15 };
      lines[5] = { text: '', size: 15 };
    }
    drawPanel('ENCOUNTER', lines, 'Choose: F · R · U · T' + (creature.kind === 'climber' ? ' · K' : ''), PALETTE.hazard);
  }

  function drawOver(state) {
    const outcome = state.outcome;
    const won = outcome.kind === 'victory';
    const title = won ? 'THE PASS IS YOURS' : 'THE MOUNTAIN CLAIMS YOU';
    const lines = [
      { text: won ? 'You walked out of the pass alive.' : outcome.cause, size: 19, color: won ? PALETTE.good : PALETTE.bad },
      { text: '', size: 15 },
      { text: `Quest: ${outcome.quest} — ${outcome.questDone ? 'done' : 'unfinished'}`, size: 17, color: PALETTE.text },
      { text: `Turns ${outcome.turns} · Regions visited ${outcome.regions}/9 · Foes beaten ${outcome.kills}`, size: 17, color: PALETTE.text },
      { text: outcome.gear.length > 0 ? `Gear carried: ${outcome.gear.map((id) => GEAR[id].name).join(', ')}` : 'Gear carried: none', size: 17, color: PALETTE.text },
      { text: `Seed ${state.seed} · Region ${state.region + 1}/9`, size: 17, color: PALETTE.muted },
    ];
    drawPanel(title, lines, 'Press Space for a new run', won ? PALETTE.good : PALETTE.bad);
  }

  /** Paint one frame: the map, the HUD, the log, then a panel for the screen. */
  function draw(state, screen, encounterOptions) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    text('WHEN THE MOUNTAIN CALLS — an ASCII roguelike', 8, 12, 18, PALETTE.text, 'left', true);
    text(CREDITS, CANVAS.width - 8, 14, 12, PALETTE.muted, 'right');
    drawMap(state);
    drawHud(state);
    drawLog(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_OVER) drawOver(state);
    else if (state.encounter && encounterOptions) drawEncounter(state, encounterOptions);
    context.setTransform(1, 0, 0, 1, 0, 0);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
