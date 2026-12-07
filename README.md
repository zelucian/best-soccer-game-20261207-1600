# Lantern Bay Cup

![make.fun badge](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/zelucian/best-soccer-game-20261207-1600/rank.svg)
![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/zelucian/best-soccer-game-20261207-1600/reward.svg)

A complete original five-a-side soccer game, built for the
[make.fun bounty: Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600).

Lantern Bay host Saltmarsh Rovers under the harbour lights: two minutes of
real time, ninety minutes on the board. Run, pass, press and shoot with a
squad of five — a keeper, two defenders, a midfielder and a striker — while
the crowd in the stands jumps at every near miss and erupts when the ball
crosses the line. Sprinting wins you the yard, but it drains stamina, so
shape the move instead of chasing the ball: a pass travels further than any
pair of legs, and a shot from the edge of the box rises over the keeper.

## Run it

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser. No build step, no
network requests — the game is plain static files under `game/`, with all art
drawn procedurally on canvas and all sounds synthesised live with WebAudio.

- **WASD / arrows** run, **Shift** sprints (watch the stamina bar under your
  player), **Space** passes to the best teammate, **X** shoots at goal,
  **click** passes toward that spot.
- **P** pauses, **M** mutes, **R** starts a new match after full time.
- The board shows the score and the clock: when it reaches 90:00 the whistle
  goes and the full-time screen lists every scorer.

## Files

- `game/index.html` — the page and its frame.
- `game/src/config.js` — every tuning number, colour and label.
- `game/src/rng.js` — the seeded random stream behind replays and screenshots.
- `game/src/pitch.js` — the pitch geometry, lines, boxes and restarts.
- `game/src/teams.js` — the two invented clubs and their squads.
- `game/src/ball.js` — the ball's flight, passes that travel and shots that rise.
- `game/src/players.js` — running, stamina, pressing, tackling and the AI brain.
- `game/src/match.js` — the match: clock, score, kick-offs, goals, full time.
- `game/src/crowd.js` — the fans in the stands and the goal confetti.
- `game/src/audio.js` — every sound, synthesised with WebAudio; no audio files.
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — the painter: stands, pitch, players, ball, scoreboard.
- `game/src/shots.js` — the deterministic staged scenes for the screenshots.
- `game/src/main.js` — the game loop and the title, goal and full-time screens.

*Built with Muse. [?ref=182mp9cr](https://make.fun/bounty/best-soccer-game-20261207-1600?ref=182mp9cr)*
