// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot that walks
// the seeded pass with breadth-first paths, so the frame is what a real run
// looks like and the same seed always gives the same frame.
import { findPath } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_STEPS = 900;

/** Walk the autopilot to (tx, ty), fighting whatever bars the way. */
function walkTo(world, tx, ty) {
  const state = world.state;
  for (let step = 0; step < MAX_STEPS; step += 1) {
    if (state.outcome) return 'over';
    if (state.player.x === tx && state.player.y === ty) return 'arrived';
    if (state.encounter) {
      resolveEncounter(world);
      if (state.outcome) return 'over';
      continue;
    }
    const path = findPath(state, state.player.x, state.player.y, tx, ty);
    if (!path || path.length === 0) return 'stuck';
    const [nx, ny] = path[0];
    world.move(nx - state.player.x, ny - state.player.y);
  }
  return 'stuck';
}

/** Answer an open encounter with fight rounds until it ends or the run ends. */
function fightItOut(world) {
  const state = world.state;
  for (let round = 0; round < 40; round += 1) {
    if (!state.encounter || state.outcome) return;
    world.choose('F');
  }
}

/**
 * Answer an open encounter the clever way: the right item first, the
 * climber talked to, herbs when hurt, and only then blow for blow. After a
 * fight, rest a few turns while the wounds are bad.
 */
function resolveEncounter(world) {
  const state = world.state;
  for (let round = 0; round < 40; round += 1) {
    if (!state.encounter || state.outcome) break;
    const creature = state.creatures[state.encounter.creatureId];
    const options = world.encounterOptions();
    if (creature.kind === 'climber') world.choose('K');
    else if (options.item === 'torch' || options.item === 'meat') world.choose('U');
    else if (options.item === 'herbs' && state.player.hp <= 15) world.choose('U');
    else world.choose('F');
  }
  for (let rest = 0; rest < 8 && !state.outcome && !state.encounter; rest += 1) {
    if (state.player.hp > 12) break;
    world.wait();
  }
}

/** The nearest living creature to the player, or null when none is left. */
function nearestCreature(state) {
  let best = null;
  let bestDist = Infinity;
  for (const creature of state.creatures) {
    if (!creature.alive || creature.kind === 'climber') continue;
    const dist = Math.abs(creature.x - state.player.x) + Math.abs(creature.y - state.player.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = creature;
    }
  }
  return best;
}

/** Gear of `id` still lying on the ground, or null when it was taken. */
function gearSpot(state, id) {
  return state.groundGear.find((g) => g.id === id) ?? null;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    // Climb with the gear the pass demands, finish the quest, then walk home
    // until an ordinary encounter bars the changed way back.
    for (const id of ['rope', 'axe', 'meat', 'herbs', 'cloak', 'crampons']) {
      const spot = gearSpot(state, id);
      if (spot) walkTo(world, spot.x, spot.y);
      if (state.outcome) return { screen: SCREEN_OVER };
    }
    // The guardian may wander while the autopilot closes in: chase its
    // current spot, up to three tries, before giving up on it.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const guardian = state.creatures[state.guardianId];
      if (!guardian || !guardian.alive) break;
      walkTo(world, guardian.x, guardian.y);
      if (state.outcome) return { screen: SCREEN_OVER };
    }
    walkTo(world, state.target.x, state.target.y);
    if (state.outcome) return { screen: SCREEN_OVER };
    // The quest is done and the pass has shifted. Head home; the first
    // creature met on the way back gets the choice, not a fight to the death.
    for (let step = 0; step < MAX_STEPS; step += 1) {
      if (state.outcome) return { screen: SCREEN_OVER };
      if (state.encounter) return { screen: SCREEN_PLAY };
      const creature = nearestCreature(state);
      if (!creature) return { screen: SCREEN_PLAY };
      const path = findPath(state, state.player.x, state.player.y, creature.x, creature.y);
      if (!path || path.length === 0) return { screen: SCREEN_PLAY };
      const [nx, ny] = path[0];
      world.move(nx - state.player.x, ny - state.player.y);
    }
    return { screen: SCREEN_PLAY };
  }
  // The end scene: a reckless run. Fight every creature met, never rest, never
  // use an item, until the mountain ends the run — or, if the climber somehow
  // lives through it all, finish the quest and walk home instead.
  for (let bout = 0; bout < 12; bout += 1) {
    if (state.outcome) return { screen: SCREEN_OVER };
    const creature = nearestCreature(state);
    if (!creature) break;
    walkTo(world, creature.x, creature.y);
    if (state.outcome) return { screen: SCREEN_OVER };
    fightItOut(world);
    if (state.outcome) return { screen: SCREEN_OVER };
  }
  if (!state.outcome) {
    for (const id of ['rope', 'cloak', 'crampons']) {
      const spot = gearSpot(state, id);
      if (spot) walkTo(world, spot.x, spot.y);
      if (state.outcome) return { screen: SCREEN_OVER };
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const guardian = state.creatures[state.guardianId];
      if (!guardian || !guardian.alive) break;
      walkTo(world, guardian.x, guardian.y);
      fightItOut(world);
      if (state.outcome) return { screen: SCREEN_OVER };
    }
    walkTo(world, state.target.x, state.target.y);
    if (state.outcome) return { screen: SCREEN_OVER };
    walkTo(world, state.start.x, state.start.y);
  }
  return { screen: state.outcome ? SCREEN_OVER : SCREEN_PLAY };
}
