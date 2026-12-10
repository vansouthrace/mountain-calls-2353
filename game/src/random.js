// A small seeded random source (splitmix32): the same seed always deals the
// same mountain, which is what makes the screenshot scenes repeatable. Every
// roll the game makes comes from here, never from Math.random.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function next() {
    state = (state + 0x9e3779b9) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    z = (z ^ (z >>> 15)) >>> 0;
    return z / 4294967296;
  }
  return {
    /** A float in [0, 1). */
    next,
    /** An integer from 0 to `max - 1`. */
    int(max) {
      return Math.floor(next() * max);
    },
    /** An integer from `low` to `high`, both ends included. */
    range(low, high) {
      return low + Math.floor(next() * (high - low + 1));
    },
    /** One element of `list`, chosen uniformly. */
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    /** True with probability `chance` (0 to 1). */
    chance(chance) {
      return next() < chance;
    },
    /** A shuffled copy of `list`, in place on the copy. */
    shuffle(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        const held = copy[i];
        copy[i] = copy[j];
        copy[j] = held;
      }
      return copy;
    },
  };
}
