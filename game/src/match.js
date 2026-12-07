// The match: its clock, its score, its phases — kick-off, play, a goal's
// celebration, the restart, and the final whistle that ends it.
import { MATCH_MINUTES, MATCH_SECONDS } from './config.js';
import { EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_OUT, createBall, carryBall, passBall, placeForKickoff, shootBall, stepBall } from './ball.js';
import { AWAY_TEAM, HOME_TEAM, otherTeam } from './teams.js';
import {
  choosePassTarget,
  createSquads,
  idlePlayer,
  keeperSaveAttempt,
  movePlayerToward,
  nearestOutfield,
  stepPlayerAI,
  teamPlayers,
  tryPickup,
  tryTackle,
} from './players.js';
import { formationSpot, restartSpot } from './pitch.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const KICKOFF_PAUSE = 1.1;
const GOAL_PAUSE = 3.0;

export function createMatch(random) {
  const players = createSquads();
  const ball = createBall();
  return {
    random,
    players,
    ball,
    phase: PHASE_TITLE,
    phaseTime: 0,
    clock: 0,
    scoreHome: 0,
    scoreAway: 0,
    scorers: [],
    lastGoal: null,
    lastEvent: null,
    controlled: null,
    kickoffTeam: HOME_TEAM,
    restartTeam: null,
    restartSpot: null,
    crowdExcitement: 0.25,
    shotsHome: 0,
    shotsAway: 0,
  };
}

/** Line every player up on their formation spot for a kick-off. */
export function lineUp(match, kickoffTeam) {
  for (const player of match.players) {
    const spot = formationSpot(player.index, player.team.direction);
    player.x = spot.x;
    player.y = spot.y;
    player.vx = 0;
    player.vy = 0;
    player.stamina = 100;
    player.pressTime = 0;
    player.facingX = player.team.direction;
    player.facingY = 0;
  }
  placeForKickoff(match.ball);
  match.kickoffTeam = kickoffTeam;
  match.restartTeam = null;
  match.restartSpot = null;
}

function controlledPlayer(match) {
  if (match.ball.owner && match.ball.owner.team === HOME_TEAM && match.ball.owner.role !== 'keeper') {
    return match.ball.owner;
  }
  return nearestOutfield(match.players, match.ball.x, match.ball.y, HOME_TEAM);
}

export function startMatch(match) {
  match.scoreHome = 0;
  match.scoreAway = 0;
  match.scorers = [];
  match.clock = 0;
  match.lastGoal = null;
  match.lastEvent = null;
  match.crowdExcitement = 0.3;
  match.shotsHome = 0;
  match.shotsAway = 0;
  lineUp(match, HOME_TEAM);
  match.phase = PHASE_KICKOFF;
  match.phaseTime = 0;
}

/** The match clock as the board shows it: minutes and seconds of 90. */
export function clockText(match) {
  const total = (match.clock / MATCH_SECONDS) * MATCH_MINUTES;
  const minutes = Math.floor(total);
  const seconds = Math.floor((total - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function scoreText(match) {
  return `${match.scoreHome} - ${match.scoreAway}`;
}

export function leaderText(match) {
  if (match.scoreHome > match.scoreAway) return `${HOME_TEAM.name} lead`;
  if (match.scoreAway > match.scoreHome) return `${AWAY_TEAM.name} lead`;
  return 'All square';
}

/** The kick-off pass: the forward rolls it back to midfield to start play. */
function kickoffPass(match) {
  const kickoffTeam = match.kickoffTeam;
  const forward = teamPlayers(match.players, kickoffTeam).find((player) => player.role === 'forward');
  const midfield = teamPlayers(match.players, kickoffTeam).find((player) => player.role === 'midfield');
  if (!forward || !midfield) return;
  match.ball.owner = forward;
  match.ball.lastTouch = forward;
  const dx = midfield.x - forward.x;
  const dy = midfield.y - forward.y;
  const distance = Math.hypot(dx, dy) || 1;
  match.ball.vx = (dx / distance) * 300;
  match.ball.vy = (dy / distance) * 300;
  match.ball.owner = null;
  match.ball.receiver = midfield;
}

function awardGoal(match, scoringTeam) {
  if (scoringTeam === HOME_TEAM) match.scoreHome += 1;
  else match.scoreAway += 1;
  const scorer = match.ball.lastTouch;
  // A touch by the defending side that ends up in its own net is an own
  // goal: the credit goes to the scoring side, not to the unlucky defender.
  const ownGoal = scorer !== null && scorer.team !== scoringTeam;
  const scorerName = scorer ? (ownGoal ? `Own goal (${scorer.name})` : scorer.name) : 'Unknown';
  match.scorers.push({
    team: scoringTeam.name,
    name: scorerName,
    minute: clockText(match),
  });
  match.lastGoal = { team: scoringTeam, scorer: scorerName, minute: clockText(match) };
  match.lastEvent = 'goal';
  match.crowdExcitement = 1;
  match.phase = PHASE_GOAL;
  match.phaseTime = 0;
  match.kickoffTeam = otherTeam(scoringTeam);
}

function awardRestart(match) {
  match.lastEvent = 'out';
  match.phase = PHASE_KICKOFF;
  match.phaseTime = 0;
  const spot = restartSpot(match.ball.x, match.ball.y);
  match.restartSpot = spot;
  match.restartTeam = match.ball.lastTouch ? otherTeam(match.ball.lastTouch.team) : HOME_TEAM;
  match.ball.x = spot.x;
  match.ball.y = spot.y;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.receiver = null;
  match.ball.owner = null;
}

function endMatch(match) {
  match.phase = PHASE_FULLTIME;
  match.phaseTime = 0;
  match.lastEvent = 'fulltime';
  match.crowdExcitement = match.scoreHome === match.scoreAway ? 0.5 : 0.85;
}

/**
 * One fixed step of the match. `human` carries the human's move direction,
 * sprint flag, action ('pass' | 'shoot' | null) and pass aim for this step,
 * or null while the title plays or the human is not driving.
 * Returns an event word ('pass', 'shoot', 'goal', 'save', 'tackle',
 * 'whistle', 'fulltime') when something worth a sound happens.
 */
export function stepMatch(match, human, dt) {
  match.phaseTime += dt;
  match.crowdExcitement = Math.max(0.12, match.crowdExcitement - 0.22 * dt);

  if (match.phase === PHASE_TITLE || match.phase === PHASE_FULLTIME) {
    for (const player of match.players) idlePlayer(player, dt);
    return null;
  }

  if (match.phase === PHASE_KICKOFF) {
    for (const player of match.players) idlePlayer(player, dt);
    if (match.phaseTime >= KICKOFF_PAUSE) {
      if (match.restartSpot && match.restartTeam) {
        const taker = nearestOutfield(match.players, match.restartSpot.x, match.restartSpot.y, match.restartTeam);
        if (taker) {
          taker.x = match.restartSpot.x;
          taker.y = match.restartSpot.y;
          match.ball.owner = taker;
          match.ball.lastTouch = taker;
        }
        match.restartSpot = null;
        match.restartTeam = null;
      } else {
        kickoffPass(match);
      }
      match.phase = PHASE_PLAY;
      match.phaseTime = 0;
      return 'whistle';
    }
    return null;
  }

  if (match.phase === PHASE_GOAL) {
    for (const player of match.players) idlePlayer(player, dt);
    if (match.phaseTime >= GOAL_PAUSE) {
      lineUp(match, match.kickoffTeam);
      match.phase = PHASE_KICKOFF;
      match.phaseTime = 0;
    }
    return null;
  }

  // PHASE_PLAY
  match.clock += dt;
  if (match.clock >= MATCH_SECONDS) {
    endMatch(match);
    return 'fulltime';
  }

  const controlled = controlledPlayer(match);
  match.controlled = controlled;
  let event = null;

  for (const player of match.players) {
    if (player === controlled) continue;
    const action = stepPlayerAI(player, match.players, match.ball, match.random, dt);
    if (action === 'shoot') {
      if (player.team === HOME_TEAM) match.shotsHome += 1;
      else match.shotsAway += 1;
      if (!event) event = 'shoot';
    } else if (action === 'pass' && !event) event = 'pass';
  }

  if (human && controlled) {
    const moved = human.moveX !== 0 || human.moveY !== 0;
    if (moved) {
      const length = Math.hypot(human.moveX, human.moveY);
      movePlayerToward(controlled, controlled.x + (human.moveX / length) * 60, controlled.y + (human.moveY / length) * 60, human.sprint, dt);
      controlled.facingX = human.moveX / length;
      controlled.facingY = human.moveY / length;
    } else {
      idlePlayer(controlled, dt);
    }
    if (match.ball.owner === controlled) {
      if (human.action === 'pass') {
        const target = choosePassTarget(match.players, controlled, human.aimX ?? controlled.facingX, human.aimY ?? controlled.facingY);
        if (target) {
          passBall(match.ball, controlled, target);
          event = 'pass';
        }
      } else if (human.action === 'shoot') {
        shootBall(match.ball, controlled, match.random);
        if (controlled.team === HOME_TEAM) match.shotsHome += 1;
        else match.shotsAway += 1;
        event = 'shoot';
      }
    }
  }

  const tackler = tryTackle(match.players, match.ball, dt);
  if (tackler && !event) event = 'tackle';

  const ballEvent = stepBall(match.ball, dt);
  if (ballEvent & EVENT_GOAL_HOME) {
    awardGoal(match, HOME_TEAM);
    return 'goal';
  }
  if (ballEvent & EVENT_GOAL_AWAY) {
    awardGoal(match, AWAY_TEAM);
    return 'goal';
  }
  if (ballEvent & EVENT_OUT) {
    awardRestart(match);
    return 'whistle';
  }

  const keeperHome = teamPlayers(match.players, HOME_TEAM)[0];
  const keeperAway = teamPlayers(match.players, AWAY_TEAM)[0];
  if (keeperSaveAttempt(keeperHome, match.ball, match.random) || keeperSaveAttempt(keeperAway, match.ball, match.random)) {
    match.lastEvent = 'save';
    match.crowdExcitement = Math.max(match.crowdExcitement, 0.7);
    return 'save';
  }

  tryPickup(match.players, match.ball);
  if (match.ball.owner) carryBall(match.ball, match.ball.owner);
  return event;
}
