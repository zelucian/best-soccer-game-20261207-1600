// The screenshot scenes behind ?shot=kickoff|play|goal|end. Each one plays the
// real rules forward from a fresh match for a fixed stretch, steered by a
// simple autopilot that runs, passes and shoots like a hurried player, so the
// frame is what a real match looks like and the same seed always gives it.
import { STEP } from './config.js';
import { throwConfetti } from './crowd.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, lineUp, startMatch, stepMatch } from './match.js';
import { goalMouth, PITCH_CENTRE_Y } from './pitch.js';
import { canShoot, nearestOutfield, nearestPlayer } from './players.js';
import { AWAY_TEAM, HOME_TEAM } from './teams.js';

const PLAY_LIMIT_SECONDS = 75;

/**
 * Drive the home side's controlled player for one step: chase the ball, carry
 * it toward goal, pass when pressed, shoot when in range.
 */
export function autopilotHuman(match) {
  const controlled = match.controlled ?? nearestOutfield(match.players, match.ball.x, match.ball.y, HOME_TEAM);
  if (!controlled) return { moveX: 0, moveY: 0, sprint: false, action: null, aimX: 1, aimY: 0 };
  const ball = match.ball;
  let moveX = 0;
  let moveY = 0;
  let sprint = false;
  let action = null;
  let aimX = controlled.team.direction;
  let aimY = 0;

  if (ball.owner === controlled) {
    // A first touch: the controlled player holds the ball briefly after
    // receiving it before passing on, so a pass is a move, not a pinball.
    if (match.autoOwner !== controlled) {
      match.autoOwner = controlled;
      match.autoOwnerSince = match.clock;
    }
    const heldFor = match.clock - (match.autoOwnerSince ?? match.clock);
    const mouth = goalMouth(HOME_TEAM.direction);
    const foe = nearestPlayer(match.players, controlled.x, controlled.y, AWAY_TEAM);
    const foeDistance = foe ? Math.hypot(foe.x - controlled.x, foe.y - controlled.y) : Infinity;
    const sinceShot = match.clock - (match.autoLastShot ?? -100);
    if (canShoot(controlled, ball) && sinceShot > 3) {
      action = 'shoot';
      match.autoLastShot = match.clock;
    } else if (foeDistance < 90 && heldFor > 0.45) {
      action = 'pass';
      aimX = HOME_TEAM.direction;
      aimY = 0;
    } else {
      const dx = mouth.x - controlled.x;
      const dy = (PITCH_CENTRE_Y + (controlled.y - PITCH_CENTRE_Y) * 0.4) - controlled.y;
      const length = Math.hypot(dx, dy) || 1;
      moveX = dx / length;
      moveY = dy / length;
      sprint = foeDistance > 110 && controlled.stamina > 35;
    }
  } else {
    match.autoOwner = null;
    const targetX = ball.owner ? ball.owner.x : ball.x + ball.vx * 0.25;
    const targetY = ball.owner ? ball.owner.y : ball.y + ball.vy * 0.25;
    const dx = targetX - controlled.x;
    const dy = targetY - controlled.y;
    const length = Math.hypot(dx, dy) || 1;
    if (length > 12) {
      moveX = dx / length;
      moveY = dy / length;
      sprint = length > 160 && controlled.stamina > 35;
    }
  }
  return { moveX, moveY, sprint, action, aimX, aimY };
}

/** The kick-off scene: both teams lined up, the board at 0-0, 00:00. */
function stageKickoff(match) {
  lineUp(match, HOME_TEAM);
  match.phase = PHASE_TITLE;
  match.phaseTime = 0;
  return { screen: PHASE_TITLE, best: 0 };
}

/** Live play: let the match develop, then freeze on a shot in flight. */
function stagePlay(match) {
  startMatch(match);
  const limit = Math.floor(PLAY_LIMIT_SECONDS / STEP);
  for (let index = 0; index < limit; index += 1) {
    stepMatch(match, autopilotHuman(match), STEP);
    const ball = match.ball;
    if (match.clock > 20 && !ball.owner && ball.speed > 480 && ball.z > 8) break;
    if (match.phase === PHASE_FULLTIME) break;
  }
  return { screen: PHASE_PLAY, best: 0 };
}

/** A goal: the forward is put on the edge of the box and finishes far-corner. */
function stageGoal(match, crowd) {
  startMatch(match);
  match.scoreHome = 1;
  match.scoreAway = 1;
  match.clock = 89.6;
  lineUp(match, HOME_TEAM);
  const forward = match.players.find((player) => player.team === HOME_TEAM && player.role === 'forward');
  const keeper = match.players.find((player) => player.team === AWAY_TEAM && player.role === 'keeper');
  forward.x = 1010;
  forward.y = PITCH_CENTRE_Y + 40;
  forward.facingX = 1;
  forward.facingY = 0;
  keeper.y = PITCH_CENTRE_Y - 100;
  match.ball.x = forward.x + 16;
  match.ball.y = forward.y;
  match.ball.owner = forward;
  match.ball.lastTouch = forward;
  match.phase = PHASE_PLAY;
  match.phaseTime = 0;
  shootNow(match, forward);
  for (let index = 0; index < Math.floor(6 / STEP); index += 1) {
    const event = stepMatch(match, null, STEP);
    if (event === 'goal') throwConfetti(crowd, match.random);
    if (match.phase === PHASE_GOAL && match.phaseTime > 1.0) break;
  }
  return { screen: PHASE_GOAL, best: 0 };
}

function shootNow(match, shooter) {
  // A low, hard finish at the far corner, taken from the edge of the box.
  const mouthX = 1220;
  const aimY = PITCH_CENTRE_Y + 52;
  const dx = mouthX - match.ball.x;
  const dy = aimY - match.ball.y;
  const distance = Math.hypot(dx, dy) || 1;
  match.ball.vx = (dx / distance) * 740;
  match.ball.vy = (dy / distance) * 740;
  match.ball.vz = 120;
  match.ball.owner = null;
  match.ball.receiver = null;
  match.ball.lastTouch = shooter;
  match.shotsHome += 1;
}

/** A whole match, played out by the autopilot, frozen at the final whistle. */
function stageEnd(match) {
  startMatch(match);
  // Step until the whistle, however many goals and restarts intervene: the
  // clock only runs in open play, so a fixed step budget would stop short.
  for (let index = 0; index < Math.floor(300 / STEP); index += 1) {
    stepMatch(match, autopilotHuman(match), STEP);
    if (match.phase === PHASE_FULLTIME) break;
  }
  return { screen: PHASE_FULLTIME, best: `${HOME_TEAM.name} ${match.scoreHome} - ${match.scoreAway} ${AWAY_TEAM.name}` };
}

/**
 * Set `match` and `crowd` to the named scene (kickoff, play, goal or end;
 * any other name is kickoff) and return the screen to draw over it.
 */
export function stageShot(name, match, crowd) {
  if (name === 'play') return stagePlay(match);
  if (name === 'goal') return stageGoal(match, crowd);
  if (name === 'end') return stageEnd(match);
  return stageKickoff(match);
}
