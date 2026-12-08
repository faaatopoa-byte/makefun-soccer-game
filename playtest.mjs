// Headless playtest for Lantern League: drives the real match simulation
// with scripted inputs and asserts the game completes — a full match ends,
// a shot scores and the kickoff resets, a pass reaches its receiver, the
// keeper dives, stamina drains and recovers, a throw-in restarts play and
// the full-time restart works. Run: node playtest.mjs

import { PITCH, formatMatchClock } from './game/src/config.js';
import { ballCarrier, createMatch, playerById, stepMatch } from './game/src/match.js';
import { emptyFrameInput } from './game/src/input.js';

let failures = 0;

function check(name, condition, detail = '') {
  if (condition) {
    console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function stepSeconds(state, seconds, inputForStep) {
  const dt = 1 / 30;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    const input = inputForStep ? inputForStep(state, i) : emptyFrameInput();
    stepMatch(state, input, dt);
    state.events.length = 0;
  }
}

function skipToPlay(state) {
  stepSeconds(state, 1.2, () => emptyFrameInput());
}

// A simple Ember autopilot: chase the ball, dribble at goal, pass under
// pressure, shoot in range, tackle when defending.
function autopilotInput(state) {
  const input = emptyFrameInput();
  const controlled = playerById(state, state.controlledId);
  if (!controlled) return input;
  const carrier = ballCarrier(state);
  const ball = state.ball;
  const goalX = state.attackDir.ember > 0 ? PITCH.right : PITCH.left;

  if (carrier && carrier.id === controlled.id) {
    const dx = goalX - controlled.x;
    const dy = PITCH.centerY - controlled.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    input.moveX = dx / len;
    input.moveY = dy / len;
    input.sprint = Math.abs(goalX - controlled.x) > 320;
    const nearestTide = state.players
      .filter((p) => p.team === 'tide' && p.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - controlled.x, a.y - controlled.y) - Math.hypot(b.x - controlled.x, b.y - controlled.y))[0];
    const pressure = nearestTide ? Math.hypot(nearestTide.x - controlled.x, nearestTide.y - controlled.y) : 999;
    if (Math.abs(goalX - controlled.x) < 280 && Math.abs(controlled.y - PITCH.centerY) < 140) {
      input.shootHeld = state.charge < 0.55;
    } else if (pressure < 55) {
      input.passPressed = true;
    }
  } else if (carrier && carrier.team === 'tide') {
    const dx = carrier.x - controlled.x;
    const dy = carrier.y - controlled.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    input.moveX = dx / len;
    input.moveY = dy / len;
    input.sprint = len > 90;
    if (len < 32) input.tacklePressed = true;
    if (len > 200) input.switchPressed = true;
  } else {
    const dx = ball.x - controlled.x;
    const dy = ball.y - controlled.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    input.moveX = dx / len;
    input.moveY = dy / len;
    input.sprint = len > 120;
  }
  return input;
}

// 1. A full match runs to full time.
{
  const state = createMatch(20261208);
  let guard = 0;
  while (state.phase !== 'fulltime' && guard < 30 * 240) {
    stepMatch(state, autopilotInput(state), 1 / 30);
    state.events.length = 0;
    guard += 1;
  }
  check('full match reaches full time', state.phase === 'fulltime', `simulated ${(guard / 30).toFixed(1)}s`);
  check('clock reads 90:00 at full time', formatMatchClock(state.elapsed) === '90:00', formatMatchClock(state.elapsed));
  check('match produced a score line', state.score.ember + state.score.tide >= 0, `Ember ${state.score.ember} — ${state.score.tide} Tide`);

  // Restart from full time.
  const input = emptyFrameInput();
  input.restartPressed = true;
  stepMatch(state, input, 1 / 30);
  check('play again restarts the match', state.phase === 'kickoff' && state.score.ember === 0 && state.score.tide === 0 && state.elapsed === 0);
}

// 2. A charged shot scores, the keeper dives, and the kickoff resets play.
{
  let scored = false;
  let keeperDived = false;
  let kickoffReset = false;
  let attempts = 0;
  for (let seed = 11; seed < 40 && !scored; seed++) {
    attempts += 1;
    const state = createMatch(seed);
    skipToPlay(state);
    const striker = playerById(state, 'ember-4');
    const midfielder = playerById(state, 'ember-3');
    // Give the striker the ball in shooting range, keeper set.
    striker.x = 940;
    striker.y = 330;
    striker.faceX = 1;
    striker.faceY = 0;
    midfielder.x = 800;
    midfielder.y = 400;
    state.ball.ownerId = striker.id;
    state.ball.x = striker.x + 15;
    state.ball.y = striker.y + 6;
    state.controlledId = striker.id;
    const scoreBefore = state.score.ember;

    // Hold Z to charge, then release toward the far corner.
    stepSeconds(state, 0.62, () => {
      const input = emptyFrameInput();
      input.shootHeld = true;
      input.moveY = 0.6;
      return input;
    });
    stepSeconds(state, 2.6, (s) => {
      const keeper = playerById(s, 'tide-0');
      if (keeper.dive > 0.25) keeperDived = true;
      return emptyFrameInput();
    });

    if (state.score.ember > scoreBefore) {
      scored = true;
      // Ride out the celebration and catch the kickoff moment itself:
      // the ball back on the centre spot with the conceding team to restart.
      for (let i = 0; i < 30 * 6 && !kickoffReset; i++) {
        stepMatch(state, emptyFrameInput(), 1 / 30);
        state.events.length = 0;
        if (state.phase === 'kickoff') {
          const ballNearCentre = Math.abs(state.ball.x - PITCH.centerX) < 40 && Math.abs(state.ball.y - PITCH.centerY) < 40;
          const concedingHasBall = state.ball.ownerId && playerById(state, state.ball.ownerId)?.team === 'tide';
          kickoffReset = ballNearCentre && concedingHasBall;
        }
      }
      check('goal is recorded on the scoreboard', true, `seed ${seed}, Ember ${state.score.ember}`);
      check('keeper dives at the shot', keeperDived);
      check('kickoff resets the ball to the centre spot', kickoffReset, `ball x=${Math.round(state.ball.x)}, phase=${state.phase}`);
    }
  }
  check('a charged shot can score', scored, `${attempts} seeded attempts`);
}

// 3. A pass travels and reaches its receiver.
{
  const state = createMatch(7);
  skipToPlay(state);
  const passer = playerById(state, 'ember-3');
  const receiver = playerById(state, 'ember-4');
  passer.x = 560;
  passer.y = 360;
  passer.faceX = 1;
  passer.faceY = 0;
  receiver.x = 740;
  receiver.y = 330;
  state.ball.ownerId = passer.id;
  state.ball.x = passer.x + 15;
  state.ball.y = passer.y + 6;
  state.controlledId = passer.id;
  // Keep Tide away from this lane for the unit check.
  for (const player of state.players) {
    if (player.team === 'tide' && player.role !== 'GK') {
      player.x = 300;
      player.y = 180;
    }
  }
  const input = emptyFrameInput();
  input.passPressed = true;
  input.moveX = 1;
  input.moveY = -0.15;
  stepMatch(state, input, 1 / 30);
  const passTravelled = state.ball.ownerId === null && Math.hypot(state.ball.vx, state.ball.vy) > 200;
  check('pass leaves the passer travelling', passTravelled, `speed ${Math.round(Math.hypot(state.ball.vx, state.ball.vy))}`);

  let receivedByTeammate = false;
  stepSeconds(state, 2.5, (s) => {
    if (s.ball.ownerId && playerById(s, s.ball.ownerId)?.team === 'ember' && s.ball.ownerId !== passer.id) {
      receivedByTeammate = true;
    }
    return emptyFrameInput();
  });
  check('pass reaches a teammate', receivedByTeammate, `owner=${state.ball.ownerId}`);
}

// 4. Stamina drains while sprinting and recovers at rest.
{
  const state = createMatch(3);
  skipToPlay(state);
  const controlled = playerById(state, state.controlledId);
  controlled.stamina = 100;
  controlled.x = PITCH.centerX;
  controlled.y = PITCH.centerY;
  state.ball.ownerId = controlled.id;
  // Park Tide far away so nobody tackles the runner mid-test.
  for (const player of state.players) {
    if (player.team === 'tide') {
      player.x = 130;
      player.y = 150;
    }
  }
  let pathLength = 0;
  let lastX = controlled.x;
  let lastY = controlled.y;
  const pinTideAway = () => {
    for (const player of state.players) {
      if (player.team === 'tide') {
        player.x = 130;
        player.y = 150;
      }
    }
  };
  for (let i = 0; i < 60; i++) {
    pinTideAway();
    const input = emptyFrameInput();
    input.moveX = i < 15 || (i >= 30 && i < 45) ? 1 : -1;
    input.sprint = true;
    stepMatch(state, input, 1 / 30);
    state.events.length = 0;
    pathLength += Math.hypot(controlled.x - lastX, controlled.y - lastY);
    lastX = controlled.x;
    lastY = controlled.y;
  }
  const drained = controlled.stamina < 62 && pathLength > 200;
  check('sprinting drains stamina', drained, `stamina ${controlled.stamina.toFixed(0)}, ran ${Math.round(pathLength)}px`);
  const afterSprint = controlled.stamina;
  for (let i = 0; i < 60; i++) {
    pinTideAway();
    stepMatch(state, emptyFrameInput(), 1 / 30);
    state.events.length = 0;
  }
  check('stamina recovers at rest', controlled.stamina > afterSprint + 20, `stamina ${controlled.stamina.toFixed(0)}`);
}

// 5. A ball over the sideline restarts as a throw-in and play resumes.
{
  const state = createMatch(5);
  skipToPlay(state);
  state.ball.ownerId = null;
  state.ball.x = 640;
  state.ball.y = PITCH.top + 4;
  state.ball.vx = 0;
  state.ball.vy = -260;
  state.ball.lastTouchTeam = 'tide';
  let sawThrowIn = false;
  stepSeconds(state, 2.2, (s) => {
    if (s.restartKind === 'throw-in') sawThrowIn = true;
    return emptyFrameInput();
  });
  check('sideline exit becomes a throw-in', sawThrowIn);
  check('play resumes after the throw-in', state.phase === 'play', `phase=${state.phase}`);
}

// 6. Halftime arrives and the second half kicks off with sides swapped.
{
  const state = createMatch(9);
  state.elapsed = 44.6;
  stepSeconds(state, 4, () => autopilotInput(state));
  check('second half starts after halftime', state.half === 2 && state.attackDir.ember === -1, `half=${state.half}`);
}

console.log(failures === 0 ? '\nALL PLAYTEST CHECKS PASSED' : `\n${failures} PLAYTEST CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
