// The crowd in the stands and the confetti that falls when a goal goes in.
// The crowd is seeded dots, so the same match always draws the same faces;
// how high they jump follows the match's excitement.
import { CANVAS, CROWD, PITCH } from './config.js';

const SHIRT_COLOURS = ['#f5b301', '#0e9a8b', '#e8e8e8', '#d94f4f', '#4f7fd9', '#f28c28', '#8e44ad', '#2ecc71'];

export function createCrowd(random) {
  const fans = [];
  const stands = [
    { top: 8, bottom: PITCH.top - 14 },
    { top: PITCH.bottom + 14, bottom: CANVAS.height - 8 },
  ];
  for (const stand of stands) {
    const rows = CROWD.rows;
    for (let row = 0; row < rows; row += 1) {
      const y = stand.top + ((stand.bottom - stand.top) * (row + 0.5)) / rows;
      for (let x = 24; x < CANVAS.width - 24; x += 15) {
        if (random.next() < 0.12) continue;
        fans.push({
          x: x + random.range(-4, 4),
          y: y + random.range(-3, 3),
          colour: SHIRT_COLOURS[Math.floor(random.next() * SHIRT_COLOURS.length)],
          phase: random.range(0, Math.PI * 2),
          speed: random.range(2.2, 4.2),
        });
      }
    }
  }
  return { fans, confetti: [], time: 0 };
}

export function stepCrowd(crowd, excitement, dt) {
  crowd.time += dt;
  for (let index = crowd.confetti.length - 1; index >= 0; index -= 1) {
    const piece = crowd.confetti[index];
    piece.y += piece.fall * dt;
    piece.x += piece.drift * dt;
    piece.spin += piece.spinSpeed * dt;
    piece.life -= dt;
    if (piece.life <= 0 || piece.y > CANVAS.height) crowd.confetti.splice(index, 1);
  }
  void excitement;
}

/** Throw confetti over the pitch after a goal. */
export function throwConfetti(crowd, random) {
  for (let index = 0; index < 240; index += 1) {
    crowd.confetti.push({
      x: random.range(PITCH.left, PITCH.right),
      y: random.range(PITCH.top, PITCH.bottom),
      fall: random.range(40, 110),
      drift: random.range(-30, 30),
      spin: random.range(0, Math.PI * 2),
      spinSpeed: random.range(-6, 6),
      size: random.range(6, 12),
      colour: SHIRT_COLOURS[Math.floor(random.next() * SHIRT_COLOURS.length)],
      life: random.range(2.5, 4.2),
    });
  }
}

/** How high a fan jumps right now: excitement plus their own bounce. */
export function fanLift(fan, crowd, excitement) {
  const bounce = Math.abs(Math.sin(crowd.time * fan.speed + fan.phase));
  return bounce * (2 + excitement * 9);
}
