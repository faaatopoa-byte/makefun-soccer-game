// Ball physics and ball actions: dribbling at a carrier's feet, a travelling
// pass that can be intercepted, a charged shot that rises off the ground,
// post bounces and the drawn ball with its height shadow and speed trail.

import { BALL, GOAL, PITCH, clamp, distanceBetween } from './config.js';

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    ownerId: null,
    lastTouchTeam: null,
    passTargetId: null,
    shotByTeam: null,
    spin: 0,
    trail: [],
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function giveBallToPlayer(state, player) {
  state.ball.ownerId = player.id;
  state.ball.lastTouchTeam = player.team;
  state.ball.passTargetId = null;
  state.ball.shotByTeam = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.z = 0;
  placeBallAtCarrierFeet(state, player);
}

export function placeBallAtCarrierFeet(state, player) {
  const dribbleReach = 15;
  state.ball.x = player.x + player.faceX * dribbleReach;
  state.ball.y = player.y + player.faceY * dribbleReach + 6;
  state.ball.z = 0;
}

export function releaseBallLoose(state, vx, vy, vz = 0) {
  state.ball.ownerId = null;
  state.ball.vx = vx;
  state.ball.vy = vy;
  state.ball.vz = vz;
}

export function kickPassTowardTeammate(state, passer, receiver) {
  // Lead the receiver so the pass travels to where they will be, not where
  // they stand: a travelling pass a defender can step across and cut out.
  const leadSeconds = 0.32;
  const targetX = receiver.x + receiver.vx * leadSeconds;
  const targetY = receiver.y + receiver.vy * leadSeconds;
  const dx = targetX - state.ball.x;
  const dy = targetY - state.ball.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const speed = clamp(BALL.passSpeed + dist * 0.35, BALL.passSpeed, 560);
  releaseBallLoose(state, (dx / dist) * speed, (dy / dist) * speed, 0);
  state.ball.passTargetId = receiver.id;
  state.ball.shotByTeam = null;
  state.ball.lastTouchTeam = passer.team;
  passer.kickPose = 1;
  state.events.push('kick');
}

export function kickChargedShot(state, shooter, charge, aimOffsetY) {
  const attackDir = state.attackDir[shooter.team];
  const goalX = attackDir > 0 ? PITCH.right : PITCH.left;
  // Aim at the far corner from the shooter; aimOffsetY bends the target
  // toward a post, which is how a placed shot beats the keeper.
  const aimY = clamp(
    PITCH.centerY + aimOffsetY * 52 + (shooter.y < PITCH.centerY ? 44 : -44),
    GOAL.topY + 9,
    GOAL.bottomY - 9,
  );
  const dx = goalX - state.ball.x;
  const dy = aimY - state.ball.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const speed = BALL.shotMinSpeed + (BALL.shotMaxSpeed - BALL.shotMinSpeed) * charge;
  // A charged shot rises: low charge stays driven, full charge lifts over a
  // diving keeper but can clear the bar if struck from close range.
  const vz = 40 + charge * charge * 205;
  releaseBallLoose(state, (dx / dist) * speed, (dy / dist) * speed, vz);
  state.ball.keeperTouched = false;
  state.ball.shotByTeam = shooter.team;
  state.ball.passTargetId = null;
  state.ball.lastTouchTeam = shooter.team;
  shooter.kickPose = 1;
  state.events.push('kick');
}

export function updateBallPhysics(state, dt) {
  const ball = state.ball;
  if (ball.ownerId) {
    const carrier = state.players.find((p) => p.id === ball.ownerId);
    if (carrier) placeBallAtCarrierFeet(state, carrier);
    ball.trail.length = 0;
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: gravity pulls a rising shot down, the ground bounces it.
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = ball.vz < -90 ? -ball.vz * BALL.bounce : 0;
    }
    const drag = Math.pow(BALL.airDrag, dt);
    ball.vx *= drag;
    ball.vy *= drag;
  } else {
    const friction = Math.pow(BALL.groundFriction, dt);
    ball.vx *= friction;
    ball.vy *= friction;
    if (ballSpeed(ball) < 6) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  ball.spin += ballSpeed(ball) * dt * 0.05;

  // Speed trail so a fast ball still reads in a screenshot.
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 9) ball.trail.shift();
  if (ballSpeed(ball) < 120) ball.trail.length = Math.max(0, ball.trail.length - 2);

  bounceBallOffPosts(state);
}

function bounceBallOffPosts(state) {
  const ball = state.ball;
  if (ball.z > GOAL.barHeight) return;
  const posts = [
    { x: PITCH.left, y: GOAL.topY },
    { x: PITCH.left, y: GOAL.bottomY },
    { x: PITCH.right, y: GOAL.topY },
    { x: PITCH.right, y: GOAL.bottomY },
  ];
  for (const post of posts) {
    const dist = distanceBetween(ball.x, ball.y, post.x, post.y);
    const minDist = BALL.radius + GOAL.postRadius;
    if (dist > 0 && dist < minDist) {
      const nx = (ball.x - post.x) / dist;
      const ny = (ball.y - post.y) / dist;
      ball.x = post.x + nx * minDist;
      ball.y = post.y + ny * minDist;
      const dot = ball.vx * nx + ball.vy * ny;
      ball.vx = (ball.vx - 2 * dot * nx) * 0.72;
      ball.vy = (ball.vy - 2 * dot * ny) * 0.72;
      state.events.push('post');
    }
  }
}

export function drawBallWithShadow(ctx, ball) {
  // Shadow stays on the grass and grows as the ball rises, so height reads.
  const shadowScale = 1 + ball.z / 46;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, BALL.radius * shadowScale, BALL.radius * 0.42 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trail and speed streaks behind a fast ball, so its flight reads.
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    const alpha = (i / Math.max(1, ball.trail.length)) * 0.5;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 0.55, BALL.radius * (0.55 + i / 10), 0, Math.PI * 2);
    ctx.fill();
  }
  const speed = ballSpeed(ball);
  if (speed > 300) {
    const drawY0 = ball.y - ball.z * 0.55;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (const offset of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(ball.x - (ball.vx / speed) * 16, drawY0 - (ball.vy / speed) * 16 + offset);
      ctx.lineTo(ball.x - (ball.vx / speed) * (16 + speed * 0.07), drawY0 - (ball.vy / speed) * (16 + speed * 0.07) + offset);
      ctx.stroke();
    }
  }

  const drawY = ball.y - ball.z * 0.55;
  const radius = BALL.radius * (1 + ball.z / 130);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2438';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Pentagon patches.
  ctx.fillStyle = '#1c2438';
  const patches = [
    [0, 0, 0.34],
    [-0.58, -0.34, 0.2],
    [0.58, -0.3, 0.2],
    [-0.42, 0.48, 0.18],
    [0.46, 0.46, 0.18],
  ];
  for (const [ox, oy, scale] of patches) {
    ctx.beginPath();
    ctx.arc(ball.x + ox * radius, drawY + oy * radius, radius * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}
