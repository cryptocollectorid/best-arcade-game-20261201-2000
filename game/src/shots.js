// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the nearest ember, push away from mines that get close, fire the pulse when mines
// crowd in), so each frame is what a real game looks like and the same seed always gives
// the same frame. The end scene's pilot flies carelessly, so it is caught out once the
// mines speed up, as a hurried player is.
import { FIELD, SHIP, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const ACTION_SECONDS = 34;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Steer toward the nearest ember, pushed away from any mine that gets close. */
function autopilot(state, cautious, pulseReady) {
  const ship = state.ship;
  let ember = null;
  let bestDist = Infinity;
  for (const item of state.embers) {
    const d = (item.x - ship.x) ** 2 + (item.y - ship.y) ** 2;
    if (d < bestDist) { bestDist = d; ember = item; }
  }
  let x = 0;
  let y = 0;
  if (ember) {
    const d = Math.hypot(ember.x - ship.x, ember.y - ship.y) || 1;
    x = (ember.x - ship.x) / d;
    y = (ember.y - ship.y) / d;
  }
  let pulse = false;
  if (cautious) {
    for (const mine of state.mines) {
      const dx = ship.x - mine.x;
      const dy = ship.y - mine.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 170) {
        const push = (170 - d) / 170 * 2.4;
        x += (dx / d) * push;
        y += (dy / d) * push;
      }
      if (pulseReady && d < SHIP.pulseRadius * 0.9) pulse = true;
    }
  }
  const len = Math.hypot(x, y);
  if (len < 0.05) {
    x = (FIELD.width / 2 - ship.x) / FIELD.width;
    y = (FIELD.height / 2 - ship.y) / FIELD.height;
  } else {
    x /= len;
    y /= len;
  }
  return { steer: { x, y }, pulse };
}

/**
 * Set `world` to the named scene (start, play, action or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    for (let t = 0; t < START_SECONDS; t += SAMPLE) world.step(SAMPLE, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'action' ? ACTION_SECONDS : PLAY_SECONDS;
  for (let t = 0; t < limit; t += SAMPLE) {
    // The end scene's pilot flies well for the first half-minute, then gets careless:
    // a game over in wave 1 with a tiny score says nothing about the game.
    const carefulNow = name !== 'end' || t < 30;
    const { steer, pulse } = autopilot(world.state, carefulNow, world.state.ship.pulseCooldown <= 0);
    if (world.step(SAMPLE, steer, pulse, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
