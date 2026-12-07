// The ball: its flight, its bounce off the woodwork, who owns it, and the two
// ways it leaves a foot — a pass that travels to a teammate and a shot that rises.
import { BALL, PITCH } from './config.js';
import { goalLineX, insideMouth, PITCH_CENTRE_Y } from './pitch.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_OUT = 4;
export const EVENT_SAVE = 8;

export function createBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: PITCH_CENTRE_Y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null,
    receiver: null,
    lastTouch: null,
    saveRolled: false,
    speed: 0,
  };
}

/** Put the ball at the centre spot, still, for a kick-off. */
export function placeForKickoff(ball) {
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = PITCH_CENTRE_Y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.receiver = null;
  ball.lastTouch = null;
  ball.saveRolled = false;
  ball.speed = 0;
}

/** Glue the ball to its owner's boot, a step ahead of where they face. */
export function carryBall(ball, player) {
  ball.x = player.x + player.facingX * 16;
  ball.y = player.y + player.facingY * 16;
  // The ball never leaves the pitch while it is carried: a keeper facing
  // their own goal cannot hold it on the line, a step from an own goal.
  ball.x = Math.min(PITCH.right - BALL.radius, Math.max(PITCH.left + BALL.radius, ball.x));
  ball.y = Math.min(PITCH.bottom - BALL.radius, Math.max(PITCH.top + BALL.radius, ball.y));
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.speed = 0;
}

function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
}

/** Send the ball toward a point at a given speed, rising a little if asked. */
export function kickBall(ball, targetX, targetY, speed, rise) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const distance = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / distance) * speed;
  ball.vy = (dy / distance) * speed;
  ball.vz = rise;
  ball.owner = null;
  ball.saveRolled = false;
  clampSpeed(ball);
}

/**
 * A pass: pick the point the receiver will reach, lead them by the ball's
 * travel time, and mark them so the ball is theirs when it arrives.
 */
export function passBall(ball, passer, receiver) {
  const distance = Math.hypot(receiver.x - ball.x, receiver.y - ball.y);
  const travel = distance / BALL.passSpeed;
  // Lead the receiver only slightly: a pass aimed far past them sails on
  // toward the goal when they cannot reach it.
  const targetX = receiver.x + receiver.vx * travel * BALL.passLead;
  const targetY = receiver.y + receiver.vy * travel * BALL.passLead;
  ball.receiver = receiver;
  ball.lastTouch = passer;
  kickBall(ball, targetX, targetY, BALL.passSpeed, 26);
}

/**
 * A shot: hard and rising toward a corner of the goal the shooter attacks,
 * with a little error so not every shot is on target.
 */
export function shootBall(ball, shooter, random) {
  const mouth = goalLineX(shooter.team.direction);
  const corner = PITCH_CENTRE_Y + (random.next() < 0.5 ? -1 : 1) * (PITCH.goalHalf - 16);
  const aimY = corner + random.range(-30, 30);
  const distance = Math.hypot(mouth - ball.x, aimY - ball.y);
  const power = Math.min(1, 0.62 + distance / 900);
  ball.receiver = null;
  ball.lastTouch = shooter;
  kickBall(ball, mouth, aimY, BALL.shotSpeed * power, BALL.shotRise * power);
}

/** Advance the ball one step. Returns goal/out events for the match to answer. */
export function stepBall(ball, dt) {
  if (ball.owner) return EVENT_NONE;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 520 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const drag = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.speed = Math.hypot(ball.vx, ball.vy);
  if (ball.speed < BALL.stopSpeed && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
    ball.speed = 0;
  }

  // Off the post: the ball is low, it hits the frame and comes back.
  const nearLine = ball.x <= PITCH.left + BALL.radius || ball.x >= PITCH.right - BALL.radius;
  if (nearLine && ball.z < 34) {
    const postTop = PITCH_CENTRE_Y - PITCH.goalHalf;
    const postBottom = PITCH_CENTRE_Y + PITCH.goalHalf;
    if (Math.abs(ball.y - postTop) < 12 || Math.abs(ball.y - postBottom) < 12) {
      ball.vx = -ball.vx * 0.55;
      ball.x = ball.x <= PITCH.left + BALL.radius ? PITCH.left + BALL.radius : PITCH.right - BALL.radius;
      return EVENT_NONE;
    }
  }

  // Across the line inside the mouth, low enough: a goal.
  if (ball.x < PITCH.left - 4 && insideMouth(ball.y) && ball.z < 44) return EVENT_GOAL_AWAY;
  if (ball.x > PITCH.right + 4 && insideMouth(ball.y) && ball.z < 44) return EVENT_GOAL_HOME;
  // Out of play anywhere else.
  if (ball.x < PITCH.left - 30 || ball.x > PITCH.right + 30 || ball.y < PITCH.top - 30 || ball.y > PITCH.bottom + 30) {
    return EVENT_OUT;
  }
  return EVENT_NONE;
}
