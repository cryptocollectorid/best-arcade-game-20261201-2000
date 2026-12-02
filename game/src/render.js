// Ember Drift: everything the eye sees. One canvas, scaled to the window with letterbox
// margins, drawn in logical field coordinates. The HUD is always on: SCORE at the top
// centre, hull (lives) as hearts in the top-left corner, WAVE at the top right, and the
// combo and pulse cooldown beneath. Title, pause and game over are full screens over the
// live field; the game over screen shows the final score and the best.
import { EMBER, FIELD, LIVES, MINE, POWERUP, SHIP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function heart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -5);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff5d7e' : 'rgba(255,255,255,0.16)';
  ctx.fill();
  if (filled) {
    ctx.shadowColor = '#ff5d7e';
    ctx.shadowBlur = 10;
    ctx.fill();
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { width: 1, height: 1, factor: 1, offsetX: 0, offsetY: 0, dpr: 1 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const factor = Math.min(w / FIELD.width, h / FIELD.height);
    view = {
      width: w, height: h, factor,
      offsetX: (w - FIELD.width * factor) / 2,
      offsetY: (h - FIELD.height * factor) / 2,
      dpr,
    };
  }
  window.addEventListener('resize', resize);
  resize();

  function glowCircle(x, y, radius, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawBackground(state, time) {
    const g = ctx.createRadialGradient(FIELD.width / 2, FIELD.height * 0.42, 40, FIELD.width / 2, FIELD.height * 0.42, 560);
    g.addColorStop(0, '#2a0a3d');
    g.addColorStop(0.45, '#150826');
    g.addColorStop(1, '#07030f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // The dying star: a hot glow low on the field, the thing the embers fell from.
    glowCircle(FIELD.width / 2, FIELD.height + 190, 420, 'rgba(255,110,40,0.55)', 0.9);
    glowCircle(FIELD.width * 0.16, FIELD.height * 0.2, 200, 'rgba(120,60,220,0.25)', 0.8);
    for (const star of state.stars) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * star.speed + star.twinkle));
      ctx.globalAlpha = tw * 0.9;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawEmber(ember) {
    const bob = Math.sin(ember.age * 2.2) * 2;
    const y = ember.y + bob;
    const color = ember.golden ? '#ffd166' : '#ff9a3d';
    glowCircle(ember.x, y, ember.golden ? 26 : 20, color, 0.55);
    ctx.save();
    ctx.translate(ember.x, y);
    ctx.rotate(ember.age * 0.6);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -EMBER.radius);
    ctx.lineTo(EMBER.radius * 0.62, 0);
    ctx.lineTo(0, EMBER.radius);
    ctx.lineTo(-EMBER.radius * 0.62, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, EMBER.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMine(mine) {
    glowCircle(mine.x, mine.y, MINE.radius + 14, 'rgba(150,90,255,0.5)', 0.6);
    ctx.save();
    ctx.translate(mine.x, mine.y);
    ctx.rotate(mine.angle);
    ctx.fillStyle = mine.chaser ? '#c44dff' : '#8b5cf6';
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i += 1) {
      const r = i % 2 === 0 ? MINE.radius + 5 : MINE.radius - 3;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2a0a3d';
    ctx.beginPath();
    ctx.arc(0, 0, MINE.radius - 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mine.chaser ? '#ff5d7e' : '#ff8ad8';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPowerup(power) {
    const pulse = 1 + Math.sin(power.age * 4) * 0.12;
    ctx.save();
    ctx.translate(power.x, power.y);
    ctx.scale(pulse, pulse);
    if (power.power === 'shield') {
      glowCircle(0, 0, 26, 'rgba(127,231,255,0.6)', 0.7);
      ctx.strokeStyle = '#7fe7ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * POWERUP.radius, Math.sin(a) * POWERUP.radius);
        else ctx.lineTo(Math.cos(a) * POWERUP.radius, Math.sin(a) * POWERUP.radius);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#7fe7ff';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 0, 1);
    } else {
      glowCircle(0, 0, 26, 'rgba(201,242,126,0.6)', 0.7);
      ctx.strokeStyle = '#c9f27e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -2, 8, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8, -2);
      ctx.lineTo(-8, 5);
      ctx.moveTo(8, -2);
      ctx.lineTo(8, 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawShip(ship, time) {
    const blink = ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (!blink) {
      glowCircle(0, 0, 34, 'rgba(255,170,60,0.5)', 0.8);
      // Engine flame, flickering with speed.
      const speed = Math.hypot(ship.vx, ship.vy);
      const flame = 10 + Math.min(speed / 30, 10) + Math.sin(time * 31) * 3;
      ctx.fillStyle = '#ff9a3d';
      ctx.beginPath();
      ctx.moveTo(-10, 6);
      ctx.lineTo(-10 - flame, 0);
      ctx.lineTo(-10, -6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-11, 11);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-11, -11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff5d5d';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-4, 6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, -6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    if (ship.shield) {
      ctx.save();
      ctx.strokeStyle = 'rgba(127,231,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, SHIP.radius + 9 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawHud(state, best) {
    ctx.textBaseline = 'alphabetic';
    // Score, top centre, big and always readable.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 38);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('S C O R E', FIELD.width / 2, 56);
    if (state.combo > 1) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, 76);
      ctx.fillStyle = 'rgba(255,209,102,0.5)';
      ctx.fillRect(FIELD.width / 2 - 40, 82, 80 * (state.comboTimer / 3), 3);
    }
    // Lives, top-left corner, as hearts.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('H U L L', 18, 20);
    for (let i = 0; i < LIVES; i += 1) heart(ctx, 30 + i * 26, 36, 15, i < state.lives);
    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('W A V E', FIELD.width - 18, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(String(state.wave), FIELD.width - 18, 46);
    // Pulse cooldown, bottom centre.
    const ready = state.ship.pulseCooldown <= 0;
    ctx.textAlign = 'center';
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = ready ? 'rgba(183,140,255,0.95)' : 'rgba(255,255,255,0.35)';
    ctx.fillText(ready ? 'PULSE READY — CLICK / SPACE' : 'PULSE CHARGING…', FIELD.width / 2, FIELD.height - 14);
    if (!ready) {
      const frac = 1 - state.ship.pulseCooldown / SHIP.pulseCooldownSeconds;
      ctx.fillStyle = 'rgba(183,140,255,0.4)';
      ctx.fillRect(FIELD.width / 2 - 50, FIELD.height - 10, 100 * frac, 3);
    }
    if (best > 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.font = `600 11px ${FONT}`;
      ctx.fillText(`BEST ${best}`, 18, FIELD.height - 14);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(7,3,15,0.72)';
    ctx.strokeStyle = 'rgba(255,154,61,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
  }

  function drawTitle(state, best) {
    panel(FIELD.width / 2 - 300, 92, 600, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb37a';
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText('EMBER DRIFT', FIELD.width / 2, 158);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `400 17px ${FONT}`;
    ctx.fillText('A spark-ship, a dying star, and a sky full of mines.', FIELD.width / 2, 192);
    ctx.fillStyle = '#ffd166';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('◆  Collect embers — chain them for a combo up to x8', FIELD.width / 2, 232);
    ctx.fillText('◆  Dodge the void mines — 3 hull, one hit each', FIELD.width / 2, 258);
    ctx.fillText('◆  Click / Space fires a pulse that shatters mines', FIELD.width / 2, 284);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('WASD / ARROWS to fly · MOUSE to steer · P pause · M mute', FIELD.width / 2, 326);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 366);
    if (best > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(`BEST SCORE  ${best}`, FIELD.width / 2, 398);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(7,3,15,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText('Press P or Space to keep flying', FIELD.width / 2, FIELD.height / 2 + 26);
  }

  function drawOver(state, best) {
    panel(FIELD.width / 2 - 280, 130, 560, 270);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d7e';
    ctx.font = `800 46px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, 196);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText(`The corona claims another spark-ship. Wave ${state.wave} reached.`, FIELD.width / 2, 228);
    ctx.fillStyle = '#fff';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(`FINAL SCORE  ${state.score}`, FIELD.width / 2, 282);
    ctx.fillStyle = state.score >= best && state.score > 0 ? '#ffd166' : 'rgba(255,255,255,0.6)';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(state.score >= best && state.score > 0 ? `★ NEW BEST — ${best} ★` : `BEST  ${best}`, FIELD.width / 2, 316);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', FIELD.width / 2, 360);
  }

  function draw(state, screen, best, time) {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.fillStyle = '#07030f';
    ctx.fillRect(0, 0, view.width, view.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    ctx.save();
    ctx.translate(view.offsetX + shakeX * view.factor, view.offsetY + shakeY * view.factor);
    ctx.scale(view.factor, view.factor);
    drawBackground(state, time);
    for (const ember of state.embers) drawEmber(ember);
    for (const power of state.powerups) drawPowerup(power);
    for (const mine of state.mines) drawMine(mine);
    if (state.pulseRing > 0) {
      ctx.save();
      ctx.globalAlpha = state.pulseRing * 0.8;
      ctx.strokeStyle = '#b78cff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(state.ship.x, state.ship.y, SHIP.pulseRadius * (1.15 - state.pulseRing * 0.15), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (screen !== SCREEN_TITLE) drawShip(state.ship, time);
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of state.texts) {
      ctx.globalAlpha = Math.max(0, 1 - t.age / t.life);
      ctx.fillStyle = t.color;
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) {
      drawHud(state, best);
      drawOver(state, best);
    }
    ctx.restore();
  }

  return {
    draw,
    resize,
    // What input.js needs to turn a mouse position into field coordinates.
    scaleFor(shipX, shipY) {
      return { factor: view.factor, offsetX: view.offsetX, offsetY: view.offsetY, shipX, shipY };
    },
  };
}
