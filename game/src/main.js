// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, goal and full time.
//
// ?seed=N fixes the match's random stream. ?shot=kickoff|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createAudio, playGoalCheer, playKick, playSave, playTackle, playWhistle, setCrowdLevel, startCrowdBed, toggleMute, unlockAudio } from './audio.js';
import { createCrowd, stepCrowd, throwConfetti } from './crowd.js';
import { ACTION_PASS, ACTION_SHOOT, createInput, readMove, readSprint, takeAction, takeConfirm, takeMute, takePause } from './input.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, PHASE_TITLE, createMatch, startMatch, stepMatch } from './match.js';
import { createRandom } from './rng.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer, drawGame } from './render.js';
import { autopilotHuman, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const match = createMatch(random);
const crowd = createCrowd(createRandom(seed + 7));
const renderer = createRenderer(canvas);
const audio = createAudio();

// A read-only handle for automated play-testing: the harness watches the
// match without touching the game's own code paths.
window.__match = match;

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, match, crowd);
  let painted = 0;
  function paint() {
    drawGame(renderer, match, crowd, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // The screen handle for the same harness, updated as the game moves.
  Object.defineProperty(window, '__screen', { get: () => screen });

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    unlockAudio(audio);
    startCrowdBed(audio);
    startMatch(match);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Kick-off. Lantern Bay against Saltmarsh Rovers.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    const result = `Lantern Bay ${match.scoreHome} - ${match.scoreAway} Saltmarsh Rovers`;
    if (!best || match.scoreHome > match.scoreAway) {
      best = result;
      saveBest(best);
    }
    playWhistle(audio, 2);
    announce(`Full time. ${result}.`);
  }

  function handleEvent(event) {
    if (event === 'pass' || event === 'shoot') playKick(audio, event === 'shoot');
    else if (event === 'goal') {
      playGoalCheer(audio);
      throwConfetti(crowd, random);
      const goal = match.lastGoal;
      if (goal) announce(`Goal! ${goal.scorer ?? goal.team.name} makes it ${match.scoreHome} - ${match.scoreAway}.`);
    } else if (event === 'save') playSave(audio);
    else if (event === 'tackle') playTackle(audio);
    else if (event === 'whistle') playWhistle(audio, 1);
    else if (event === 'fulltime') endGame();
  }

  function step() {
    const move = readMove(input);
    const action = takeAction(input);
    let humanAction = null;
    let aimX = null;
    let aimY = null;
    if (action === ACTION_PASS || action === ACTION_SHOOT) {
      humanAction = action;
    } else if (action && typeof action === 'object') {
      humanAction = action.type;
      const controlled = match.controlled;
      if (controlled && action.aimX !== undefined) {
        const dx = action.aimX - controlled.x;
        const dy = action.aimY - controlled.y;
        const length = Math.hypot(dx, dy) || 1;
        aimX = dx / length;
        aimY = dy / length;
      }
    }
    const human = { moveX: move.x, moveY: move.y, sprint: readSprint(input), action: humanAction, aimX, aimY };
    const event = stepMatch(match, human, STEP);
    if (event) handleEvent(event);
    setCrowdLevel(audio, match.crowdExcitement);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    if (takeMute(input)) {
      const muted = toggleMute(audio);
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    // Drain every edge-triggered press once a frame, here, so a Space
    // pressed to pass in play cannot leak into the next screen and restart
    // the match the instant the whistle goes.
    const confirmed = takeConfirm(input);
    const pausePressed = takePause(input);
    if (screen === SCREEN_TITLE && confirmed) startGame();
    else if (screen === SCREEN_OVER && confirmed) startGame();
    else if (screen === SCREEN_PLAY && pausePressed) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED && (pausePressed || confirmed)) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_OVER && input.keys.has('KeyR')) startGame();

    stepCrowd(crowd, match.crowdExcitement, STEP);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PAUSED) {
      accumulator = 0;
    } else {
      // Goal celebration and full time still advance the match's own phases.
      while (accumulator >= STEP) {
        const event = stepMatch(match, null, STEP);
        if (event === 'fulltime') endGame();
        accumulator -= STEP;
      }
      if (match.phase === PHASE_GOAL) screen = SCREEN_GOAL;
      else if (match.phase === PHASE_FULLTIME) screen = SCREEN_OVER;
      else if (match.phase === PHASE_PLAY || match.phase === PHASE_KICKOFF) screen = SCREEN_PLAY;
    }
    drawGame(renderer, match, crowd, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern Bay Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

export { autopilotHuman, PHASE_TITLE };
