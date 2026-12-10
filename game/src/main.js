// Boot and the one loop: the game is turn-based, so the world only advances
// when a key is pressed — one key, one turn. The renderer paints every frame
// so the HUD, the map and the panels stay live.
//
// ?seed=N fixes the mountain. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_WAIT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, encounterOptions());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function encounterOptions() {
  return world.state.encounter ? world.encounterOptions() : null;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and the latest message from the pass.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    // A fresh run after game over deals a new mountain; the first run of a
    // visit keeps the seed the page opened with.
    if (screen === SCREEN_OVER) {
      seed = Math.floor(Math.random() * 4294967296);
      world = createWorld(createRandom(seed), seed);
    } else {
      world.reset();
    }
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${seed}. ${world.state.quest.name}.`);
  }

  function applyTurn() {
    if (world.state.outcome) {
      screen = SCREEN_OVER;
      const outcome = world.state.outcome;
      announce(
        outcome.kind === 'victory'
          ? `Victory. ${outcome.quest} done in ${outcome.turns} turns.`
          : `The mountain claims you. ${outcome.cause}.`
      );
    }
  }

  function handleInput() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    const choice = input.takeChoice();
    if (world.state.encounter) {
      if (choice) {
        world.choose(choice);
        applyTurn();
      }
      return;
    }
    const step = input.takeMove();
    if (step) {
      world.move(step[0], step[1]);
      applyTurn();
      return;
    }
    if (actions & ACTION_WAIT) {
      world.wait();
      applyTurn();
    } else if (actions & ACTION_CONFIRM) {
      world.wait();
      applyTurn();
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    handleInput();
    renderer.draw(world.state, screen, encounterOptions());
    const last = world.state.messages[world.state.messages.length - 1];
    if (last) announce(last);
  }

  announce('When the Mountain Calls. Press Space to begin the climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
