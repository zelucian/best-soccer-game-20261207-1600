// The players: how they run, tire, press and shoot, and the simple brain that
// drives everyone except the one the human controls.
import { AI, BALL, KEEPER, PLAYER, PITCH, STAMINA, STEP } from './config.js';
import { clampToPitch, defendedBox, formationSpot, goalMouth, PITCH_CENTRE_X, PITCH_CENTRE_Y } from './pitch.js';
import { passBall, shootBall } from './ball.js';
import { AWAY_TEAM, HOME_TEAM } from './teams.js';

export function createPlayer(team, squadIndex) {
  const member = team.squad[squadIndex];
  const spot = formationSpot(squadIndex, team.direction);
  return {
    team,
    index: squadIndex,
    name: member.name,
    number: member.number,
    role: member.role,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    facingX: team.direction,
    facingY: 0,
    stamina: STAMINA.max,
    sprinting: false,
    pressTime: 0,
    aiCooldown: 0,
    homeX: spot.x,
    homeY: spot.y,
  };
}

export function createSquads() {
  const players = [];
  for (let index = 0; index < 5; index += 1) players.push(createPlayer(HOME_TEAM, index));
  for (let index = 0; index < 5; index += 1) players.push(createPlayer(AWAY_TEAM, index));
  return players;
}

export function teamPlayers(players, team) {
  return players.filter((player) => player.team === team);
}

export function nearestPlayer(players, x, y, team) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (team && player.team !== team) continue;
    const distance = Math.hypot(player.x - x, player.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}

/** The nearest outfield player of a team to a point (goalkeepers never chase). */
export function nearestOutfield(players, x, y, team) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.team !== team || player.role === 'keeper') continue;
    const distance = Math.hypot(player.x - x, player.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}

function speedOf(player) {
  const tired = player.stamina < STAMINA.tiredBelow;
  const base = player.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  return tired ? base * STAMINA.tiredSpeed : base;
}

/** Steer a player toward a point, with acceleration and stamina cost. */
export function movePlayerToward(player, targetX, targetY, sprint, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.hypot(dx, dy);
  player.sprinting = sprint && distance > 8 && player.stamina > 1;
  if (distance > 4) {
    player.facingX = dx / distance;
    player.facingY = dy / distance;
    const speed = speedOf(player);
    const wantX = (dx / distance) * speed;
    const wantY = (dy / distance) * speed;
    player.vx += (wantX - player.vx) * Math.min(1, (PLAYER.accel / speed) * dt);
    player.vy += (wantY - player.vy) * Math.min(1, (PLAYER.accel / speed) * dt);
  } else {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const clamped = clampToPitch(player.x, player.y, PLAYER.radius + 2);
  player.x = clamped.x;
  player.y = clamped.y;
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
  else if (distance <= 4) player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regenIdle * dt);
  else player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regenWalk * dt);
}

/** Stand a player still (used on kick-off and during celebrations). */
export function idlePlayer(player, dt) {
  player.vx *= Math.max(0, 1 - 8 * dt);
  player.vy *= Math.max(0, 1 - 8 * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regenIdle * dt);
}

/** The spot a player drifts back to when their team has the ball or it is loose. */
export function supportSpot(player, ball) {
  const shift = AI.supportShift;
  const targetX = player.homeX + (ball.x - player.homeX) * shift;
  const targetY = player.homeY + (ball.y - player.homeY) * shift;
  // Attacking runs: when their team has the ball, forwards push upfield and
  // midfielders step on, so a pass has somewhere forward to go; when they
  // defend, defenders drop and the shape stays compact.
  const attacking = ball.owner && ball.owner.team === player.team;
  let forward = 0;
  if (attacking) forward = player.role === 'forward' ? 170 : player.role === 'midfield' ? 70 : 10;
  else forward = player.role === 'forward' ? 60 : player.role === 'defender' ? -40 : 0;
  return { x: targetX + forward * player.team.direction, y: targetY };
}

/** A goalkeeper's place: on the line, tracking the ball, rushing a close shot. */
export function keeperSpot(player, ball) {
  const ownGoalX = player.team.direction > 0 ? PITCH.left : PITCH.right;
  const lineX = ownGoalX + (player.team.direction > 0 ? KEEPER.lineOffset : -KEEPER.lineOffset);
  const trackY = PITCH_CENTRE_Y + (ball.y - PITCH_CENTRE_Y) * AI.keeperTrack;
  const distance = Math.hypot(ball.x - ownGoalX, ball.y - PITCH_CENTRE_Y);
  if (ball.owner && ball.owner.team !== player.team && distance < KEEPER.rushDistance) {
    return { x: lineX + (ball.x - lineX) * 0.3, y: trackY };
  }
  return { x: lineX, y: trackY };
}

/**
 * Choose the best teammate to pass to in an aim direction: ahead of the
 * passer, roughly where the aim points, and not crowded by opponents.
 */
export function choosePassTarget(players, passer, aimX, aimY) {
  const mates = teamPlayers(players, passer.team).filter((mate) => mate !== passer);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 30) continue;
    const alignment = (dx * aimX + dy * aimY) / (distance || 1);
    const forward = dx * passer.team.direction;
    let crowded = 0;
    for (const foe of players) {
      if (foe.team === passer.team) continue;
      if (Math.hypot(foe.x - mate.x, foe.y - mate.y) < 60) crowded += 1;
    }
    const score = alignment * 2 + forward / 250 - crowded * 0.8 - distance / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best ?? mates[0] ?? null;
}

/** Can this player shoot from here: close enough and roughly facing the goal. */
export function canShoot(player, ball) {
  const mouth = goalMouth(player.team.direction);
  const distance = Math.hypot(mouth.x - ball.x, mouth.y - ball.y);
  if (distance > AI.shootDistance) return false;
  const angle = Math.abs(Math.atan2(mouth.y - ball.y, mouth.x - ball.x) - Math.atan2(player.facingY, player.facingX));
  return angle < AI.shootAngle || distance < 150;
}

/**
 * The AI brain for one player for one step. `controlled` is the human's
 * player and is never steered here. Returns 'pass' or 'shoot' when the
 * ball-carrier decides to use the ball.
 */
export function stepPlayerAI(player, players, ball, random, dt) {
  player.aiCooldown -= dt;
  const hasBall = ball.owner === player;
  const teamHasBall = ball.owner && ball.owner.team === player.team;

  if (player.role === 'keeper') {
    if (hasBall) {
      // A keeper with the ball boots it upfield to a teammate.
      const target = choosePassTarget(players, player, player.team.direction, 0);
      if (target) passBall(ball, player, target);
      return null;
    }
    const spot = keeperSpot(player, ball);
    movePlayerToward(player, spot.x, spot.y, false, dt);
    return null;
  }

  if (hasBall) {
    // Carry toward the goal, shoot when in range, pass when pressed.
    const mouth = goalMouth(player.team.direction);
    const nearestFoe = nearestPlayer(players, player.x, player.y, player.team === HOME_TEAM ? AWAY_TEAM : HOME_TEAM);
    const foeDistance = nearestFoe ? Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y) : Infinity;
    if (player.aiCooldown <= 0) {
      if (canShoot(player, ball)) {
        shootBall(ball, player, random);
        player.aiCooldown = 3.0;
        return 'shoot';
      }
      if (foeDistance < AI.passUnderPressure) {
        const target = choosePassTarget(players, player, player.facingX, player.facingY);
        if (target) {
          passBall(ball, player, target);
          player.aiCooldown = 0.8;
          return 'pass';
        }
      }
    }
    const advanceX = player.x + player.team.direction * 120;
    const advanceY = PITCH_CENTRE_Y + (player.y - PITCH_CENTRE_Y) * 0.55;
    const nearGoal = Math.hypot(mouth.x - player.x, mouth.y - player.y);
    const targetX = nearGoal < 320 ? mouth.x : advanceX;
    const targetY = nearGoal < 320 ? mouth.y : advanceY;
    // Sprint while carrying: breaking away costs stamina, so the run upfield
    // is a decision, not a default — a gassed carrier gets caught.
    movePlayerToward(player, targetX, targetY, player.stamina > 25, dt);
    return null;
  }

  // Meet a pass: the intended receiver runs to where the ball is going.
  if (ball.receiver === player) {
    // Run at the meeting point, not at a point ahead of a faster ball: the
    // ball comes to the receiver, so the meeting time is the distance over
    // the two closing speeds, and the target is where the ball is then.
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const distance = Math.hypot(dx, dy);
    const ballSpeed = Math.hypot(ball.vx, ball.vy) || 1;
    const meetTime = distance / (295 + ballSpeed);
    const interceptX = ball.x + ball.vx * meetTime;
    const interceptY = ball.y + ball.vy * meetTime;
    movePlayerToward(player, interceptX, interceptY, distance > 60, dt);
    return null;
  }

  if (teamHasBall) {
    const spot = supportSpot(player, ball);
    movePlayerToward(player, spot.x, spot.y, false, dt);
    return null;
  }

  // Defending: the nearest outfield presses the carrier, the rest hold shape.
  // The presser sprints to close down, then jockeys at walking pace inside
  // 120 px: a defender glued to the carrier at full speed would never let
  // a move develop, and a carrier who turns away can break the press.
  const presser = nearestOutfield(players, ball.x, ball.y, player.team);
  if (presser === player) {
    const carrier = ball.owner;
    const targetX = carrier ? carrier.x : ball.x;
    const targetY = carrier ? carrier.y : ball.y;
    const distance = Math.hypot(targetX - player.x, targetY - player.y);
    movePlayerToward(player, targetX, targetY, distance > 120, dt);
  } else {
    const spot = supportSpot(player, ball);
    movePlayerToward(player, spot.x, spot.y, false, dt);
  }
  return null;
}

/**
 * Pressing steals: a defender glued to the carrier for a beat wins the ball
 * loose. Returns the tackler when a steal happens.
 */
export function tryTackle(players, ball, dt) {
  if (!ball.owner) return null;
  const carrier = ball.owner;
  for (const foe of players) {
    if (foe.team === carrier.team) continue;
    const distance = Math.hypot(foe.x - carrier.x, foe.y - carrier.y);
    if (distance < PLAYER.tackleRadius) {
      foe.pressTime += dt;
      if (foe.pressTime > PLAYER.tackleHoldSeconds) {
        foe.pressTime = 0;
        ball.owner = null;
        ball.receiver = null;
        ball.vx = (foe.x - carrier.x) * 6;
        ball.vy = (foe.y - carrier.y) * 6;
        ball.lastTouch = foe;
        return foe;
      }
    } else {
      foe.pressTime = Math.max(0, foe.pressTime - dt * 2);
    }
  }
  return null;
}

/** Anyone close enough to a loose ball takes it. Returns the new owner. */
export function tryPickup(players, ball) {
  if (ball.owner || ball.z > 26) return null;
  const near = nearestPlayer(players, ball.x, ball.y, null);
  if (!near) return null;
  const distance = Math.hypot(near.x - ball.x, near.y - ball.y);
  if (distance > PLAYER.controlRadius) return null;
  if (ball.speed > 200) {
    // A fast ball can only be taken by its intended receiver: a shooter
    // cannot catch their own shot again, and a defender cannot cut a pass
    // out of the air. Once the ball slows, anyone close takes it.
    if (ball.receiver !== near) return null;
  }
  ball.owner = near;
  ball.receiver = null;
  ball.lastTouch = near;
  ball.saveRolled = false;
  // A first touch: a player who just took the ball cannot pass it on for
  // half a second, so a pass is a move, not a pinball.
  near.aiCooldown = Math.max(near.aiCooldown, 0.45);
  return near;
}

/**
 * A shot on goal: the keeper dives once per shot when a ball struck by an
 * opponent is flying at their goal. A slow ball, a ball moving away, or a
 * ball their own side played is never "saved": the keeper collects those
 * instead, and never deflects their own clearance back into the net.
 */
export function keeperSaveAttempt(keeper, ball, random) {
  if (ball.owner || ball.z > 40 || ball.saveRolled) return false;
  if (!ball.lastTouch || ball.lastTouch.team === keeper.team) return false;
  const ownGoalX = keeper.team.direction > 0 ? PITCH.left : PITCH.right;
  const towardGoal = keeper.team.direction > 0 ? ball.vx < -150 : ball.vx > 150;
  if (!towardGoal) return false;
  const crossing = keeper.team.direction > 0 ? ball.x < ownGoalX + 170 : ball.x > ownGoalX - 170;
  if (!crossing) return false;
  const reach = Math.abs(ball.y - keeper.y) < KEEPER.diveReach && Math.abs(ball.x - keeper.x) < 130;
  if (!reach) return false;
  // One roll per shot: the keeper commits to the dive here, and a ball that
  // beats them is not re-rolled on every step it stays in reach.
  ball.saveRolled = true;
  if (random.next() > KEEPER.saveChance) return false;
  ball.vx = -ball.vx * 0.4;
  ball.vy = (random.next() - 0.5) * 420;
  ball.vz = 90;
  ball.receiver = null;
  return true;
}

export { BALL, STEP };
