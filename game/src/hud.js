// Heads-up display: the big readable scoreboard with both team names, the
// match clock and half, the controlled player's stamina bar, the shot
// charge meter, centre banners and the full-time panel with Play Again.

import { VIEW_WIDTH, formatMatchClock } from './config.js';

export const PLAY_AGAIN_BUTTON = { x: VIEW_WIDTH / 2 - 110, y: 468, width: 220, height: 48 };

export function drawScoreboard(ctx, state) {
  const panelX = VIEW_WIDTH / 2 - 300;
  const panelY = 8;
  const panelW = 600;
  const panelH = 62;

  ctx.fillStyle = 'rgba(8,12,28,0.88)';
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillStyle = '#f2762e';
  ctx.fillText('EMBER', VIEW_WIDTH / 2 - 168, panelY + 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`${state.score.ember} — ${state.score.tide}`, VIEW_WIDTH / 2, panelY + 41);
  ctx.fillStyle = '#5ea8ff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('TIDE', VIEW_WIDTH / 2 + 168, panelY + 40);

  // Clock and half under the score, big enough to read shrunk.
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  const halfLabel = state.phase === 'fulltime' ? 'FULL TIME' : state.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(`${formatMatchClock(state.elapsed)}   ·   ${halfLabel}`, VIEW_WIDTH / 2, panelY + 58);

  // Lantern League title at the left of the top band.
  ctx.textAlign = 'left';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('🏮 LANTERN LEAGUE', 18, 34);
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillStyle = '#aebbe0';
  ctx.fillText('5-a-side night football', 20, 54);
}

export function drawStaminaAndCharge(ctx, state, controlled) {
  if (!controlled) return;
  const x = 18;
  const y = 674;
  const w = 210;
  ctx.fillStyle = 'rgba(8,12,28,0.82)';
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 18, w + 12, 44, 8);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`STAMINA · #${controlled.number} ${controlled.role}`, x, y - 4);
  ctx.fillStyle = '#26304f';
  ctx.fillRect(x, y + 2, w, 10);
  ctx.fillStyle = controlled.stamina > 35 ? '#7ee081' : '#ffb020';
  ctx.fillRect(x, y + 2, (w * controlled.stamina) / 100, 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y + 2, w, 10);

  // Shot charge meter above the controlled player while Z is held.
  if (state.charging) {
    const cx = controlled.x - 26;
    const cy = controlled.y - 42;
    ctx.fillStyle = 'rgba(8,12,28,0.8)';
    ctx.fillRect(cx - 2, cy - 2, 56, 12);
    const gradient = ctx.createLinearGradient(cx, 0, cx + 52, 0);
    gradient.addColorStop(0, '#7ee081');
    gradient.addColorStop(0.6, '#ffd166');
    gradient.addColorStop(1, '#ef476f');
    ctx.fillStyle = gradient;
    ctx.fillRect(cx, cy, 52 * state.charge, 8);
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(cx, cy, 52, 8);
  }
}

export function drawControlsHint(ctx) {
  ctx.textAlign = 'right';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,228,255,0.85)';
  ctx.fillText('WASD move · X / click pass · hold Z shoot · Shift sprint · C press · Space tackle', VIEW_WIDTH - 16, 706);
}

export function drawCentreBanner(ctx, banner) {
  if (!banner) return;
  const isGoal = banner.title === 'GOAL!';
  ctx.fillStyle = isGoal ? 'rgba(120,20,40,0.94)' : 'rgba(8,12,28,0.92)';
  ctx.beginPath();
  ctx.roundRect(VIEW_WIDTH / 2 - 250, 250, 500, isGoal ? 118 : 96, 16);
  ctx.fill();
  ctx.strokeStyle = isGoal ? '#ffd166' : '#5ea8ff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = isGoal ? '900 64px system-ui, sans-serif' : '800 40px system-ui, sans-serif';
  ctx.fillStyle = isGoal ? '#ffd166' : '#ffffff';
  ctx.fillText(banner.title, VIEW_WIDTH / 2, isGoal ? 312 : 296);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(banner.subtitle, VIEW_WIDTH / 2, isGoal ? 348 : 326);
}

export function drawFullTimePanel(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,20,0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, 720);
  const panelX = VIEW_WIDTH / 2 - 270;
  ctx.fillStyle = 'rgba(8,12,28,0.94)';
  ctx.beginPath();
  ctx.roundRect(panelX, 164, 540, 384, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('FULL TIME', VIEW_WIDTH / 2, 232);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillStyle = '#aebbe0';
  ctx.fillText('90:00 · Lantern League Night Final', VIEW_WIDTH / 2, 262);

  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillStyle = '#f2762e';
  ctx.fillText(`EMBER ${state.score.ember}`, VIEW_WIDTH / 2 - 152, 336);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('—', VIEW_WIDTH / 2, 336);
  ctx.fillStyle = '#5ea8ff';
  ctx.fillText(`${state.score.tide} TIDE`, VIEW_WIDTH / 2 + 152, 336);

  const resultText =
    state.score.ember > state.score.tide
      ? 'Ember wins the night! 🏮'
      : state.score.tide > state.score.ember
        ? 'Tide takes the night.'
        : 'Honours even — a draw.';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(resultText, VIEW_WIDTH / 2, 384);

  // Play Again button.
  const button = PLAY_AGAIN_BUTTON;
  ctx.fillStyle = '#f2762e';
  ctx.beginPath();
  ctx.roundRect(button.x, button.y, button.width, button.height, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('▶  PLAY AGAIN', VIEW_WIDTH / 2, button.y + 32);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#aebbe0';
  ctx.fillText('click the button or press R', VIEW_WIDTH / 2, button.y + 68);
}

export function drawPassAimArrow(ctx, state, controlled) {
  // A dotted arrow from the carrier to the likely receiver while Ember has
  // the ball, so the passing game reads in screenshots and in play.
  const ball = state.ball;
  const carrier = state.players.find((p) => p.id === ball.ownerId);
  if (!carrier || carrier.team !== 'ember' || !controlled) return;
  if (ball.passTargetId) return;
  let receiver = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== 'ember' || mate.id === carrier.id || mate.role === 'GK') continue;
    const forward = (mate.x - carrier.x) * state.attackDir.ember;
    const dist = Math.hypot(mate.x - carrier.x, mate.y - carrier.y);
    const score = forward - dist * 0.25;
    if (score > bestScore) {
      bestScore = score;
      receiver = mate;
    }
  }
  if (!receiver) return;
  ctx.strokeStyle = 'rgba(255,225,77,0.75)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(receiver.x, receiver.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,225,77,0.9)';
  ctx.beginPath();
  ctx.arc(receiver.x, receiver.y + 15, 5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTravellingPassArrow(ctx, state) {
  // While a pass travels, point from the ball to its receiver.
  const ball = state.ball;
  if (!ball.passTargetId) return;
  const receiver = state.players.find((p) => p.id === ball.passTargetId);
  if (!receiver) return;
  ctx.strokeStyle = 'rgba(255,225,77,0.8)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(receiver.x, receiver.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffe14d';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PASS', ball.x, ball.y - 18);
}
