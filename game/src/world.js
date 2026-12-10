// The game's rules and state, with no drawing and no browser in it: the seeded
// pass of nine regions, the one quest, gear that gates danger, ordinary
// encounters with real choices, the pass changing on the way back, and death
// ending the run with its outcome. One call is one turn: the player moves,
// waits, or answers an encounter, and then the creatures take their turn.
import {
  BLIZZARD_HURT,
  CREATURES,
  GEAR,
  GRID,
  PLAYER_MAX_HP,
  QUESTS,
  REGION,
  REGION_COLS,
  REGION_NAMES,
  REGION_ROWS,
  REST_HEAL,
  TILE,
} from './config.js';

export const ENCOUNTER_FIGHT = 'F';
export const ENCOUNTER_FLEE = 'R';
export const ENCOUNTER_ITEM = 'U';
export const ENCOUNTER_LURE = 'T';
export const ENCOUNTER_TALK = 'K';

function index(x, y) {
  return y * GRID.cols + x;
}

function regionRect(number) {
  const row = Math.floor(number / REGION_COLS);
  const col = number % REGION_COLS;
  return {
    x0: 1 + col * (REGION.width + REGION.gapX),
    y0: row * (REGION.height + REGION.gapY),
    width: REGION.width,
    height: REGION.height,
  };
}

export function regionOf(x, y) {
  const col = Math.min(REGION_COLS - 1, Math.max(0, Math.floor((x - 1) / (REGION.width + REGION.gapX))));
  const row = Math.min(REGION_ROWS - 1, Math.max(0, Math.floor(y / (REGION.height + REGION.gapY))));
  return row * REGION_COLS + col;
}

/** Breadth-first path over walkable tiles; returns steps as [x, y] pairs, or null. */
export function findPath(state, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const seen = new Uint8Array(GRID.cols * GRID.rows);
  const prev = new Int32Array(GRID.cols * GRID.rows).fill(-1);
  const queue = [index(sx, sy)];
  seen[index(sx, sy)] = 1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length > 0) {
    const at = queue.shift();
    const ax = at % GRID.cols;
    const ay = Math.floor(at / GRID.cols);
    for (const [dx, dy] of dirs) {
      const nx = ax + dx;
      const ny = ay + dy;
      if (nx < 0 || ny < 0 || nx >= GRID.cols || ny >= GRID.rows) continue;
      const ni = index(nx, ny);
      if (seen[ni]) continue;
      if (!walkable(state, nx, ny)) continue;
      seen[ni] = 1;
      prev[ni] = at;
      if (nx === tx && ny === ty) {
        const steps = [];
        let cur = ni;
        while (cur !== index(sx, sy)) {
          steps.unshift([cur % GRID.cols, Math.floor(cur / GRID.cols)]);
          cur = prev[cur];
        }
        return steps;
      }
      queue.push(ni);
    }
  }
  return null;
}

/** Which gear a tile demands, or null when anyone may step on it. */
export function gateFor(tile) {
  if (tile === TILE.crevasse) return 'rope';
  if (tile === TILE.steepIce) return 'crampons';
  if (tile === TILE.darkMouth) return 'lantern';
  return null;
}

function solid(tile) {
  return tile === TILE.rock || tile === TILE.pine || tile === TILE.boulder || tile === TILE.peak;
}

export function walkable(state, x, y) {
  if (x < 0 || y < 0 || x >= GRID.cols || y >= GRID.rows) return false;
  const tile = state.grid[index(x, y)];
  if (solid(tile)) return false;
  const gate = gateFor(tile);
  if (gate && !state.gear.includes(gate)) return false;
  return true;
}

export function createWorld(random, seed) {
  const state = {
    seed,
    grid: [],
    quest: null,
    questDone: false,
    player: { x: 0, y: 0, hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP },
    gear: [],
    creatures: [],
    groundGear: [],
    turns: 0,
    region: 0,
    visited: [],
    shifted: false,
    encounter: null,
    outcome: null,
    messages: [],
    kills: 0,
    fled: 0,
    lastHarm: '',
    start: { x: 0, y: 0 },
    target: { x: 0, y: 0 },
    guardianId: -1,
  };

  function say(text) {
    state.messages.push(text);
    if (state.messages.length > 3) state.messages.shift();
  }

  function setTile(x, y, tile) {
    state.grid[index(x, y)] = tile;
  }

  function tileAt(x, y) {
    return state.grid[index(x, y)];
  }

  function carveCorridor(x0, y0, x1, y1) {
    let x = x0;
    let y = y0;
    while (x !== x1) {
      setTile(x, y, TILE.path);
      x += Math.sign(x1 - x);
    }
    while (y !== y1) {
      setTile(x, y, TILE.path);
      y += Math.sign(y1 - y);
    }
    setTile(x1, y1, TILE.path);
  }

  function openRegionBorder(rect, side) {
    if (side === 'east') setTile(rect.x0 + rect.width - 1, rect.y0 + Math.floor(rect.height / 2), TILE.path);
    else if (side === 'west') setTile(rect.x0, rect.y0 + Math.floor(rect.height / 2), TILE.path);
    else if (side === 'south') setTile(rect.x0 + Math.floor(rect.width / 2), rect.y0 + rect.height - 1, TILE.path);
    else if (side === 'north') setTile(rect.x0 + Math.floor(rect.width / 2), rect.y0, TILE.path);
  }

  function freeFloorIn(number, tries) {
    const rect = regionRect(number);
    for (let attempt = 0; attempt < tries; attempt += 1) {
      const x = rect.x0 + 1 + random.int(rect.width - 2);
      const y = rect.y0 + 1 + random.int(rect.height - 2);
      if (tileAt(x, y) !== TILE.snow) continue;
      if (state.creatures.some((c) => c.alive && c.x === x && c.y === y)) continue;
      if (state.groundGear.some((g) => g.x === x && g.y === y)) continue;
      return { x, y };
    }
    return null;
  }

  function build() {
    state.grid = new Array(GRID.cols * GRID.rows).fill(TILE.rock);
    // Nine rooms: rock walls, snow floors, one opening on each shared side.
    for (let number = 0; number < 9; number += 1) {
      const rect = regionRect(number);
      for (let y = rect.y0 + 1; y < rect.y0 + rect.height - 1; y += 1) {
        for (let x = rect.x0 + 1; x < rect.x0 + rect.width - 1; x += 1) {
          setTile(x, y, TILE.snow);
        }
      }
      const row = Math.floor(number / REGION_COLS);
      const col = number % REGION_COLS;
      if (col < REGION_COLS - 1) openRegionBorder(rect, 'east');
      if (col > 0) openRegionBorder(rect, 'west');
      if (row < REGION_ROWS - 1) openRegionBorder(rect, 'south');
      if (row > 0) openRegionBorder(rect, 'north');
    }
    // Corridors through the gaps between rooms.
    for (let row = 0; row < REGION_ROWS; row += 1) {
      for (let col = 0; col < REGION_COLS - 1; col += 1) {
        const left = regionRect(row * REGION_COLS + col);
        const right = regionRect(row * REGION_COLS + col + 1);
        const y = left.y0 + Math.floor(left.height / 2);
        carveCorridor(left.x0 + left.width - 1, y, right.x0, y);
      }
    }
    for (let col = 0; col < REGION_COLS; col += 1) {
      for (let row = 0; row < REGION_ROWS - 1; row += 1) {
        const top = regionRect(row * REGION_COLS + col);
        const bottom = regionRect((row + 1) * REGION_COLS + col);
        const x = top.x0 + Math.floor(top.width / 2);
        carveCorridor(x, top.y0 + top.height - 1, x, bottom.y0);
      }
    }
    // Scattered mountain: pines, boulders, streams and peaks.
    for (let number = 0; number < 9; number += 1) {
      const rect = regionRect(number);
      const pines = 4 + random.int(4);
      for (let i = 0; i < pines; i += 1) {
        const spot = freeFloorIn(number, 12);
        if (spot) setTile(spot.x, spot.y, TILE.pine);
      }
      const rocks = 2 + random.int(3);
      for (let i = 0; i < rocks; i += 1) {
        const spot = freeFloorIn(number, 12);
        if (spot) setTile(spot.x, spot.y, TILE.boulder);
      }
      if (number === 5 || number === 2) {
        for (let i = 0; i < 5; i += 1) {
          const spot = freeFloorIn(number, 12);
          if (spot) setTile(spot.x, spot.y, TILE.stream);
        }
      }
      if (number >= 7) {
        for (let i = 0; i < 3; i += 1) {
          const spot = freeFloorIn(number, 12);
          if (spot) setTile(spot.x, spot.y, TILE.peak);
        }
      }
    }
    // The quest: one per seed, always in the same high region for its kind.
    state.quest = QUESTS[seed % QUESTS.length];
    const targetRegion = regionRect(state.quest.targetRegion);
    const tx = targetRegion.x0 + Math.floor(targetRegion.width / 2);
    const ty = targetRegion.y0 + 1;
    state.target = { x: tx, y: ty };
    setTile(tx, ty, state.quest.targetTile);
    // The approach to the summit: a crevasse across the pass, blizzard snow
    // beyond it, and steep ice guarding the crown itself.
    const approach = regionRect(7);
    const cy = approach.y0 + Math.floor(approach.height / 2);
    for (let x = approach.x0 + approach.width - 1; x <= approach.x0 + approach.width + 1; x += 1) {
      if (x >= 0 && x < GRID.cols) setTile(x, cy, TILE.crevasse);
    }
    const crown = regionRect(8);
    for (let x = crown.x0 + 1; x < crown.x0 + crown.width - 1; x += 1) {
      setTile(x, crown.y0 + 3, TILE.blizzard);
    }
    for (let x = crown.x0 + 1; x < crown.x0 + crown.width - 1; x += 1) {
      if (x !== tx) setTile(x, crown.y0 + 2, TILE.steepIce);
    }
    // A dark mouth in the caves guards a cache of torch and herbs.
    const caves = regionRect(3);
    const mx = caves.x0 + Math.floor(caves.width / 2);
    const my = caves.y0 + 2;
    setTile(mx, my, TILE.darkMouth);
    setTile(mx, my - 1, TILE.snow);
    // Gear along the pass, where a walker will find it.
    const gearSpots = [
      ['rope', 1], ['meat', 1], ['axe', 2], ['herbs', 2],
      ['lantern', 3], ['torch', 3], ['cloak', 4], ['herbs', 5],
      ['crampons', 7], ['herbs', 7],
    ];
    for (const [id, region] of gearSpots) {
      const spot = freeFloorIn(region, 20);
      if (spot) {
        state.groundGear.push({ x: spot.x, y: spot.y, id });
        setTile(spot.x, spot.y, TILE.gear);
      }
    }
    // The mountain's residents.
    const placements = [
      ['wolf', 5], ['wraith', 3], ['troll', 6], ['climber', 2], ['wolf', 7],
    ];
    for (const [kind, region] of placements) {
      const spot = freeFloorIn(region, 20);
      if (spot) addCreature(kind, spot.x, spot.y);
    }
    // The quest's guardian stands beside its target.
    const guardianKind = state.quest.id === 'beast' ? 'beast' : state.quest.id === 'relic' ? 'wraith' : 'troll';
    const guardSpot = freeFloorIn(state.quest.targetRegion, 30) ?? { x: tx + 1, y: ty + 1 };
    state.guardianId = addCreature(guardianKind, guardSpot.x, guardSpot.y);
    // The adventurer starts at the trailhead.
    const startRect = regionRect(0);
    state.start = { x: startRect.x0 + Math.floor(startRect.width / 2), y: startRect.y0 + Math.floor(startRect.height / 2) };
    state.player.x = state.start.x;
    state.player.y = state.start.y;
    state.region = 0;
    state.visited = [0];
    say(`Seed ${seed}. ${state.quest.name}.`);
    say(state.quest.clue);
  }

  function addCreature(kind, x, y) {
    const def = CREATURES[kind];
    const id = state.creatures.length;
    state.creatures.push({ id, kind, x, y, hp: def.hp, maxHp: def.hp, alive: true });
    return id;
  }

  function creatureAt(x, y) {
    return state.creatures.find((c) => c.alive && c.x === x && c.y === y) ?? null;
  }

  function guardianAlive() {
    const guardian = state.creatures[state.guardianId];
    return guardian !== undefined && guardian.alive;
  }

  function pickUpGear() {
    const found = state.groundGear.find((g) => g.x === state.player.x && g.y === state.player.y);
    if (!found) return;
    state.gear.push(found.id);
    state.groundGear = state.groundGear.filter((g) => g !== found);
    setTile(found.x, found.y, TILE.snow);
    say(`Picked up ${GEAR[found.id].name} (${GEAR[found.id].blurb}).`);
  }

  function hurtPlayer(amount, cause) {
    state.player.hp = Math.max(0, state.player.hp - amount);
    state.lastHarm = cause;
    if (state.player.hp === 0) endRun('death', cause);
  }

  function endRun(kind, cause) {
    state.outcome = {
      kind,
      cause,
      turns: state.turns,
      regions: state.visited.length,
      kills: state.kills,
      gear: state.gear.slice(),
      quest: state.quest.name,
      questDone: state.questDone,
    };
    state.encounter = null;
  }

  /** The pass changes once the quest is done: rockfall, a new crack, snow. */
  function shiftPass() {
    if (state.shifted) return;
    state.shifted = true;
    const middle = regionRect(4);
    const right = regionRect(5);
    const y = middle.y0 + Math.floor(middle.height / 2);
    for (let x = middle.x0 + middle.width - 1; x <= right.x0; x += 1) {
      setTile(x, y, TILE.rock);
    }
    setTile(middle.x0 + middle.width, y - 1, TILE.boulder);
    setTile(right.x0 - 1, y + 1, TILE.boulder);
    // A new crack opens below: a second passage between the same two regions,
    // cut three columns west of the old corridor, so the way home is new.
    const lower = regionRect(7);
    const upper = regionRect(4);
    const x = upper.x0 + 3;
    carveCorridor(x, upper.y0 + upper.height - 1, x, lower.y0);
    for (let number = 0; number <= 2; number += 1) {
      const rect = regionRect(number);
      for (let yy = rect.y0; yy < rect.y0 + rect.height; yy += 1) {
        for (let xx = rect.x0; xx < rect.x0 + rect.width; xx += 1) {
          if (tileAt(xx, yy) === TILE.path) setTile(xx, yy, TILE.snow);
        }
      }
    }
    say('The mountain shifts! Rockfall blocks the old pass.');
    say('A new crack opens below. Snow covers your old tracks.');
  }

  function completeQuest() {
    state.questDone = true;
    say(state.quest.doneText);
    say('Now get back to the trailhead, Region 1.');
    shiftPass();
  }

  function checkTargetTile() {
    const tile = tileAt(state.player.x, state.player.y);
    if (state.questDone || tile !== state.quest.targetTile) return;
    if (guardianAlive()) {
      say(`The ${CREATURES[state.creatures[state.guardianId].kind].name} guards it. Deal with it first.`);
      return;
    }
    if (state.quest.id === 'beast') return;
    completeQuest();
  }

  function checkReturn() {
    if (state.questDone && !state.outcome && state.region === 0) {
      endRun('victory', 'walked out of the pass alive');
    }
  }

  function creatureTurn() {
    if (state.outcome || state.encounter) return;
    for (const creature of state.creatures) {
      if (!creature.alive) continue;
      const dist = Math.abs(creature.x - state.player.x) + Math.abs(creature.y - state.player.y);
      if (dist > 7 || dist <= 1) continue;
      const options = [
        [1, 0], [-1, 0], [0, 1], [0, -1],
      ];
      const shuffled = random.shuffle(options);
      let best = null;
      let bestDist = dist;
      for (const [dx, dy] of shuffled) {
        const nx = creature.x + dx;
        const ny = creature.y + dy;
        if (nx < 0 || ny < 0 || nx >= GRID.cols || ny >= GRID.rows) continue;
        if (solid(tileAt(nx, ny))) continue;
        if (creatureAt(nx, ny) || (nx === state.player.x && ny === state.player.y)) continue;
        const d = Math.abs(nx - state.player.x) + Math.abs(ny - state.player.y);
        if (d < bestDist) {
          bestDist = d;
          best = [nx, ny];
        }
      }
      if (best) {
        creature.x = best[0];
        creature.y = best[1];
      }
      const after = Math.abs(creature.x - state.player.x) + Math.abs(creature.y - state.player.y);
      if (after === 1) {
        startEncounter(creature);
        return;
      }
    }
  }

  function startEncounter(creature) {
    state.encounter = { creatureId: creature.id };
    const def = CREATURES[creature.kind];
    if (creature.kind === 'climber') {
      say(`A ${def.name} waves you down, shivering. (K) talk, (R) walk on.`);
    } else {
      say(`A ${def.name} bars the way! (F) fight (R) flee (U) use item (T) lure.`);
    }
  }

  function encounterOptions() {
    const encounter = state.encounter;
    if (!encounter) return null;
    const creature = state.creatures[encounter.creatureId];
    const def = CREATURES[creature.kind];
    let item = null;
    if (def.item && state.gear.includes(def.item)) item = def.item;
    else if (state.gear.includes('herbs') && state.player.hp < state.player.maxHp) item = 'herbs';
    // A lure only works on real thin ice: a crevasse close to the creature.
    // Boulders are everywhere, so they would make the choice free.
    let lure = false;
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const tile = tileAt(creature.x + dx, creature.y + dy);
        if (tile === TILE.crevasse) lure = true;
      }
    }
    return {
      fight: true,
      flee: creature.kind !== 'climber',
      item,
      lure: creature.kind !== 'climber' && lure,
      talk: creature.kind === 'climber',
    };
  }

  function resolveDeath(creature, def) {
    creature.alive = false;
    state.kills += 1;
    state.encounter = null;
    say(`The ${def.name} is beaten. The way is clear.`);
    if (creature.id === state.guardianId && state.quest.id === 'beast') completeQuest();
    // The guardian may have fallen while the adventurer already stands on
    // the quest tile: the quest completes now, not on the next step.
    checkTargetTile();
  }

  function fightRound() {
    const creature = state.creatures[state.encounter.creatureId];
    const def = CREATURES[creature.kind];
    const damage = 4 + (state.gear.includes('axe') ? 3 : 0) + random.int(3);
    creature.hp -= damage;
    say(`You strike the ${def.name} for ${damage}.`);
    if (creature.hp <= 0) {
      resolveDeath(creature, def);
      return;
    }
    const hit = random.range(def.low, def.high);
    hurtPlayer(hit, `slain by the ${def.name}`);
    if (!state.outcome) say(`The ${def.name} hits you for ${hit}. HP ${state.player.hp}.`);
  }

  function flee() {
    const creature = state.creatures[state.encounter.creatureId];
    const def = CREATURES[creature.kind];
    if (random.chance(0.75)) {
      state.fled += 1;
      state.encounter = null;
      const dx = Math.sign(state.player.x - creature.x);
      const dy = Math.sign(state.player.y - creature.y);
      for (let step = 0; step < 2; step += 1) {
        const nx = state.player.x + dx;
        const ny = state.player.y + dy;
        if (walkable(state, nx, ny) && !creatureAt(nx, ny)) {
          state.player.x = nx;
          state.player.y = ny;
        }
      }
      state.region = regionOf(state.player.x, state.player.y);
      if (!state.visited.includes(state.region)) state.visited.push(state.region);
      say(`You slip away from the ${def.name}.`);
    } else {
      const hit = random.range(def.low, def.high);
      hurtPlayer(hit, `caught by the ${def.name} while fleeing`);
      if (!state.outcome) say(`The ${def.name} catches you as you turn. ${hit} damage.`);
    }
  }

  function useItem() {
    const options = encounterOptions();
    const creature = state.creatures[state.encounter.creatureId];
    const def = CREATURES[creature.kind];
    if (!options.item) {
      say('Nothing in your pack helps here.');
      return;
    }
    if (options.item === 'herbs') {
      state.gear = state.gear.filter((g) => g !== 'herbs');
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 8);
      say(`You chew mountain herbs. HP ${state.player.hp}.`);
      return;
    }
    state.gear = state.gear.filter((g) => g !== options.item);
    if (creature.kind === 'wolf') {
      creature.alive = false;
      state.encounter = null;
      say('The wolf wolfs the dried meat down and trots off, tail wagging.');
    } else if (creature.kind === 'wraith') {
      creature.alive = false;
      state.encounter = null;
      say('Torchlight shreds the wraith. It unravels into cold mist.');
    }
  }

  function lure() {
    const options = encounterOptions();
    const creature = state.creatures[state.encounter.creatureId];
    const def = CREATURES[creature.kind];
    if (!options.lure) {
      say('No thin ice or loose rock close enough to lure it onto.');
      return;
    }
    creature.alive = false;
    state.kills += 1;
    state.encounter = null;
    state.turns += 1;
    say(`You bait the ${def.name} onto the thin ice. It goes through with a crack.`);
    if (creature.id === state.guardianId && state.quest.id === 'beast') completeQuest();
    checkTargetTile();
  }

  function talk() {
    const creature = state.creatures[state.encounter.creatureId];
    creature.alive = false;
    state.encounter = null;
    if (!state.gear.includes('herbs')) state.gear.push('herbs');
    say('The climber presses herbs into your hand. "The clue is true. Trust it."');
  }

  /** One turn: try to step in `dx, dy`. Bumping a creature opens an encounter. */
  function move(dx, dy) {
    if (state.outcome || state.encounter) return;
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    const bumped = creatureAt(nx, ny);
    if (bumped) {
      startEncounter(bumped);
      return;
    }
    if (!walkable(state, nx, ny)) {
      const tile = tileAt(nx, ny);
      const gate = gateFor(tile);
      if (gate) say(`Blocked: you need the ${GEAR[gate].name} to pass here.`);
      else if (solid(tile)) say('Rock. No way through there.');
      return;
    }
    state.player.x = nx;
    state.player.y = ny;
    state.turns += 1;
    state.region = regionOf(nx, ny);
    if (!state.visited.includes(state.region)) state.visited.push(state.region);
    const tile = tileAt(nx, ny);
    if (tile === TILE.blizzard && !state.gear.includes('cloak')) {
      hurtPlayer(BLIZZARD_HURT, 'the blizzard took you');
      if (state.outcome) return;
      say(`The blizzard bites. -${BLIZZARD_HURT} HP.`);
    }
    pickUpGear();
    checkTargetTile();
    if (state.outcome) return;
    checkReturn();
    if (state.outcome) return;
    creatureTurn();
  }

  /** One turn: catch your breath. Heals a little, unless the storm is on you. */
  function wait() {
    if (state.outcome || state.encounter) return;
    state.turns += 1;
    const tile = tileAt(state.player.x, state.player.y);
    if (tile === TILE.blizzard && !state.gear.includes('cloak')) {
      hurtPlayer(BLIZZARD_HURT, 'the blizzard took you while you rested');
      if (state.outcome) return;
      say('Resting in the blizzard. It only gets colder.');
    } else {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + REST_HEAL);
      say('You rest a moment. Breath steadies.');
    }
    creatureTurn();
  }

  /** Answer the open encounter with one of F, R, U, T, K. */
  function choose(action) {
    if (state.outcome || !state.encounter) return;
    const creature = state.creatures[state.encounter.creatureId];
    if (!creature.alive) {
      state.encounter = null;
      return;
    }
    state.turns += 1;
    if (action === ENCOUNTER_FIGHT && creature.kind !== 'climber') fightRound();
    else if (action === ENCOUNTER_FLEE && creature.kind !== 'climber') flee();
    else if (action === ENCOUNTER_ITEM) useItem();
    else if (action === ENCOUNTER_LURE && creature.kind !== 'climber') lure();
    else if (action === ENCOUNTER_TALK && creature.kind === 'climber') talk();
    else say('That is no answer here.');
    if (state.outcome) return;
    if (!state.encounter) creatureTurn();
  }

  function reset() {
    state.quest = null;
    state.questDone = false;
    state.player.hp = PLAYER_MAX_HP;
    state.gear = [];
    state.creatures = [];
    state.groundGear = [];
    state.turns = 0;
    state.region = 0;
    state.visited = [];
    state.shifted = false;
    state.encounter = null;
    state.outcome = null;
    state.messages = [];
    state.kills = 0;
    state.fled = 0;
    state.lastHarm = '';
    state.guardianId = -1;
    build();
  }

  build();
  return {
    state,
    reset,
    move,
    wait,
    choose,
    tileAt,
    regionOf,
    encounterOptions,
    shiftPass,
  };
}

export { REGION_NAMES };
