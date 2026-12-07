// The painter: the stands and crowd, the marked pitch, the two goals, the
// players and the ball, the scoreboard and clock, and the screens over them.
import { CANVAS, FONT, HUD, PALETTE, PITCH, PLAYER } from './config.js';
import { fanLift } from './crowd.js';
import { clockText, leaderText, PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, PHASE_TITLE, scoreText } from './match.js';
import { PITCH_CENTRE_X, PITCH_CENTRE_Y } from './pitch.js';
import { AWAY_TEAM, HOME_TEAM } from './teams.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = CANVAS.width * dpr;
    canvas.height = CANVAS.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale.x = canvas.clientWidth / CANVAS.width;
    scale.y = canvas.clientHeight / CANVAS.height;
  }
  resize();
  window.addEventListener('resize', resize);
  return { ctx, canvas };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, crowd, excitement) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, CANVAS.width, PITCH.top - 10);
  ctx.fillRect(0, PITCH.bottom + 10, CANVAS.width, CANVAS.height - PITCH.bottom - 10);
  ctx.fillStyle = PALETTE.standEdge;
  ctx.fillRect(0, PITCH.top - 14, CANVAS.width, 4);
  ctx.fillRect(0, PITCH.bottom + 10, CANVAS.width, 4);
  for (const fan of crowd.fans) {
    const lift = fanLift(fan, crowd, excitement);
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - lift, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Confetti falls over the game, so it is painted after the pitch and players. */
function drawConfetti(ctx, crowd) {
  for (const piece of crowd.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

function drawPitch(ctx) {
  const stripeCount = 10;
  for (let index = 0; index < stripeCount; index += 1) {
    ctx.fillStyle = index % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    const x = PITCH.left + (index * (PITCH.right - PITCH.left)) / stripeCount;
    ctx.fillRect(x, PITCH.top, (PITCH.right - PITCH.left) / stripeCount + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTRE_X, PITCH.top);
  ctx.lineTo(PITCH_CENTRE_X, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const edge = side > 0 ? PITCH.right : PITCH.left;
    const sign = side > 0 ? -1 : 1;
    ctx.strokeRect(Math.min(edge, edge + sign * 150), PITCH_CENTRE_Y - 190, 150, 380);
    ctx.strokeRect(Math.min(edge, edge + sign * 62), PITCH_CENTRE_Y - 110, 62, 220);
    ctx.beginPath();
    ctx.arc(edge + sign * 108, PITCH_CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs: only the quarter that lies inside the pitch.
    for (const cornerY of [PITCH.top, PITCH.bottom]) {
      const top = cornerY === PITCH.top;
      const start = side > 0 ? (top ? Math.PI / 2 : Math.PI) : top ? 0 : -Math.PI / 2;
      const end = start + Math.PI / 2;
      ctx.beginPath();
      ctx.arc(edge, cornerY, 18, start, end);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, direction) {
  const edge = direction > 0 ? PITCH.right : PITCH.left;
  const depth = PITCH.goalDepth;
  const x0 = direction > 0 ? edge : edge - depth;
  const top = PITCH_CENTRE_Y - PITCH.goalHalf;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x0, top, depth, PITCH.goalHalf * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let gx = x0; gx <= x0 + depth; gx += 6) {
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, top + PITCH.goalHalf * 2);
    ctx.stroke();
  }
  for (let gy = top; gy <= top + PITCH.goalHalf * 2; gy += 8) {
    ctx.beginPath();
    ctx.moveTo(x0, gy);
    ctx.lineTo(x0 + depth, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(edge, top);
  ctx.lineTo(edge + (direction > 0 ? depth : -depth), top);
  ctx.lineTo(edge + (direction > 0 ? depth : -depth), top + PITCH.goalHalf * 2);
  ctx.lineTo(edge, top + PITCH.goalHalf * 2);
  ctx.stroke();
}

function drawPlayer(ctx, player, controlled, match) {
  const isControlled = player === controlled;
  // Shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + PLAYER.radius * 0.85, PLAYER.radius * 0.9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    // Stamina bar under the controlled player.
    const barWidth = 44;
    const barX = player.x - barWidth / 2;
    const barY = player.y + PLAYER.radius + 10;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, barX - 1, barY - 1, barWidth + 2, 7, 3);
    ctx.fill();
    ctx.fillStyle = player.stamina < 28 ? PALETTE.danger : '#7ee787';
    roundRect(ctx, barX, barY, barWidth * (player.stamina / 100), 5, 2);
    ctx.fill();
  }
  // Body: shirt with trim ring, shorts below, head above.
  ctx.fillStyle = player.team.shorts;
  ctx.beginPath();
  ctx.arc(player.x, player.y + 7, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = player.team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f0c9a0';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Facing tick.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x + player.facingX * 6, player.y + player.facingY * 6);
  ctx.lineTo(player.x + player.facingX * (PLAYER.radius + 2), player.y + player.facingY * (PLAYER.radius + 2));
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = player.team === HOME_TEAM ? '#1d2a52' : '#ffffff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 1);
  void match;
}

function drawBall(ctx, ball) {
  const shadowScale = Math.max(0.45, 1 - ball.z / 260);
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, 8 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const drawY = ball.y - ball.z * 0.55;
  // Motion trail while it flies.
  if (ball.speed > 420) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / ball.speed) * 26, drawY - (ball.vy / ball.speed) * 26);
    ctx.lineTo(ball.x, drawY);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ballPanel;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ballPanel;
  ctx.beginPath();
  ctx.arc(ball.x - 1.5, drawY - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 2.5, drawY + 2.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  const barX = 330;
  const barW = CANVAS.width - 660;
  ctx.fillStyle = PALETTE.hud;
  roundRect(ctx, barX, 8, barW, 50, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, barX, 8, barW, 50, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(HOME_TEAM.short, barX + 150, 26);
  ctx.textAlign = 'left';
  ctx.fillText(AWAY_TEAM.short, barX + barW - 170, 26);
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(scoreText(match), barX + barW / 2, 26);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(`${HOME_TEAM.name}  ${scoreText(match)}  ${AWAY_TEAM.name}`, barX + barW / 2, 47);
  // The clock, right-aligned at the bar's far end, clear of the away name.
  ctx.fillStyle = match.clock >= 114 ? PALETTE.danger : PALETTE.text;
  ctx.font = `bold 18px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(clockText(match), barX + barW - 16, 26);
}

function drawHints(ctx, screen) {
  ctx.fillStyle = 'rgba(10,14,28,0.72)';
  ctx.fillRect(0, CANVAS.height - 26, CANVAS.width, 26);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text =
    screen === SCREEN_TITLE
      ? 'WASD / arrows to run · Shift to sprint · Space to pass · X to shoot · Click to pass there · P pause · M mute'
      : 'WASD / arrows run · Shift sprint · Space pass · X shoot · Click pass · P pause · M mute';
  ctx.fillText(text, CANVAS.width / 2, CANVAS.height - 13);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(9,13,26,0.82)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawTitle(ctx, match, best) {
  ctx.fillStyle = 'rgba(8,11,24,0.45)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  panel(ctx, 290, 180, 700, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText('LANTERN BAY CUP', CANVAS.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText(`${HOME_TEAM.name}  vs  ${AWAY_TEAM.name}`, CANVAS.width / 2, 292);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Five-a-side under the harbour lights. Two minutes, ninety minutes on the clock.', CANVAS.width / 2, 326);
  ctx.fillText('Shape the move: pass, press, sprint — but mind your stamina.', CANVAS.width / 2, 352);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Press Enter or click to kick off', CANVAS.width / 2, 408);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  if (best) ctx.fillText(`Best result so far: ${best}`, CANVAS.width / 2, 444);
  else ctx.fillText('First match: no result yet — make it count.', CANVAS.width / 2, 444);
  ctx.fillText('First to the final whistle wins the night.', CANVAS.width / 2, 472);
  void match;
}

function drawGoalBanner(ctx, match) {
  const goal = match.lastGoal;
  if (!goal) return;
  ctx.fillStyle = 'rgba(8,11,24,0.35)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  panel(ctx, 340, 250, 600, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('GOAL!', CANVAS.width / 2, 318);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 22px ${FONT}`;
  const scorer = goal.scorer ? `${goal.scorer} scores for ${goal.team.name}` : `${goal.team.name} score`;
  ctx.fillText(scorer, CANVAS.width / 2, 362);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `17px ${FONT}`;
  ctx.fillText(`${scoreText(match)}  ·  ${goal.minute}  ·  the crowd is on its feet`, CANVAS.width / 2, 392);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,11,24,0.55)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  panel(ctx, 440, 300, 400, 130);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText('PAUSED', CANVAS.width / 2, 352);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Press P to carry on', CANVAS.width / 2, 392);
}

function drawFullTime(ctx, match, best) {
  ctx.fillStyle = 'rgba(8,11,24,0.5)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  panel(ctx, 300, 150, 680, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText('FULL TIME', CANVAS.width / 2, 222);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(`${HOME_TEAM.name} ${match.scoreHome} — ${match.scoreAway} ${AWAY_TEAM.name}`, CANVAS.width / 2, 282);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `19px ${FONT}`;
  ctx.fillText(leaderText(match) + (match.scoreHome === match.scoreAway ? ' — honours even under the lights.' : '.'), CANVAS.width / 2, 322);
  ctx.textAlign = 'left';
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  let lineY = 360;
  ctx.fillText('Goals:', 360, lineY);
  lineY += 26;
  if (match.scorers.length === 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('No goals — a night for the goalkeepers.', 360, lineY);
  }
  for (const scorer of match.scorers.slice(0, 4)) {
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${scorer.minute}  ${scorer.name} (${scorer.team})`, 360, lineY);
    lineY += 24;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText(best ? `Best result so far: ${best}` : 'No best result yet.', CANVAS.width / 2, 500);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('Press R to play again', CANVAS.width / 2, 532);
}

/** Paint one frame: the world, the board, then the screen over it. */
export function drawGame(renderer, match, crowd, screen, best) {
  const ctx = renderer.ctx;
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = PALETTE.page;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  drawStands(ctx, crowd, match.crowdExcitement);
  drawPitch(ctx);
  drawGoal(ctx, 1);
  drawGoal(ctx, -1);
  const controlled = screen === SCREEN_PLAY ? match.controlled : null;
  const ordered = [...match.players].sort((a, b) => a.y - b.y);
  for (const player of ordered) drawPlayer(ctx, player, controlled, match);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, crowd);
  drawScoreboard(ctx, match);
  drawHints(ctx, screen);
  if (screen === SCREEN_TITLE) drawTitle(ctx, match, best);
  else if (screen === SCREEN_GOAL || match.phase === PHASE_GOAL) drawGoalBanner(ctx, match);
  else if (screen === SCREEN_PAUSED) drawPaused(ctx);
  else if (screen === SCREEN_OVER || match.phase === PHASE_FULLTIME) drawFullTime(ctx, match, best);
  void PHASE_KICKOFF;
  void PHASE_PLAY;
}
