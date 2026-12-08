// Lantern League configuration: pitch geometry, team kits, match timing and
// tuning constants shared by the simulation, the renderer and the playtest.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The pitch rectangle inside the canvas. The HUD band sits above it and the
// crowd stands frame it, so the whole pitch is always on screen.
export const PITCH = {
  left: 74,
  right: 1206,
  top: 122,
  bottom: 608,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;

// Goal mouths: posts on each goal line, a crossbar height for rising shots.
export const GOAL = {
  mouthHalf: 62, // half the mouth height in pitch pixels
  depth: 30, // net depth drawn behind the line
  barHeight: 48, // ball height (z) that clears the bar
  postRadius: 5,
};
GOAL.topY = PITCH.centerY - GOAL.mouthHalf;
GOAL.bottomY = PITCH.centerY + GOAL.mouthHalf;

// A real match is 90 seconds here: two 45 second halves, one second of play
// per minute on the match clock.
export const MATCH = {
  halfSeconds: 45,
  totalSeconds: 90,
  goalCelebrationSeconds: 2.4,
  kickoffPauseSeconds: 0.9,
  halftimePauseSeconds: 2.2,
  restartPauseSeconds: 1.0,
};

export const PLAYER = {
  radius: 13,
  baseSpeed: 178,
  sprintSpeed: 262,
  keeperSpeed: 205,
  staminaDrainPerSecond: 24,
  staminaRegenPerSecond: 11,
  staminaIdleRegenPerSecond: 18,
  tackleRange: 30,
  tackleCooldownSeconds: 0.7,
  stumbleSeconds: 0.55,
};

export const BALL = {
  radius: 9,
  groundFriction: 0.55, // velocity kept per second while rolling
  airDrag: 0.86,
  gravity: 620, // z acceleration, pixels per second squared
  bounce: 0.45,
  passSpeed: 430,
  shotMinSpeed: 440,
  shotMaxSpeed: 880,
  shotChargeSeconds: 0.85,
  pickupRadius: 19,
  catchableSpeed: 560,
};

// Team identities: Ember (the player, orange) against Tide (blue).
export const TEAMS = {
  ember: {
    id: 'ember',
    name: 'Ember',
    shirt: '#f2762e',
    shirtDark: '#c2541a',
    shorts: '#23202b',
    socks: '#f2762e',
    keeperShirt: '#8b5cf6',
    skin: '#f2c49b',
    attackDirFirstHalf: 1,
  },
  tide: {
    id: 'tide',
    name: 'Tide',
    shirt: '#2e7fe8',
    shirtDark: '#1d5cb4',
    shorts: '#f4f6fb',
    socks: '#2e7fe8',
    keeperShirt: '#f5c518',
    skin: '#d99e73',
    attackDirFirstHalf: -1,
  },
};

// Formation: five a side. x is the distance from the team's own goal as a
// fraction of pitch width, y a fraction of pitch height.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5, number: 1 },
  { role: 'DF', x: 0.24, y: 0.3, number: 4 },
  { role: 'DF', x: 0.24, y: 0.7, number: 5 },
  { role: 'MF', x: 0.44, y: 0.5, number: 8 },
  { role: 'FW', x: 0.6, y: 0.5, number: 9 },
];

// Deterministic random source so screenshot staging and the playtest always
// produce the same match from the same seed.
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function distanceBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}

export function formatMatchClock(elapsedSeconds) {
  const totalMinutes = Math.min(90, Math.floor(elapsedSeconds));
  const seconds = Math.min(59, Math.floor((elapsedSeconds - Math.floor(elapsedSeconds)) * 60));
  const mm = String(totalMinutes).padStart(2, '0');
  const ss = String(totalMinutes >= 90 ? 0 : seconds).padStart(2, '0');
  return `${mm}:${ss}`;
}
