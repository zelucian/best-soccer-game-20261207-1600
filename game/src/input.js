// Keyboard and mouse: arrows or WASD to run, Shift to sprint, Space to pass,
// X to shoot, a click to pass toward that spot, P to pause, M to mute.
import { CANVAS } from './config.js';

export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: CANVAS.width / 2, y: CANVAS.height / 2, inside: false },
    actionQueue: [],
    paused: false,
    pausePressed: false,
    mutePressed: false,
    confirmPressed: false,
    canvas,
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'Space') {
      input.actionQueue.push(ACTION_PASS);
      event.preventDefault();
    }
    if (event.code === 'KeyX') input.actionQueue.push(ACTION_SHOOT);
    if (event.code === 'KeyP') input.pausePressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    if (event.code === 'Enter' || event.code === 'Space') input.confirmPressed = true;
    if (MOVE_KEYS[event.code]) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * CANVAS.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * CANVAS.height;
    input.mouse.inside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * CANVAS.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * CANVAS.height;
    input.mouse.inside = true;
    // A click is a pass toward that spot: the ball goes to the teammate
    // nearest the click, or rolls there when nobody is near it.
    input.actionQueue.push({ type: ACTION_PASS, aimX: input.mouse.x, aimY: input.mouse.y });
    input.confirmPressed = true;
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  return input;
}

/** The movement vector for this frame, from the keys held down. */
export function readMove(input) {
  let x = 0;
  let y = 0;
  for (const code of input.keys) {
    const vector = MOVE_KEYS[code];
    if (vector) {
      x += vector[0];
      y += vector[1];
    }
  }
  const length = Math.hypot(x, y);
  return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
}

export function readSprint(input) {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}

/** Take and clear the next queued action, if any. */
export function takeAction(input) {
  return input.actionQueue.shift() ?? null;
}

export function takePause(input) {
  const pressed = input.pausePressed;
  input.pausePressed = false;
  return pressed;
}

export function takeMute(input) {
  const pressed = input.mutePressed;
  input.mutePressed = false;
  return pressed;
}

export function takeConfirm(input) {
  const pressed = input.confirmPressed;
  input.confirmPressed = false;
  return pressed;
}
