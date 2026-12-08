// Players: creating the two five-a-side teams, moving a player toward a
// target with stamina-aware speed, and drawing each kit so Ember orange and
// Tide blue read at a glance, even shrunk.

import { FORMATION, PLAYER, PITCH, TEAMS, clamp } from './config.js';

export function createTeamPlayers(teamId) {
  const team = TEAMS[teamId];
  return FORMATION.map((slot, index) => ({
    id: `${teamId}-${index}`,
    team: teamId,
    role: slot.role,
    number: slot.number,
    formationX: slot.x,
    formationY: slot.y,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team.attackDirFirstHalf,
    faceY: 0,
    stamina: 100,
    runPhase: index * 1.7,
    tackleCooldown: 0,
    stumble: 0,
    dive: 0, // 0 standing, 1 fully stretched in a dive
    diveTargetY: 0,
    diveTimer: 0,
    diveDelay: 0, // reaction time before a dive starts moving
    celebrate: 0,
    kickPose: 0, // brief leg swing after a pass or shot
    pressTimer: 0,
    aiDecisionTimer: 0,
    sprinting: false,
    kit: team,
  }));
}

export function homePositionFor(player, attackDir, ballX) {
  // Formation homes flip with the attack direction and slide with the ball
  // so the team keeps its shape instead of standing on fixed spots.
  const ownGoalX = attackDir > 0 ? PITCH.left : PITCH.right;
  const baseX = ownGoalX + attackDir * player.formationX * PITCH.width;
  const slide = (ballX - PITCH.centerX) * 0.16;
  const x = player.role === 'GK' ? baseX : baseX + slide;
  const y = PITCH.top + player.formationY * PITCH.height;
  return {
    x: clamp(x, PITCH.left + 12, PITCH.right - 12),
    y: clamp(y, PITCH.top + 12, PITCH.bottom - 12),
  };
}

export function resetPlayersToFormation(state) {
  for (const player of state.players) {
    const attackDir = state.attackDir[player.team];
    const home = homePositionFor(player, attackDir, PITCH.centerX);
    player.x = home.x;
    player.y = home.y;
    player.vx = 0;
    player.vy = 0;
    player.faceX = attackDir;
    player.faceY = 0;
    player.dive = 0;
    player.diveTimer = 0;
    player.celebrate = 0;
    player.stumble = 0;
    player.kickPose = 0;
    player.pressTimer = 0;
  }
}

export function playerSpeedWithStamina(player, sprinting) {
  const staminaFactor = 0.7 + 0.3 * (player.stamina / 100);
  const base = player.role === 'GK' ? PLAYER.keeperSpeed : PLAYER.baseSpeed;
  const top = sprinting && player.stamina > 4 ? PLAYER.sprintSpeed : base;
  return top * staminaFactor;
}

export function updatePlayerStamina(player, dt, isMoving) {
  if (player.sprinting && isMoving && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrainPerSecond * dt);
  } else if (isMoving) {
    player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegenPerSecond * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PLAYER.staminaIdleRegenPerSecond * dt);
  }
}

export function movePlayerToward(player, targetX, targetY, dt, options = {}) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  const arriveRadius = options.arriveRadius ?? 4;
  player.sprinting = Boolean(options.sprint) && dist > arriveRadius;
  if (dist <= arriveRadius) {
    player.vx = 0;
    player.vy = 0;
    updatePlayerStamina(player, dt, false);
    return true;
  }
  const speed = playerSpeedWithStamina(player, player.sprinting);
  const step = Math.min(dist, speed * dt);
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.faceX = dx / dist;
  player.faceY = dy / dist;
  player.runPhase += dt * (player.sprinting ? 13 : 9);
  player.x = clamp(player.x, PITCH.left - 6, PITCH.right + 6);
  player.y = clamp(player.y, PITCH.top + 6, PITCH.bottom - 6);
  updatePlayerStamina(player, dt, true);
  return dist - step <= arriveRadius;
}

export function movePlayerByInput(player, moveX, moveY, dt, sprinting) {
  const length = Math.hypot(moveX, moveY);
  player.sprinting = Boolean(sprinting) && length > 0.05;
  if (length < 0.05) {
    player.vx = 0;
    player.vy = 0;
    updatePlayerStamina(player, dt, false);
    return;
  }
  const speed = playerSpeedWithStamina(player, player.sprinting);
  player.vx = (moveX / length) * speed;
  player.vy = (moveY / length) * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.faceX = moveX / length;
  player.faceY = moveY / length;
  player.runPhase += dt * (player.sprinting ? 13 : 9);
  player.x = clamp(player.x, PITCH.left - 6, PITCH.right + 6);
  player.y = clamp(player.y, PITCH.top + 6, PITCH.bottom - 6);
  updatePlayerStamina(player, dt, true);
}

export function tickPlayerTimers(player, dt) {
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  player.stumble = Math.max(0, player.stumble - dt);
  player.kickPose = Math.max(0, player.kickPose - dt * 3.2);
  player.pressTimer = Math.max(0, player.pressTimer - dt);
  player.aiDecisionTimer = Math.max(0, player.aiDecisionTimer - dt);
  if (player.diveTimer > 0) {
    player.diveTimer -= dt;
    player.dive = Math.min(1, player.dive + dt * 5.5);
  } else {
    player.dive = Math.max(0, player.dive - dt * 2.6);
  }
  if (player.celebrate > 0) player.celebrate = Math.max(0, player.celebrate - dt);
}

export function drawPlayerFigure(ctx, player, options = {}) {
  const kit = player.kit;
  const shirt = player.role === 'GK' ? kit.keeperShirt : kit.shirt;
  const jump = player.celebrate > 0 ? Math.abs(Math.sin(player.runPhase * 1.6)) * 7 : 0;
  const x = player.x;
  const y = player.y - jump;

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 16, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.32, 1.32); // larger figures so kits and numbers read shrunk
  if (player.dive > 0.05) {
    // A diving keeper stretches sideways toward the ball.
    const diveDir = player.diveTargetY >= player.y ? 1 : -1;
    ctx.rotate(diveDir * player.dive * 1.15);
    ctx.translate(player.faceX * player.dive * 10, player.dive * 6);
  }
  if (player.stumble > 0) ctx.rotate(Math.sin(player.stumble * 22) * 0.14);

  const legSwing = Math.sin(player.runPhase) * (Math.hypot(player.vx, player.vy) > 12 ? 6 : 1.2);
  const kickSwing = player.kickPose > 0 ? player.kickPose * 12 : 0;

  // Legs with socks and boots.
  ctx.strokeStyle = kit.socks;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.4, 6);
  ctx.lineTo(-3.4 + legSwing * 0.5, 15);
  ctx.moveTo(3.4, 6);
  ctx.lineTo(3.4 - legSwing * 0.5 + kickSwing * player.faceX, 15 - kickSwing * 0.4);
  ctx.stroke();
  ctx.fillStyle = '#14141c';
  ctx.fillRect(-5.6 + legSwing * 0.5, 14.4, 5.4, 3);
  ctx.fillRect(1.2 - legSwing * 0.5 + kickSwing * player.faceX, 14.4 - kickSwing * 0.4, 5.4, 3);

  // Shorts.
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(-6.4, 1, 12.8, 6.4);

  // Shirt with a darker side panel and the squad number.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(-7.6, -11, 15.2, 13, 3.4);
  ctx.fill();
  ctx.fillStyle = kit.shirtDark;
  ctx.fillRect(3.4, -11, 4.2, 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 8.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), -1, -1.4);

  // Arms: raised in celebration, stretched in a dive, swinging on the run.
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  if (player.celebrate > 0) {
    ctx.moveTo(-7, -8);
    ctx.lineTo(-12, -17);
    ctx.moveTo(7, -8);
    ctx.lineTo(12, -17);
  } else if (player.dive > 0.05) {
    ctx.moveTo(-7, -8);
    ctx.lineTo(-13, -13);
    ctx.moveTo(7, -8);
    ctx.lineTo(13, -13);
  } else {
    ctx.moveTo(-7, -8);
    ctx.lineTo(-10.5, -1 + legSwing * 0.4);
    ctx.moveTo(7, -8);
    ctx.lineTo(10.5, -1 - legSwing * 0.4);
  }
  ctx.stroke();

  // Head with hair.
  ctx.fillStyle = kit.skin;
  ctx.beginPath();
  ctx.arc(0, -15.6, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(0, -17.4, 5, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Controlled-player ring and direction tick.
  if (options.controlled) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 19, 19, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(player.x + player.faceX * 24, player.y + 19 + player.faceY * 8);
    ctx.lineTo(player.x + player.faceX * 16 - player.faceY * 4, player.y + 19 + player.faceY * 6 + player.faceX * 2);
    ctx.lineTo(player.x + player.faceX * 16 + player.faceY * 4, player.y + 19 + player.faceY * 6 - player.faceX * 2);
    ctx.closePath();
    ctx.fill();
  }

  // A small stamina bar under the ball carrier and the controlled player.
  if (options.showStamina) {
    const w = 32;
    ctx.fillStyle = 'rgba(10,14,30,0.72)';
    ctx.fillRect(player.x - w / 2 - 1, player.y + 26, w + 2, 6);
    ctx.fillStyle = player.stamina > 35 ? '#7ee081' : '#ffb020';
    ctx.fillRect(player.x - w / 2, player.y + 27, (w * player.stamina) / 100, 4);
  }
}
