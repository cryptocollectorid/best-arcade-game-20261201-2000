// Ember Drift: the rules, and nothing else. The ship flies a dying star's corona, gathers
// ember shards for score, and dodges void mines. A wave lasts WAVE.seconds; each new wave
// spawns mines faster and quicker and pays a clear bonus. Three hull (lives); a hit costs one,
// resets the combo, and grants brief invulnerability. Picking embers in quick succession
// builds a combo multiplier up to x8; a golden ember pays five times a shard. The pulse
// blast (click / Space) shatters nearby mines on a short cooldown. Shields absorb one hit;
// magnets pull embers in. Everything here is deterministic from the seeded RNG.
import { EMBER, FIELD, FX, LIVES, MINE, POWERUP, SHIP, WAVE } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_PICKUP = 8;
export const EVENT_GOLDEN = 16;
export const EVENT_PULSE = 32;
export const EVENT_SHIELD = 64;

const KIND_EMBER = 'ember';
const KIND_MINE = 'mine';
const KIND_POWERUP = 'powerup';

function edgeSpawn(random) {
  const side = random.int(0, 3);
  const margin = 30;
  if (side === 0) return { x: -margin, y: random.range(0, FIELD.height) };
  if (side === 1) return { x: FIELD.width + margin, y: random.range(0, FIELD.height) };
  if (side === 2) return { x: random.range(0, FIELD.width), y: -margin };
  return { x: random.range(0, FIELD.width), y: FIELD.height + margin };
}

export function createWorld(random) {
  const state = {
    ship: { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, angle: -Math.PI / 2, invulnerable: 0, shield: false, magnet: 0, pulseCooldown: 0 },
    embers: [],
    mines: [],
    powerups: [],
    particles: [],
    texts: [],
    score: 0,
    combo: 0,
    comboTimer: 0,
    lives: LIVES,
    wave: 1,
    waveTimer: 0,
    elapsed: 0,
    emberTimer: 0,
    mineTimer: 0,
    powerupTimer: POWERUP.spawnEverySeconds,
    pulseRing: 0,
    shake: 0,
    stars: [],
  };

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= FX.maxParticles) return;
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, age: 0, life: random.range(0.35, 0.8), color, size: random.range(1.5, 3.5) });
    }
  }

  function addText(x, y, text, color) {
    state.texts.push({ x, y, text, color, age: 0, life: 0.9 });
  }

  function spawnEmber() {
    const golden = random.next() < EMBER.goldenChance;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      x = random.range(40, FIELD.width - 40);
      y = random.range(60, FIELD.height - 40);
      const dx = x - state.ship.x;
      const dy = y - state.ship.y;
      if (dx * dx + dy * dy > 120 * 120) break;
    }
    state.embers.push({ kind: KIND_EMBER, x, y, golden, age: random.range(0, Math.PI * 2), bob: random.range(0.5, 1.2) });
  }

  function spawnMine() {
    const at = edgeSpawn(random);
    const chaser = state.wave >= 3 && random.next() < MINE.chaserChancePerWave * state.wave;
    const speed = Math.min(MINE.maxSpeed, MINE.minSpeed + MINE.speedPerWave * (state.wave - 1) + random.range(-10, 25));
    const angle = Math.atan2(FIELD.height / 2 - at.y + random.range(-140, 140), FIELD.width / 2 - at.x + random.range(-140, 140));
    state.mines.push({
      kind: KIND_MINE,
      x: at.x,
      y: at.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      speed,
      chaser,
      spin: random.range(-2.4, 2.4),
      angle: random.range(0, Math.PI * 2),
      age: 0,
    });
  }

  function spawnPowerup() {
    const kind = random.next() < 0.5 ? 'shield' : 'magnet';
    state.powerups.push({
      kind: KIND_POWERUP,
      power: kind,
      x: random.range(60, FIELD.width - 60),
      y: random.range(70, FIELD.height - 60),
      vx: random.range(-14, 14),
      vy: random.range(-14, 14),
      age: 0,
    });
  }

  function reset() {
    state.ship.x = FIELD.width / 2;
    state.ship.y = FIELD.height / 2;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -Math.PI / 2;
    state.ship.invulnerable = 0;
    state.ship.shield = false;
    state.ship.magnet = 0;
    state.ship.pulseCooldown = 0;
    state.embers = [];
    state.mines = [];
    state.powerups = [];
    state.particles = [];
    state.texts = [];
    state.score = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.waveTimer = 0;
    state.elapsed = 0;
    state.emberTimer = 0.4;
    state.mineTimer = 1.2;
    state.powerupTimer = POWERUP.spawnEverySeconds;
    state.pulseRing = 0;
    state.shake = 0;
    state.stars = [];
    for (let i = 0; i < 110; i += 1) {
      state.stars.push({ x: random.range(0, FIELD.width), y: random.range(0, FIELD.height), size: random.range(0.6, 2.2), twinkle: random.range(0, Math.PI * 2), speed: random.range(0.4, 1.6) });
    }
    for (let i = 0; i < 4; i += 1) spawnEmber();
  }

  function firePulse() {
    const ship = state.ship;
    if (ship.pulseCooldown > 0) return 0;
    ship.pulseCooldown = SHIP.pulseCooldownSeconds;
    state.pulseRing = 1;
    state.shake = Math.max(state.shake, FX.shakeOnPulse);
    let cleared = 0;
    for (const mine of state.mines) {
      const dx = mine.x - ship.x;
      const dy = mine.y - ship.y;
      if (dx * dx + dy * dy < SHIP.pulseRadius * SHIP.pulseRadius) {
        mine.dead = true;
        cleared += 1;
        burst(mine.x, mine.y, '#b78cff', 10, 160);
      }
    }
    state.mines = state.mines.filter((m) => !m.dead);
    if (cleared > 0) {
      const points = cleared * 5;
      state.score += points;
      addText(ship.x, ship.y - 30, `+${points}`, '#b78cff');
    }
    return EVENT_PULSE;
  }

  function hitShip(mine) {
    const ship = state.ship;
    if (ship.invulnerable > 0) return 0;
    mine.dead = true;
    burst(ship.x, ship.y, '#ff5d5d', 26, 260);
    burst(mine.x, mine.y, '#b78cff', 14, 200);
    state.shake = FX.shakeOnHit;
    if (ship.shield) {
      ship.shield = false;
      ship.invulnerable = 1.2;
      addText(ship.x, ship.y - 30, 'SHIELD DOWN', '#7fe7ff');
      return EVENT_HIT | EVENT_SHIELD;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    ship.invulnerable = SHIP.invulnerableSeconds;
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  // Advance the world one fixed step. `steer` is the ship's thrust direction, `pulse`
  // fires the pulse blast. `ambient` runs the backdrop only (title screen): embers drift
  // in, nothing can hurt the ship. Returns the events that happened, as a bitmask.
  function step(dt, steer, pulse, ambient) {
    const ship = state.ship;
    let events = 0;
    state.elapsed += dt;

    if (ambient) {
      state.emberTimer -= dt;
      if (state.emberTimer <= 0 && state.embers.length < EMBER.maxOnField) {
        spawnEmber();
        state.emberTimer = EMBER.spawnEverySeconds;
      }
      for (const ember of state.embers) ember.age += dt * ember.bob;
      return 0;
    }

    // Waves: every WAVE.seconds the wave rises, mines quicken, and a bonus is paid.
    state.waveTimer += dt;
    if (state.waveTimer >= WAVE.seconds) {
      state.waveTimer -= WAVE.seconds;
      state.wave += 1;
      const bonus = WAVE.clearBonus + (state.wave - 1) * 25;
      state.score += bonus;
      addText(FIELD.width / 2, 120, `WAVE ${state.wave}  +${bonus}`, '#ffd166');
      events |= EVENT_WAVE;
    }

    // The ship: thrust, drag, top speed, soft walls, and the pulse cooldown ticking down.
    const ax = steer.x * SHIP.thrust;
    const ay = steer.y * SHIP.thrust;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
    if (speed > 24) ship.angle = Math.atan2(ship.vy, ship.vx);
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    if (ship.magnet > 0) ship.magnet -= dt;
    if (ship.pulseCooldown > 0) ship.pulseCooldown -= dt;
    if (state.pulseRing > 0) state.pulseRing = Math.max(0, state.pulseRing - dt * 2.2);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    if (pulse) events |= firePulse();

    // Spawning: embers on a steady beat, mines quicker as the waves rise.
    state.emberTimer -= dt;
    if (state.emberTimer <= 0 && state.embers.length < EMBER.maxOnField) {
      spawnEmber();
      state.emberTimer = EMBER.spawnEverySeconds;
    }
    state.mineTimer -= dt;
    if (state.mineTimer <= 0 && state.mines.length < MINE.maxOnField) {
      spawnMine();
      const interval = Math.max(0.55, MINE.spawnEverySeconds - (state.wave - 1) * 0.12);
      state.mineTimer = interval * random.range(0.75, 1.25);
    }
    state.powerupTimer -= dt;
    if (state.powerupTimer <= 0) {
      spawnPowerup();
      state.powerupTimer = POWERUP.spawnEverySeconds * random.range(0.9, 1.2);
    }

    // Embers: bob, drift toward a magnetised ship, and pay out on touch.
    for (const ember of state.embers) {
      ember.age += dt * ember.bob;
      if (ship.magnet > 0) {
        const dx = ship.x - ember.x;
        const dy = ship.y - ember.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 260) {
          ember.x += (dx / dist) * 320 * dt;
          ember.y += (dy / dist) * 320 * dt;
        }
      }
      const dx = ember.x - ship.x;
      const dy = ember.y - ship.y;
      const reach = SHIP.radius + EMBER.radius + 4;
      if (dx * dx + dy * dy < reach * reach) {
        ember.dead = true;
        state.combo = Math.min(state.combo + 1, EMBER.maxCombo);
        state.comboTimer = EMBER.comboWindowSeconds;
        const value = (ember.golden ? EMBER.goldenValue : EMBER.value) * state.combo;
        state.score += value;
        burst(ember.x, ember.y, ember.golden ? '#ffd166' : '#ff9a3d', ember.golden ? 18 : 10, 150);
        addText(ember.x, ember.y - 14, `+${value}${state.combo > 1 ? ` x${state.combo}` : ''}`, ember.golden ? '#ffd166' : '#ffb37a');
        events |= ember.golden ? EVENT_GOLDEN : EVENT_PICKUP;
      }
    }
    state.embers = state.embers.filter((e) => !e.dead);

    // Mines: drift, spin, and chase a little from wave 3 on; a touch costs a hull.
    for (const mine of state.mines) {
      mine.age += dt;
      mine.angle += mine.spin * dt;
      if (mine.chaser) {
        const dx = ship.x - mine.x;
        const dy = ship.y - mine.y;
        const dist = Math.hypot(dx, dy) || 1;
        const pull = MINE.chaserSpeed / Math.max(60, dist);
        mine.vx += (dx / dist) * pull * 60 * dt;
        mine.vy += (dy / dist) * pull * 60 * dt;
        const ms = Math.hypot(mine.vx, mine.vy);
        const cap = mine.speed * 1.15;
        if (ms > cap) { mine.vx = (mine.vx / ms) * cap; mine.vy = (mine.vy / ms) * cap; }
      }
      mine.x += mine.vx * dt;
      mine.y += mine.vy * dt;
      const dx = mine.x - ship.x;
      const dy = mine.y - ship.y;
      const reach = SHIP.radius + MINE.radius - 4;
      if (dx * dx + dy * dy < reach * reach) events |= hitShip(mine);
      if (mine.x < -70 || mine.x > FIELD.width + 70 || mine.y < -70 || mine.y > FIELD.height + 70) mine.dead = true;
    }
    state.mines = state.mines.filter((m) => !m.dead);
    if (events & EVENT_OVER) {
      state.mines = state.mines.filter((m) => {
        const dx = m.x - ship.x;
        const dy = m.y - ship.y;
        return dx * dx + dy * dy > 200 * 200;
      });
    }

    // Power-ups: drift slowly, and grant their gift on touch.
    for (const power of state.powerups) {
      power.age += dt;
      power.x += power.vx * dt;
      power.y += power.vy * dt;
      if (power.x < 30 || power.x > FIELD.width - 30) power.vx *= -1;
      if (power.y < 50 || power.y > FIELD.height - 30) power.vy *= -1;
      const dx = power.x - ship.x;
      const dy = power.y - ship.y;
      const reach = SHIP.radius + POWERUP.radius + 4;
      if (dx * dx + dy * dy < reach * reach) {
        power.dead = true;
        if (power.power === 'shield') {
          ship.shield = true;
          addText(power.x, power.y - 16, 'SHIELD UP', '#7fe7ff');
        } else {
          ship.magnet = POWERUP.magnetSeconds;
          addText(power.x, power.y - 16, 'MAGNET!', '#c9f27e');
        }
        burst(power.x, power.y, '#7fe7ff', 14, 140);
        events |= EVENT_SHIELD;
      }
      if (power.age > 12) power.dead = true;
    }
    state.powerups = state.powerups.filter((p) => !p.dead);

    // Cosmetics: particles fade, score texts float up.
    for (const p of state.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    state.particles = state.particles.filter((p) => p.age < p.life);
    for (const t of state.texts) {
      t.age += dt;
      t.y -= 26 * dt;
    }
    state.texts = state.texts.filter((t) => t.age < t.life);
    return events;
  }

  reset();
  return { state, reset, step };
}
