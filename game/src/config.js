// Ember Drift: every tunable number in one place, so difficulty and feel are tuned here
// and nowhere else. The play field is a fixed logical size; the renderer scales it to the
// window, so the game plays the same on any desktop screen.
export const FIELD = { width: 960, height: 540 };
export const STEP = 1 / 60;
export const LIVES = 3;
export const BEST_KEY = 'ember-drift-best';

// The spark-ship: thrust, drag and top speed. It steers toward the keys or the mouse.
export const SHIP = {
  radius: 14,
  thrust: 1500,
  maxSpeed: 340,
  drag: 1.6,
  invulnerableSeconds: 2.0,
  pulseCooldownSeconds: 2.5,
  pulseRadius: 130,
};

// Ember shards: the points. A fresh shard is worth 10 times the combo; a golden ember 50.
export const EMBER = {
  radius: 9,
  value: 10,
  goldenValue: 50,
  goldenChance: 0.08,
  maxOnField: 7,
  spawnEverySeconds: 0.9,
  comboWindowSeconds: 3.0,
  maxCombo: 8,
};

// Void mines: the danger. They drift in from the edges and spin; later waves add chasers.
export const MINE = {
  radius: 16,
  spawnEverySeconds: 1.6,
  minSpeed: 55,
  speedPerWave: 9,
  maxSpeed: 210,
  chaserChancePerWave: 0.06,
  chaserSpeed: 95,
  maxOnField: 26,
};

// Power-ups: a shield (one free hit) and a magnet (embers fly to the ship).
export const POWERUP = {
  radius: 13,
  spawnEverySeconds: 14,
  magnetSeconds: 8,
};

// A wave lasts 25 seconds; each new wave is faster, denser and worth a bonus.
export const WAVE = { seconds: 25, clearBonus: 100 };

// Particles and shake: the feel. Purely cosmetic, never part of the rules.
export const FX = { maxParticles: 240, shakeOnHit: 14, shakeOnPulse: 6 };
