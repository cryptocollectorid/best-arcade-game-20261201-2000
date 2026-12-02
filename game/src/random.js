// A tiny seeded RNG (mulberry32) so a ?seed=N game replays exactly the same way:
// the same embers, mines and starfield every time, which is what makes the staged
// screenshots deterministic and lets a player re-run a lucky seed.
export function createRandom(seed) {
  let state = seed >>> 0;
  return {
    next() {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
