// Team AI: teammates making support runs into space, opponents pressing the
// carrier and closing passing lanes, the Tide attack when it holds the ball,
// and keepers who track the ball and dive at shots.

import { GOAL, PITCH, clamp, distanceBetween } from './config.js';
import { homePositionFor, movePlayerToward } from './players.js';
import { ballSpeed } from './ball.js';

export function teammatesOf(state, player) {
  return state.players.filter((p) => p.team === player.team && p.id !== player.id);
}

export function opponentsOf(state, player) {
  return state.players.filter((p) => p.team !== player.team);
}

export function nearestPlayerTo(state, x, y, filter) {
  let best = null;
  let bestDist = Infinity;
  for (const player of state.players) {
    if (filter && !filter(player)) continue;
    const dist = distanceBetween(player.x, player.y, x, y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

export function findBestPassReceiver(state, passer, aimX, aimY) {
  // Score each teammate by alignment with the aim direction, forward
  // progress and openness, so passes shape a move instead of going sideways.
  const attackDir = state.attackDir[passer.team];
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammatesOf(state, passer)) {
    if (mate.role === 'GK') continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const alignment = (dx / dist) * aimX + (dy / dist) * aimY;
    const forward = ((mate.x - passer.x) * attackDir) / PITCH.width;
    const nearestOpponent = nearestPlayerTo(state, mate.x, mate.y, (p) => p.team !== passer.team);
    const openness = nearestOpponent ? clamp(distanceBetween(mate.x, mate.y, nearestOpponent.x, nearestOpponent.y) / 160, 0, 1) : 1;
    const score = alignment * 2.2 + forward * 1.4 + openness * 0.9 - dist / 1400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function updateTeammateSupportRuns(state, dt) {
  const ball = state.ball;
  const carrier = state.players.find((p) => p.id === ball.ownerId);
  for (const player of state.players) {
    if (player.id === state.controlledId) continue;
    if (player.id === ball.ownerId) continue;
    if (player.role === 'GK') continue;
    if (player.stumble > 0) continue;

    const attackDir = state.attackDir[player.team];
    const home = homePositionFor(player, attackDir, ball.x);
    let targetX = home.x;
    let targetY = home.y;
    let sprint = false;

    const myTeamHasBall = carrier && carrier.team === player.team;
    const passComingToMe = ball.passTargetId === player.id;

    if (passComingToMe) {
      // Run onto the travelling pass.
      targetX = ball.x + ball.vx * 0.12;
      targetY = ball.y + ball.vy * 0.12;
      sprint = true;
    } else if (!ball.ownerId && ballSpeed(ball) < 320) {
      // Loose ball: only the nearest player of each team chases it.
      const chaser = nearestPlayerTo(state, ball.x, ball.y, (p) => p.team === player.team && p.role !== 'GK');
      if (chaser && chaser.id === player.id && player.id !== state.controlledId) {
        targetX = ball.x;
        targetY = ball.y;
        sprint = true;
      }
    } else if (myTeamHasBall) {
      // Open space: forwards run beyond the carrier into the channel,
      // the midfielder offers a short angle, defenders hold shape.
      if (player.role === 'FW') {
        targetX = clamp(carrier.x + attackDir * 150, PITCH.left + 30, PITCH.right - 30);
        targetY = clamp(carrier.y + (player.y < carrier.y ? -70 : 70), PITCH.top + 30, PITCH.bottom - 30);
        sprint = true;
      } else if (player.role === 'MF') {
        targetX = clamp(carrier.x + attackDir * 60, PITCH.left + 30, PITCH.right - 30);
        targetY = clamp(carrier.y + (player.y < carrier.y ? -95 : 95), PITCH.top + 30, PITCH.bottom - 30);
      }
    } else if (carrier) {
      // Defending: the nearest presses the carrier, the next closes the
      // lane to the carrier's best receiver, the rest keep shape.
      const presser = nearestPlayerTo(state, carrier.x, carrier.y, (p) => p.team === player.team && p.role !== 'GK');
      if (presser && presser.id === player.id) {
        targetX = carrier.x;
        targetY = carrier.y;
        sprint = player.pressTimer > 0 || player.team === 'tide';
        maybeAttemptAiTackle(state, player, carrier);
      } else {
        const laneTarget = findBestPassReceiver(state, carrier, carrier.faceX, carrier.faceY);
        const laneCloser = nearestPlayerTo(state, carrier.x, carrier.y, (p) => p.team === player.team && p.role !== 'GK' && p.id !== presser?.id);
        if (laneTarget && laneCloser && laneCloser.id === player.id) {
          targetX = (carrier.x + laneTarget.x) / 2;
          targetY = (carrier.y + laneTarget.y) / 2;
        }
      }
    }

    movePlayerToward(player, targetX, targetY, dt, { sprint, arriveRadius: 6 });
  }
}

function maybeAttemptAiTackle(state, tackler, carrier) {
  if (tackler.tackleCooldown > 0) return;
  const dist = distanceBetween(tackler.x, tackler.y, carrier.x, carrier.y);
  if (dist > 30) return;
  tackler.tackleCooldown = 0.9;
  // A tackle from the front wins the ball; from behind it often just stumbles.
  const facingDot = (carrier.x - tackler.x) * carrier.faceX + (carrier.y - tackler.y) * carrier.faceY;
  const winChance = facingDot > 0 ? 0.42 : 0.66;
  if (state.random() < winChance) {
    state.pendingSteal = { tacklerId: tackler.id, carrierId: carrier.id };
  } else {
    tackler.stumble = 0.4;
  }
}

export function updateTideAttackerWithBall(state, dt) {
  const carrier = state.players.find((p) => p.id === state.ball.ownerId);
  if (!carrier || carrier.team !== 'tide' || carrier.role === 'GK') return;
  const attackDir = state.attackDir.tide;
  const goalX = attackDir > 0 ? PITCH.right : PITCH.left;
  const distToGoal = Math.abs(goalX - carrier.x);

  // Dribble toward goal, veering away from the nearest Ember presser.
  let targetX = goalX;
  let targetY = PITCH.centerY + Math.sin(state.elapsed * 0.7 + carrier.runPhase) * 40;
  const presser = nearestPlayerTo(state, carrier.x, carrier.y, (p) => p.team === 'ember' && p.role !== 'GK');
  if (presser) {
    const dist = distanceBetween(carrier.x, carrier.y, presser.x, presser.y);
    if (dist < 90) {
      targetY = clamp(carrier.y + (carrier.y < presser.y ? -110 : 110), PITCH.top + 30, PITCH.bottom - 30);
    }
  }

  if (carrier.aiDecisionTimer <= 0) {
    carrier.aiDecisionTimer = 0.45;
    const pressured = presser && distanceBetween(carrier.x, carrier.y, presser.x, presser.y) < 64;
    if (distToGoal < 270 && Math.abs(carrier.y - PITCH.centerY) < 150) {
      state.pendingAiShot = { shooterId: carrier.id, charge: 0.55 + state.random() * 0.4 };
      return;
    }
    if (pressured && state.random() < 0.75) {
      const receiver = findBestPassReceiver(state, carrier, attackDir, carrier.faceY);
      if (receiver) state.pendingAiPass = { passerId: carrier.id, receiverId: receiver.id };
      return;
    }
  }

  movePlayerToward(carrier, targetX, targetY, dt, { sprint: distToGoal > 220, arriveRadius: 8 });
}

export function updateKeeperPositioningAndDives(state, dt) {
  const ball = state.ball;
  for (const keeper of state.players.filter((p) => p.role === 'GK')) {
    if (keeper.id === ball.ownerId) continue;
    const attackDir = state.attackDir[keeper.team];
    const goalX = attackDir > 0 ? PITCH.left : PITCH.right;
    const inward = attackDir > 0 ? 1 : -1;

    // Track the ball along the goal mouth, stepping out as it nears.
    const ballDistToGoal = Math.abs(ball.x - goalX);
    const stepOut = clamp(30 - ballDistToGoal * 0.05, 10, 30);
    const trackY = clamp(
      PITCH.centerY + (ball.y - PITCH.centerY) * 0.55,
      GOAL.topY - 6,
      GOAL.bottomY + 6,
    );
    let targetX = goalX + inward * stepOut;
    let targetY = trackY;

    // A loose ball close to goal: rush it.
    const looseAndClose = !ball.ownerId && ballDistToGoal < 120 && Math.abs(ball.y - PITCH.centerY) < 130 && ballSpeed(ball) < 300;
    if (looseAndClose) {
      targetX = ball.x;
      targetY = ball.y;
    }

    // Dive at a shot heading for this goal.
    const shotHeadingHere =
      ball.shotByTeam && ball.shotByTeam !== keeper.team &&
      ((inward > 0 && ball.vx < -160) || (inward < 0 && ball.vx > 160)) &&
      ballDistToGoal < 300;
    if (shotHeadingHere && keeper.diveTimer <= 0) {
      const timeToLine = ballDistToGoal / Math.max(1, Math.abs(ball.vx));
      // A keeper reads the shot imperfectly: reaction delay plus a read
      // error that grows with shot speed, so placed corner shots score.
      const readError = (state.random() - 0.5) * clamp(ballSpeed(ball) * 0.05, 10, 38);
      keeper.diveTargetY = clamp(ball.y + ball.vy * timeToLine + readError, GOAL.topY - 10, GOAL.bottomY + 10);
      keeper.diveTimer = 0.55;
      keeper.diveDelay = 0.13;
      keeper.faceX = inward;
    }

    if (keeper.diveTimer > 0 && keeper.diveDelay > 0) {
      keeper.diveDelay -= dt;
      movePlayerToward(keeper, targetX, targetY, dt, { arriveRadius: 3 });
    } else if (keeper.diveTimer > 0) {
      movePlayerToward(keeper, goalX + inward * 8, keeper.diveTargetY, dt, { sprint: true, arriveRadius: 2 });
    } else {
      movePlayerToward(keeper, targetX, targetY, dt, { arriveRadius: 3 });
    }
  }
}

export function keeperReachAtBall(keeper, ball) {
  // A keeper covers more of the mouth mid-dive than standing.
  const baseReach = 24;
  const diveReach = keeper.dive * 24;
  const verticalCover = ball.z < 30 ? 1 : ball.z < GOAL.barHeight ? 0.55 : 0;
  return (baseReach + diveReach) * verticalCover;
}
