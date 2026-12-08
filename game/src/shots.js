// Screenshot staging: ?shot=cover|goal|midfield|fulltime freezes a
// deterministic moment of the real game so the four entry screenshots show
// the complete soccer game — both goals, both teams, the ball, the
// scoreboard and the clock — at its most readable.

import { PITCH } from './config.js';
import { playerById, setupKickoff } from './match.js';
import { spawnGoalConfetti } from './pitch.js';

export function requestedShotName() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return ['cover', 'goal', 'midfield', 'fulltime'].includes(shot) ? shot : null;
}

export function stageShotMoment(state, shotName) {
  state.frozen = true;
  state.events.length = 0;
  if (shotName === 'cover') stageCoverShotMoment(state);
  else if (shotName === 'goal') stageGoalCelebrationMoment(state);
  else if (shotName === 'midfield') stageMidfieldBuildUpMoment(state);
  else if (shotName === 'fulltime') stageFullTimeMoment(state);
  state.events.length = 0;
}

function placePlayer(state, id, x, y, faceX, faceY, stamina = 88) {
  const player = playerById(state, id);
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.faceX = faceX;
  player.faceY = faceY;
  player.stamina = stamina;
  player.runPhase = x * 0.05;
  return player;
}

function stageCoverShotMoment(state) {
  // 67:24, Ember leads 2-1. The Ember striker has just struck: the ball is
  // in the air toward the right goal and the Tide keeper is mid-dive.
  state.half = 2;
  state.attackDir.ember = 1;
  state.attackDir.tide = -1;
  state.elapsed = 67.4;
  state.score.ember = 2;
  state.score.tide = 1;
  state.phase = 'play';
  state.banner = null;
  state.crowdJump = 0.35;
  state.crowdPhase = 1.2;

  placePlayer(state, 'ember-0', 100, 365, 1, 0, 95); // Ember keeper
  placePlayer(state, 'ember-1', 415, 295, 1, 0.2, 82);
  placePlayer(state, 'ember-2', 445, 455, 1, -0.2, 76);
  placePlayer(state, 'ember-3', 775, 395, 1, -0.3, 71);
  const striker = placePlayer(state, 'ember-4', 898, 338, 1, -0.12, 64);
  striker.kickPose = 0.9;

  placePlayer(state, 'tide-1', 985, 438, -1, -0.3, 79);
  placePlayer(state, 'tide-2', 855, 478, -1, -0.4, 84);
  placePlayer(state, 'tide-3', 720, 288, -1, 0.3, 68);
  placePlayer(state, 'tide-4', 545, 392, -1, 0.1, 73);
  const keeper = placePlayer(state, 'tide-0', 1186, 372, -1, 0, 92);
  keeper.dive = 1;
  keeper.diveTimer = 0.4;
  keeper.diveTargetY = 322;

  state.controlledId = striker.id;
  state.ball.ownerId = null;
  state.ball.x = 1024;
  state.ball.y = 326;
  state.ball.z = 30;
  state.ball.vx = 640;
  state.ball.vy = -26;
  state.ball.vz = 120;
  state.ball.shotByTeam = 'ember';
  state.ball.passTargetId = null;
  state.ball.trail = [
    { x: 930, y: 336, z: 8 },
    { x: 952, y: 334, z: 14 },
    { x: 974, y: 331, z: 20 },
    { x: 996, y: 329, z: 25 },
    { x: 1012, y: 327, z: 28 },
  ];
}

function stageGoalCelebrationMoment(state) {
  // The ball is in the net, the GOAL banner is up, confetti falls and the
  // crowd is on its feet. The scoreboard already reads 3-1.
  stageCoverShotMoment(state);
  state.elapsed = 67.45;
  state.score.ember = 3;
  state.phase = 'goal';
  state.crowdJump = 1;
  state.crowdPhase = 2.4;
  state.banner = { title: 'GOAL!', subtitle: 'EMBER scores — Ember 3 · 1 Tide', timer: 2.4 };

  const striker = playerById(state, 'ember-4');
  striker.x = 972;
  striker.y = 330;
  striker.celebrate = 2;
  striker.kickPose = 0;
  const midfielder = playerById(state, 'ember-3');
  midfielder.celebrate = 2;

  // Keep every player clear of the GOAL banner (x 390-890, y 250-368) so
  // nobody is cut by it or ghosts through it.
  placePlayer(state, 'ember-1', 352, 268, 1, 0.2, 82);
  placePlayer(state, 'ember-2', 445, 455, 1, -0.2, 76);
  placePlayer(state, 'ember-3', 806, 424, 1, -0.3, 71).celebrate = 2;
  placePlayer(state, 'tide-3', 706, 212, -1, 0.3, 68);
  placePlayer(state, 'tide-4', 542, 428, -1, 0.1, 73);

  const keeper = playerById(state, 'tide-0');
  keeper.x = 1178;
  keeper.y = 352;
  keeper.dive = 1;
  keeper.diveTargetY = 330;

  state.ball.x = 1224;
  state.ball.y = 340;
  state.ball.z = 8;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.trail = [];
  spawnGoalConfetti(state, PITCH.right - 60, PITCH.centerY);
  for (const piece of state.confetti) piece.y += 60;
}

function stageMidfieldBuildUpMoment(state) {
  // 23:10, still 0-0: a travelling pass crosses midfield with a Tide
  // presser closing in and the receiver running onto it.
  state.half = 1;
  state.attackDir.ember = 1;
  state.attackDir.tide = -1;
  state.elapsed = 23.17;
  state.score.ember = 0;
  state.score.tide = 0;
  state.phase = 'play';
  state.banner = null;
  state.crowdJump = 0.12;
  state.crowdPhase = 0.6;

  placePlayer(state, 'ember-0', 100, 365, 1, 0, 97);
  placePlayer(state, 'ember-1', 350, 285, 1, 0.2, 90);
  placePlayer(state, 'ember-2', 370, 460, 1, -0.2, 88);
  const passer = placePlayer(state, 'ember-3', 552, 362, 1, -0.2, 84);
  passer.kickPose = 0.85;
  const receiver = placePlayer(state, 'ember-4', 772, 322, 1, 0.1, 79);
  receiver.vx = 150;
  receiver.vy = 12;

  placePlayer(state, 'tide-0', 1180, 365, -1, 0, 96);
  placePlayer(state, 'tide-1', 930, 300, -1, 0.2, 87);
  placePlayer(state, 'tide-2', 940, 445, -1, -0.2, 85);
  const presser = placePlayer(state, 'tide-3', 608, 318, -1, 0.5, 74);
  presser.pressTimer = 1;
  placePlayer(state, 'tide-4', 520, 430, -1, -0.2, 81);

  state.controlledId = receiver.id;
  state.ball.ownerId = null;
  state.ball.x = 648;
  state.ball.y = 348;
  state.ball.z = 0;
  state.ball.vx = 430;
  state.ball.vy = -18;
  state.ball.passTargetId = receiver.id;
  state.ball.shotByTeam = null;
  state.ball.trail = [
    { x: 580, y: 358, z: 0 },
    { x: 602, y: 355, z: 0 },
    { x: 624, y: 352, z: 0 },
  ];
}

function stageFullTimeMoment(state) {
  // Full time at 90:00: Ember wins 3-1, the panel shows the final score
  // and the Play Again button while Ember celebrates behind it.
  state.half = 2;
  state.attackDir.ember = 1;
  state.attackDir.tide = -1;
  state.elapsed = 90;
  state.score.ember = 3;
  state.score.tide = 1;
  state.phase = 'fulltime';
  state.banner = null;
  state.crowdJump = 0.8;
  state.crowdPhase = 3.1;

  // The full-time panel sits at x 370-910, y 164-548: both teams gather
  // outside it, Ember celebrating in two groups either side, so the
  // celebration is visible around the panel instead of behind it.
  placePlayer(state, 'ember-0', 150, 330, 1, 0, 70);
  placePlayer(state, 'ember-1', 240, 420, 1, 0, 66);
  placePlayer(state, 'ember-2', 310, 300, 1, 0, 62);
  placePlayer(state, 'ember-3', 1020, 300, -1, 0, 58);
  placePlayer(state, 'ember-4', 1080, 410, -1, 0, 55);
  for (const player of state.players) {
    if (player.team === 'ember') player.celebrate = 999;
  }

  placePlayer(state, 'tide-0', 1170, 365, -1, 0, 64);
  placePlayer(state, 'tide-1', 950, 470, -1, 0, 60);
  placePlayer(state, 'tide-2', 320, 480, -1, 0, 57);
  placePlayer(state, 'tide-3', 180, 500, -1, 0, 52);
  placePlayer(state, 'tide-4', 640, 585, -1, 0, 50);

  state.controlledId = 'ember-4';
  state.ball.ownerId = null;
  state.ball.x = 1045;
  state.ball.y = 360;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.trail = [];
  spawnGoalConfetti(state, PITCH.right - 120, PITCH.centerY);
  spawnGoalConfetti(state, 230, PITCH.centerY);
}
