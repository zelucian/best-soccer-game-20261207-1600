// The pitch itself: its geometry, the lines drawn on it, and the questions the
// rules ask of it — is the ball in, is it a goal, where does a restart go.
import { PITCH } from './config.js';

export const PITCH_CENTRE_X = (PITCH.left + PITCH.right) / 2;
export const PITCH_CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;
export const PITCH_WIDTH = PITCH.right - PITCH.left;
export const PITCH_HEIGHT = PITCH.bottom - PITCH.top;

/** The goal a team attacks: +1 attacks the right-hand goal, -1 the left. */
export function goalLineX(direction) {
  return direction > 0 ? PITCH.right : PITCH.left;
}

/** The centre of the goal mouth a team attacks. */
export function goalMouth(direction) {
  return { x: goalLineX(direction), y: PITCH_CENTRE_Y };
}

/** True when the point is inside the goal mouth's vertical span. */
export function insideMouth(y) {
  return Math.abs(y - PITCH_CENTRE_Y) <= PITCH.goalHalf;
}

/** True when the point is inside the pitch rectangle. */
export function insidePitch(x, y) {
  return x >= PITCH.left && x <= PITCH.right && y >= PITCH.top && y <= PITCH.bottom;
}

export function clampToPitch(x, y, margin) {
  return {
    x: Math.min(PITCH.right - margin, Math.max(PITCH.left + margin, x)),
    y: Math.min(PITCH.bottom - margin, Math.max(PITCH.top + margin, y)),
  };
}

/** The spot a kick-in restarts from: the nearest point inside the pitch. */
export function restartSpot(x, y) {
  return clampToPitch(x, y, 30);
}

/**
 * The formation spots for a five-a-side team, as fractions of the pitch from
 * its own goal, so the same table serves both directions. Rows are
 * [goalkeeper, defender, defender, midfielder, forward].
 */
export const FORMATION = [
  { fx: 0.06, fy: 0.5 },
  { fx: 0.28, fy: 0.26 },
  { fx: 0.28, fy: 0.74 },
  { fx: 0.5, fy: 0.5 },
  { fx: 0.68, fy: 0.5 },
];

/** A formation spot in pitch coordinates for a team attacking `direction`. */
export function formationSpot(index, direction) {
  const spot = FORMATION[index];
  const fx = direction > 0 ? spot.fx : 1 - spot.fx;
  return {
    x: PITCH.left + fx * PITCH_WIDTH,
    y: PITCH.top + spot.fy * PITCH_HEIGHT,
  };
}

/** The penalty box a team defends, as a rectangle. */
export function defendedBox(direction) {
  const depth = 150;
  const half = 190;
  if (direction > 0) {
    return { left: PITCH.right - depth, right: PITCH.right, top: PITCH_CENTRE_Y - half, bottom: PITCH_CENTRE_Y + half };
  }
  return { left: PITCH.left, right: PITCH.left + depth, top: PITCH_CENTRE_Y - half, bottom: PITCH_CENTRE_Y + half };
}
