// Match simulation: the clock and halves, kickoffs, goals, throw-ins,
// corners and goal kicks, possession and interceptions, charged shots,
// tackles, and the full-time state with its restart.

import { BALL, GOAL, MATCH, PITCH, TEAMS, clamp, createSeededRandom, distanceBetween } from './config.js';
import { createTeamPlayers, movePlayerByInput, resetPlayersToFormation, tickPlayerTimers } from './players.js';
import { ballSpeed, createBall, giveBallToPlayer, kickChargedShot, kickPassTowardTeammate, releaseBallLoose, updateBallPhysics } from './ball.js';
import { findBestPassReceiver, keeperReachAtBall, nearestPlayerTo, updateKeeperPositioningAndDives, updateTeammateSupportRuns, updateTideAttackerWithBall } from './ai.js';
import { spawnGoalConfetti, updateConfetti } from './pitch.js';

export function createMatch(seed = 20261208) {
  const state = {
    random: createSeededRandom(seed),
    players: [...createTeamPlayers('ember'), ...createTeamPlayers('tide')],
    ball: createBall(),
    score: { ember: 0, tide: 0 },
    elapsed: 0, // real seconds played; one second is one match minute
    half: 1,
    phase: 'kickoff', // kickoff | play | goal | halftime | restart | fulltime
    phaseTimer: MATCH.kickoffPauseSeconds,
    attackDir: { ember: TEAMS.ember.attackDirFirstHalf, tide: TEAMS.tide.attackDirFirstHalf },
    kickoffTeam: 'ember',
    controlledId: null,
    charge: 0,
    charging: false,
    wasShootHeld: false,
    banner: null,
    confetti: [],
    crowdJump: 0,
    crowdPhase: 0,
    events: [],
    pendingSteal: null,
    pendingAiPass: null,
    pendingAiShot: null,
    restartKind: null,
    restartTeam: null,
    restartX: 0,
    restartY: 0,
    lastGoalTeam: null,
    frozen: false,
    timeSeconds: 0,
  };
  setupKickoff(state, 'ember');
  return state;
}

export function playerById(state, id) {
  return state.players.find((p) => p.id === id) ?? null;
}

export function ballCarrier(state) {
  return state.ball.ownerId ? playerById(state, state.ball.ownerId) : null;
}

export function setupKickoff(state, teamId) {
  state.kickoffTeam = teamId;
  resetPlayersToFormation(state);
  const taker = state.players.find((p) => p.team === teamId && p.role === 'FW');
  taker.x = PITCH.centerX - state.attackDir[teamId] * 14;
  taker.y = PITCH.centerY;
  giveBallToPlayer(state, taker);
  state.charge = 0;
  state.charging = false;
  switchControlledToNearestEmber(state);
  state.phase = 'kickoff';
  state.phaseTimer = MATCH.kickoffPauseSeconds;
}

export function restartMatch(state) {
  state.score.ember = 0;
  state.score.tide = 0;
  state.elapsed = 0;
  state.half = 1;
  state.attackDir.ember = TEAMS.ember.attackDirFirstHalf;
  state.attackDir.tide = TEAMS.tide.attackDirFirstHalf;
  state.confetti = [];
  state.banner = null;
  for (const player of state.players) player.stamina = 100;
  setupKickoff(state, 'ember');
  state.events.push('whistle');
}

function switchControlledToNearestEmber(state) {
  const nearest = nearestPlayerTo(state, state.ball.x, state.ball.y, (p) => p.team === 'ember' && p.role !== 'GK');
  if (nearest) state.controlledId = nearest.id;
}

function showBanner(state, title, subtitle, seconds = 1.6) {
  state.banner = { title, subtitle, timer: seconds };
}

export function stepMatch(state, input, dt) {
  dt = clamp(dt, 0, 0.05);
  state.timeSeconds += dt;
  state.crowdPhase += dt;
  state.crowdJump = Math.max(0, state.crowdJump - dt * 0.35);
  updateConfetti(state, dt);
  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }
  for (const player of state.players) tickPlayerTimers(player, dt);

  if (state.phase === 'fulltime') {
    updateCelebrationMovement(state, dt);
    if (input.restartPressed) restartMatch(state);
    return;
  }

  if (state.phase === 'goal') {
    updateCelebrationMovement(state, dt);
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      const conceding = state.lastGoalTeam === 'ember' ? 'tide' : 'ember';
      setupKickoff(state, conceding);
    }
    return;
  }

  if (state.phase === 'halftime') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.half = 2;
      state.attackDir.ember *= -1;
      state.attackDir.tide *= -1;
      setupKickoff(state, 'tide');
      state.events.push('whistle');
    }
    return;
  }

  if (state.phase === 'kickoff' || state.phase === 'restart') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.phase = 'play';
      state.events.push('whistle');
    }
    return;
  }

  // Live play.
  state.elapsed += dt;
  if (state.half === 1 && state.elapsed >= MATCH.halfSeconds) {
    state.phase = 'halftime';
    state.phaseTimer = MATCH.halftimePauseSeconds;
    showBanner(state, 'HALF TIME', `Ember ${state.score.ember} — ${state.score.tide} Tide`, MATCH.halftimePauseSeconds);
    state.events.push('whistle');
    return;
  }
  if (state.elapsed >= MATCH.totalSeconds) {
    state.elapsed = MATCH.totalSeconds;
    state.phase = 'fulltime';
    state.events.push('whistle');
    state.events.push('cheer');
    const winner = state.score.ember > state.score.tide ? 'ember' : state.score.tide > state.score.ember ? 'tide' : null;
    for (const player of state.players) {
      if (winner && player.team === winner) player.celebrate = 999;
    }
    if (winner === 'ember') spawnGoalConfetti(state, PITCH.centerX, PITCH.centerY);
    return;
  }

  handleControlledPlayerInput(state, input, dt);
  updateTeammateSupportRuns(state, dt);
  updateTideAttackerWithBall(state, dt);
  updateKeeperPositioningAndDives(state, dt);
  resolvePendingAiActions(state);
  distributeKeeperBallIfReady(state);
  updateBallPhysics(state, dt);
  resolveBallPossession(state);
  checkGoalAndOutOfBounds(state);
}

function updateCelebrationMovement(state, dt) {
  for (const player of state.players) {
    if (player.celebrate > 0 && player.celebrate < 900) {
      player.runPhase += dt * 10;
    }
  }
}

function handleControlledPlayerInput(state, input, dt) {
  const controlled = playerById(state, state.controlledId);
  if (!controlled) return;
  const carrier = ballCarrier(state);
  const controlledHasBall = carrier && carrier.id === controlled.id;

  if (input.switchPressed) {
    switchControlledToNearestEmber(state);
    // Pressing: the nearest AI teammate hunts the carrier for a spell.
    const presser = nearestPlayerTo(state, state.ball.x, state.ball.y, (p) => p.team === 'ember' && p.role !== 'GK' && p.id !== state.controlledId);
    if (presser) presser.pressTimer = 1.4;
  }

  const active = playerById(state, state.controlledId);
  if (active.stumble <= 0) {
    movePlayerByInput(active, input.moveX, input.moveY, dt, input.sprint);
  }

  if (controlledHasBall && active.id === controlled.id) {
    if (input.passPressed) {
      let aimX = active.faceX;
      let aimY = active.faceY;
      if (input.aimX !== null && input.aimY !== null) {
        const dx = input.aimX - active.x;
        const dy = input.aimY - active.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        aimX = dx / len;
        aimY = dy / len;
      } else if (input.moveX !== 0 || input.moveY !== 0) {
        const len = Math.hypot(input.moveX, input.moveY);
        aimX = input.moveX / len;
        aimY = input.moveY / len;
      }
      const receiver = findBestPassReceiver(state, active, aimX, aimY);
      if (receiver) {
        kickPassTowardTeammate(state, active, receiver);
        state.controlledId = receiver.id;
        state.charge = 0;
        state.charging = false;
      }
    }

    // Charged shot: hold Z to charge, release to strike.
    if (input.shootHeld && ballCarrier(state)?.id === active.id) {
      state.charging = true;
      state.charge = clamp(state.charge + dt / BALL.shotChargeSeconds, 0, 1);
    } else if (state.charging && state.wasShootHeld && !input.shootHeld) {
      if (ballCarrier(state)?.id === active.id) {
        kickChargedShot(state, active, Math.max(0.18, state.charge), input.moveY);
      }
      state.charge = 0;
      state.charging = false;
    }
  } else {
    state.charge = 0;
    state.charging = false;
  }
  state.wasShootHeld = input.shootHeld;

  // Tackle: a lunge at the carrier when defending.
  if (input.tacklePressed && carrier && carrier.team === 'tide' && active.tackleCooldown <= 0) {
    active.tackleCooldown = 0.7;
    const dist = distanceBetween(active.x, active.y, carrier.x, carrier.y);
    if (dist < 34) {
      const facingDot = (carrier.x - active.x) * carrier.faceX + (carrier.y - active.y) * carrier.faceY;
      const winChance = facingDot > 0 ? 0.5 : 0.78;
      if (state.random() < winChance) {
        giveBallToPlayer(state, active);
        carrier.stumble = 0.55;
        state.events.push('tackle');
      } else {
        active.stumble = 0.45;
      }
    } else {
      active.stumble = 0.3;
    }
  }
}

function resolvePendingAiActions(state) {
  if (state.pendingSteal) {
    const tackler = playerById(state, state.pendingSteal.tacklerId);
    const carrier = playerById(state, state.pendingSteal.carrierId);
    if (tackler && carrier && state.ball.ownerId === carrier.id) {
      giveBallToPlayer(state, tackler);
      carrier.stumble = 0.55;
      state.events.push('tackle');
      if (tackler.team === 'ember') state.controlledId = tackler.id;
    }
    state.pendingSteal = null;
  }
  if (state.pendingAiPass) {
    const passer = playerById(state, state.pendingAiPass.passerId);
    const receiver = playerById(state, state.pendingAiPass.receiverId);
    if (passer && receiver && state.ball.ownerId === passer.id) {
      kickPassTowardTeammate(state, passer, receiver);
    }
    state.pendingAiPass = null;
  }
  if (state.pendingAiShot) {
    const shooter = playerById(state, state.pendingAiShot.shooterId);
    if (shooter && state.ball.ownerId === shooter.id) {
      kickChargedShot(state, shooter, state.pendingAiShot.charge, 0);
    }
    state.pendingAiShot = null;
  }
}

function resolveBallPossession(state) {
  const ball = state.ball;
  if (ball.ownerId) return;
  const speed = ballSpeed(ball);

  for (const player of state.players) {
    const dist = distanceBetween(player.x, player.y, ball.x, ball.y);
    if (player.role === 'GK') {
      const reach = keeperReachAtBall(player, ball);
      if (!ball.keeperTouched && dist < reach + BALL.radius && ball.shotByTeam && ball.shotByTeam !== player.team) {
        if (dist >= 30) {
          // Fingertips only: half the time the shot squeezes past into the net.
          ball.keeperTouched = true;
          if (state.random() < 0.45) {
            const awayX = player.x < PITCH.centerX ? 1 : -1;
            releaseBallLoose(state, awayX * 200, (ball.y < PITCH.centerY ? -1 : 1) * 220, 90);
            ball.shotByTeam = null;
            ball.lastTouchTeam = player.team;
            state.events.push('parry');
          } else {
            ball.vy += ball.y < player.y ? -24 : 24;
          }
          return;
        }
        if (speed <= BALL.catchableSpeed || ball.z > 26) {
          giveBallToPlayer(state, player);
          state.events.push('catch');
          keeperDistributesBall(state, player);
        } else {
          // Parry: punch the shot away loose.
          const awayX = player.x < PITCH.centerX ? 1 : -1;
          releaseBallLoose(state, awayX * 240, (ball.y < PITCH.centerY ? -1 : 1) * 190, 120);
          ball.shotByTeam = null;
          ball.lastTouchTeam = player.team;
          state.events.push('parry');
        }
        return;
      }
      if (dist < BALL.pickupRadius && ball.z < 16 && speed < 340) {
        giveBallToPlayer(state, player);
        keeperDistributesBall(state, player);
        return;
      }
      continue;
    }

    if (dist < BALL.pickupRadius && ball.z < 18) {
      if (speed < 430) {
        const wasPass = ball.passTargetId !== null;
        giveBallToPlayer(state, player);
        if (player.team === 'ember') state.controlledId = player.id;
        if (wasPass) state.events.push('passReceived');
        return;
      }
      // A fast ball deflects off an outfield player instead of sticking.
      if (ball.shotByTeam && ball.shotByTeam !== player.team && dist < 14) {
        releaseBallLoose(state, ball.vx * -0.25, ball.vy * 0.4 + (state.random() - 0.5) * 160, 60);
        ball.shotByTeam = null;
        ball.lastTouchTeam = player.team;
        return;
      }
    }
  }
}

function keeperDistributesBall(state, keeper) {
  // After a catch the keeper rolls the ball to a defender shortly after.
  keeper.aiDecisionTimer = 0.7;
  state.pendingKeeperDistribution = keeper.id;
}

export function distributeKeeperBallIfReady(state) {
  if (!state.pendingKeeperDistribution) return;
  const keeper = playerById(state, state.pendingKeeperDistribution);
  if (!keeper || state.ball.ownerId !== keeper.id) {
    state.pendingKeeperDistribution = null;
    return;
  }
  if (keeper.aiDecisionTimer > 0) return;
  const receiver = findBestPassReceiver(state, keeper, state.attackDir[keeper.team], 0) ??
    state.players.find((p) => p.team === keeper.team && p.role === 'DF');
  if (receiver) kickPassTowardTeammate(state, keeper, receiver);
  state.pendingKeeperDistribution = null;
}

function checkGoalAndOutOfBounds(state) {
  const ball = state.ball;
  if (ball.ownerId) return;

  const inMouthY = ball.y > GOAL.topY && ball.y < GOAL.bottomY;
  const underBar = ball.z < GOAL.barHeight;

  if (ball.x >= PITCH.right && inMouthY && underBar) {
    const scoringTeam = state.attackDir.ember > 0 ? 'ember' : 'tide';
    registerGoal(state, scoringTeam, PITCH.right);
    return;
  }
  if (ball.x <= PITCH.left && inMouthY && underBar) {
    const scoringTeam = state.attackDir.ember > 0 ? 'tide' : 'ember';
    registerGoal(state, scoringTeam, PITCH.left);
    return;
  }

  // Over the bar or wide of the posts: goal kick or corner by last touch.
  if (ball.x > PITCH.right + 6 || ball.x < PITCH.left - 6) {
    const atRight = ball.x > PITCH.right;
    const defendingTeam = atRight
      ? (state.attackDir.ember > 0 ? 'tide' : 'ember')
      : (state.attackDir.ember > 0 ? 'ember' : 'tide');
    if (ball.lastTouchTeam === defendingTeam) {
      setupCorner(state, defendingTeam === 'ember' ? 'tide' : 'ember', atRight, ball.y < PITCH.centerY);
    } else {
      setupGoalKick(state, defendingTeam);
    }
    return;
  }

  if (ball.y < PITCH.top - 4 || ball.y > PITCH.bottom + 4) {
    const awarded = ball.lastTouchTeam === 'ember' ? 'tide' : 'ember';
    setupThrowIn(state, awarded, clamp(ball.x, PITCH.left + 10, PITCH.right - 10), ball.y < PITCH.centerY ? PITCH.top + 6 : PITCH.bottom - 6);
  }
}

function registerGoal(state, scoringTeam, goalX) {
  state.score[scoringTeam] += 1;
  state.lastGoalTeam = scoringTeam;
  state.phase = 'goal';
  state.phaseTimer = MATCH.goalCelebrationSeconds;
  state.crowdJump = 1;
  spawnGoalConfetti(state, goalX, PITCH.centerY);
  const scorerName = scoringTeam === 'ember' ? 'EMBER' : 'TIDE';
  showBanner(state, 'GOAL!', `${scorerName} scores — Ember ${state.score.ember} · ${state.score.tide} Tide`, MATCH.goalCelebrationSeconds);
  state.events.push('goal');
  state.events.push('cheer');
  state.events.push('whistle');
  for (const player of state.players) {
    if (player.team === scoringTeam) player.celebrate = MATCH.goalCelebrationSeconds;
  }
  // Let the ball settle in the net.
  state.ball.vx *= 0.2;
  state.ball.vy *= 0.2;
  state.ball.vz = 0;
  state.ball.z = Math.min(state.ball.z, 10);
}

function setupThrowIn(state, teamId, x, y) {
  state.phase = 'restart';
  state.phaseTimer = MATCH.restartPauseSeconds;
  state.restartKind = 'throw-in';
  state.restartTeam = teamId;
  showBanner(state, 'THROW-IN', `${teamId === 'ember' ? 'Ember' : 'Tide'} ball`, MATCH.restartPauseSeconds);
  const taker = nearestPlayerTo(state, x, y, (p) => p.team === teamId && p.role !== 'GK');
  taker.x = x;
  taker.y = y;
  giveBallToPlayer(state, taker);
  if (teamId === 'ember') state.controlledId = taker.id;
  state.events.push('whistle');
}

function setupCorner(state, attackingTeam, atRight, topSide) {
  state.phase = 'restart';
  state.phaseTimer = MATCH.restartPauseSeconds;
  state.restartKind = 'corner';
  state.restartTeam = attackingTeam;
  showBanner(state, 'CORNER', `${attackingTeam === 'ember' ? 'Ember' : 'Tide'} corner kick`, MATCH.restartPauseSeconds);
  const x = atRight ? PITCH.right - 8 : PITCH.left + 8;
  const y = topSide ? PITCH.top + 8 : PITCH.bottom - 8;
  const taker = nearestPlayerTo(state, x, y, (p) => p.team === attackingTeam && p.role !== 'GK');
  taker.x = x;
  taker.y = y;
  taker.faceX = atRight ? -1 : 1;
  taker.faceY = topSide ? 1 : -1;
  giveBallToPlayer(state, taker);
  if (attackingTeam === 'ember') state.controlledId = taker.id;
  state.events.push('whistle');
}

function setupGoalKick(state, defendingTeam) {
  state.phase = 'restart';
  state.phaseTimer = MATCH.restartPauseSeconds;
  state.restartKind = 'goal-kick';
  state.restartTeam = defendingTeam;
  showBanner(state, 'GOAL KICK', `${defendingTeam === 'ember' ? 'Ember' : 'Tide'} keeper ball`, MATCH.restartPauseSeconds);
  const keeper = state.players.find((p) => p.team === defendingTeam && p.role === 'GK');
  const goalX = state.attackDir[defendingTeam] > 0 ? PITCH.left : PITCH.right;
  keeper.x = goalX + (state.attackDir[defendingTeam] > 0 ? 26 : -26);
  keeper.y = PITCH.centerY;
  giveBallToPlayer(state, keeper);
  state.pendingKeeperDistribution = keeper.id;
  keeper.aiDecisionTimer = 0.5;
  state.events.push('whistle');
}
