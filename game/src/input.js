// Keyboard and mouse, read fresh every frame. WASD or arrows steer the ship, holding the
// mouse button steers it toward the pointer instead, click (or Space) fires the pulse blast,
// P pauses, M mutes, R restarts, and Space / Enter / click confirms on the title and game
// over screens. Actions are edge-triggered: takeActions() returns each press once.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;
export const ACTION_PULSE = 16;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM | ACTION_PULSE,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
};

export function createInput(canvas) {
  const keys = new Set();
  let queued = 0;
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;
  let mouseSeen = false;

  function press(action) {
    queued |= action;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) {
      press(action);
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseSeen = true;
  }
  canvas.addEventListener('pointermove', trackMouse);
  canvas.addEventListener('pointerdown', (event) => {
    trackMouse(event);
    mouseDown = true;
    press(ACTION_PULSE | ACTION_CONFIRM);
  });
  window.addEventListener('pointerup', () => { mouseDown = false; });

  // The steering vector for this frame: keys first, mouse-hold second, otherwise still.
  function direction(scale) {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len, fromMouse: false };
    }
    if (mouseDown && mouseSeen) {
      const dx = (mouseX - scale.offsetX) / scale.factor - scale.shipX;
      const dy = (mouseY - scale.offsetY) / scale.factor - scale.shipY;
      const len = Math.hypot(dx, dy);
      if (len > 12) return { x: dx / len, y: dy / len, fromMouse: true };
    }
    return { x: 0, y: 0, fromMouse: false };
  }

  return {
    direction,
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
  };
}
