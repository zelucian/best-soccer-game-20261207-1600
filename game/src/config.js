// Every tuning number, colour and label for Lantern Bay Cup in one place.
// The canvas is a fixed 1280x800 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const CANVAS = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A real match lasts this many seconds; the board shows it as 90 match minutes. */
export const MATCH_SECONDS = 120;
export const MATCH_MINUTES = 90;

/** The pitch rectangle, inside the stands, and the goal mouths on each end. */
export const PITCH = {
  left: 60,
  top: 92,
  right: 1220,
  bottom: 748,
  goalHalf: 72,
  goalDepth: 26,
};

export const HUD = { height: 64 };

export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 295,
  accel: 1500,
  controlRadius: 26,
  tackleRadius: 20,
  tackleHoldSeconds: 0.5,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 24,
  regenWalk: 11,
  regenIdle: 20,
  tiredBelow: 28,
  tiredSpeed: 0.78,
};

export const BALL = {
  radius: 7,
  friction: 0.55,
  stopSpeed: 14,
  passSpeed: 560,
  passLead: 0.15,
  shotSpeed: 780,
  shotRise: 210,
  maxSpeed: 980,
};

export const KEEPER = {
  lineOffset: 26,
  diveReach: 66,
  saveChance: 0.68,
  rushDistance: 90,
};

export const AI = {
  pressDistance: 300,
  shootDistance: 250,
  shootAngle: 0.62,
  passUnderPressure: 90,
  supportShift: 0.34,
  keeperTrack: 0.48,
};

export const CROWD = { rows: 5, excitementDecay: 0.25 };

export const PALETTE = {
  page: '#0b1020',
  stand: '#141a2e',
  standEdge: '#232c49',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.92)',
  homeShirt: '#f5b301',
  homeShorts: '#1d2a52',
  homeTrim: '#1d2a52',
  awayShirt: '#0e9a8b',
  awayShorts: '#f2f4f6',
  awayTrim: '#f2f4f6',
  ball: '#f7f7f2',
  ballPanel: '#22242a',
  hud: '#10142a',
  hudEdge: '#2a3358',
  text: '#f4f6fb',
  muted: '#aab3c8',
  gold: '#ffd34d',
  banner: '#ffcf3d',
  danger: '#ff5d5d',
  shadow: 'rgba(0,0,0,0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-bay-cup.best';
