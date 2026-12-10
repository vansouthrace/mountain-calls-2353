// Keyboard input for a turn-based game. Every keypress is one turn: a move
// key steps the adventurer once, a wait key rests once, and an encounter key
// answers the open encounter. Presses are queued, so one between two frames
// is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_WAIT = 2;

const MOVES = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

const CONFIRM = new Set(['Space', 'Enter']);
const WAIT = new Set(['Period', 'NumpadDecimal']);
const CHOICES = new Set(['KeyF', 'KeyR', 'KeyU', 'KeyT', 'KeyK']);

export function createInput(target) {
  const moves = [];
  const choices = [];
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    const step = MOVES[event.code];
    if (step) {
      // Movement repeats while the key is held: one step per repeat event,
      // still one turn per step. Choices and confirms stay single-press.
      moves.push(step);
    } else if (CHOICES.has(event.code)) {
      if (!event.repeat) choices.push(event.code.slice(3));
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (WAIT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_WAIT;
    } else {
      return;
    }
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup; there is no
  // held state here to clear, because every press is a single queued turn.
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The next queued step, [dx, dy], or null when the queue is empty. */
    takeMove() {
      return moves.shift() ?? null;
    },
    /** The next queued encounter answer ('F', 'R', 'U', 'T' or 'K'), or null. */
    takeChoice() {
      return choices.shift() ?? null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
