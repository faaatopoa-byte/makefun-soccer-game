// Pitch drawing: the striped night grass, every painted marking, the two
// goals with their nets, the lantern-lit crowd stands and the confetti.
// Everything is drawn in code; there are no image assets.

import { PITCH, GOAL, VIEW_WIDTH, createSeededRandom, clamp } from './config.js';

const crowdRandom = createSeededRandom(20261208);
const CROWD_COLORS = ['#ffd166', '#ef476f', '#8ecae6', '#f4f6fb', '#95d5b2', '#f2762e', '#b8b8ff'];
export const CROWD_DOTS = buildCrowdDots();

function buildCrowdDots() {
  const dots = [];
  // Two stands: a band above the pitch and a band below it.
  const bands = [
    { y0: 84, y1: 114 },
    { y0: 616, y1: 648 },
  ];
  for (const band of bands) {
    for (let row = 0; row < 3; row++) {
      const y = band.y0 + row * 11 + 5;
      for (let x = 46; x < VIEW_WIDTH - 40; x += 13) {
        dots.push({
          x: x + crowdRandom() * 5,
          y,
          color: CROWD_COLORS[Math.floor(crowdRandom() * CROWD_COLORS.length)],
          phase: crowdRandom() * Math.PI * 2,
          r: 3.4 + crowdRandom() * 1.4,
        });
      }
    }
  }
  return dots;
}

export function drawNightSkyAndLanterns(ctx, timeSeconds) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#0b1026');
  sky.addColorStop(0.55, '#101a3a');
  sky.addColorStop(1, '#0a0f22');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, 720);

  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 173) % VIEW_WIDTH;
    const y = 8 + ((i * 61) % 46);
    ctx.fillRect(x, y, 2, 2);
  }

  // Lantern strings over both stands: warm glowing orbs on poles.
  const flicker = 0.85 + 0.15 * Math.sin(timeSeconds * 3.1);
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 137;
    drawLantern(ctx, x, 76, flicker);
    drawLantern(ctx, x, 656, flicker);
  }
}

function drawLantern(ctx, x, y, flicker) {
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
  glow.addColorStop(0, `rgba(255,190,90,${0.55 * flicker})`);
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcf7a';
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a1e';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export function drawCrowdStands(ctx, crowdJump, crowdPhase) {
  // Stand boards.
  ctx.fillStyle = '#1b2450';
  ctx.fillRect(30, 80, VIEW_WIDTH - 60, 38);
  ctx.fillRect(30, 612, VIEW_WIDTH - 60, 40);
  ctx.fillStyle = '#28336e';
  ctx.fillRect(30, 80, VIEW_WIDTH - 60, 5);
  ctx.fillRect(30, 612, VIEW_WIDTH - 60, 5);

  // The crowd itself: rows of supporters who jump when crowdJump is high.
  for (const dot of CROWD_DOTS) {
    const jump = crowdJump * Math.abs(Math.sin(crowdPhase * 6 + dot.phase)) * 7;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stand banners naming the league, on dark boards so they read clearly.
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,16,40,0.88)';
  ctx.fillRect(VIEW_WIDTH / 2 - 118, 84, 236, 19);
  ctx.fillRect(VIEW_WIDTH / 2 - 132, 631, 264, 19);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('★ LANTERN LEAGUE ★', VIEW_WIDTH / 2, 98);
  ctx.fillStyle = '#8ecae6';
  ctx.fillText('EMBER  ·  TIDE  ·  NIGHT FINAL', VIEW_WIDTH / 2, 645);
}

export function drawPitchSurface(ctx) {
  // Mowing stripes.
  const stripes = 12;
  const stripeWidth = PITCH.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
    ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.height);
  }
  // Apron of darker grass around the lines.
  ctx.fillStyle = '#227234';
  ctx.fillRect(PITCH.left - 26, PITCH.top - 8, 26, PITCH.height + 16);
  ctx.fillRect(PITCH.right, PITCH.top - 8, 26, PITCH.height + 16);
  ctx.fillRect(PITCH.left - 26, PITCH.top - 8, PITCH.width + 52, 8);
  ctx.fillRect(PITCH.left - 26, PITCH.bottom, PITCH.width + 52, 8);
}

export function drawPitchMarkings(ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  // Boundary and halfway line.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();

  drawPenaltyArea(ctx, PITCH.left, 1);
  drawPenaltyArea(ctx, PITCH.right, -1);

  // Corner arcs.
  const corners = [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5],
  ];
  for (const [x, y, start] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, 14, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawPenaltyArea(ctx, goalLineX, inward) {
  const boxDepth = 132;
  const boxHalf = 118;
  const sixDepth = 52;
  const sixHalf = 66;
  ctx.strokeRect(
    inward > 0 ? goalLineX : goalLineX - boxDepth,
    PITCH.centerY - boxHalf,
    boxDepth,
    boxHalf * 2,
  );
  ctx.strokeRect(
    inward > 0 ? goalLineX : goalLineX - sixDepth,
    PITCH.centerY - sixHalf,
    sixDepth,
    sixHalf * 2,
  );
  // Penalty spot and arc.
  const spotX = goalLineX + inward * 92;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(spotX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(spotX, PITCH.centerY, 52, inward > 0 ? -0.9 : Math.PI - 0.9, inward > 0 ? 0.9 : Math.PI + 0.9);
  ctx.stroke();
}

export function drawGoalWithNet(ctx, side) {
  // side: -1 for the left goal, +1 for the right goal.
  const lineX = side < 0 ? PITCH.left : PITCH.right;
  const backX = lineX + side * GOAL.depth;
  const topY = GOAL.topY;
  const bottomY = GOAL.bottomY;

  // Net: a pale grid in the box behind the line.
  ctx.fillStyle = 'rgba(240,248,255,0.16)';
  ctx.fillRect(Math.min(lineX, backX), topY, GOAL.depth, bottomY - topY);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const x = lineX + (side * GOAL.depth * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, bottomY);
    ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    const y = topY + ((bottomY - topY) * i) / 6;
    ctx.beginPath();
    ctx.moveTo(lineX, y);
    ctx.lineTo(backX, y);
    ctx.stroke();
  }
  // Net frame edges.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(Math.min(lineX, backX), topY, GOAL.depth, bottomY - topY);

  // Posts and crossbar hint: bright white posts on the line.
  ctx.fillStyle = '#ffffff';
  for (const y of [topY, bottomY]) {
    ctx.beginPath();
    ctx.arc(lineX, y, GOAL.postRadius + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9d4e8';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.fillRect(lineX - 2, topY, 4, bottomY - topY);
}

export function spawnGoalConfetti(state, goalX, goalY) {
  const colors = ['#ffd166', '#ef476f', '#8ecae6', '#f2762e', '#95d5b2', '#ffffff'];
  for (let i = 0; i < 90; i++) {
    state.confetti.push({
      x: goalX + (state.random() - 0.5) * 220,
      y: goalY - 60 - state.random() * 130,
      vx: (state.random() - 0.5) * 90,
      vy: 40 + state.random() * 110,
      size: 4 + state.random() * 5,
      color: colors[Math.floor(state.random() * colors.length)],
      rotation: state.random() * Math.PI,
      spin: (state.random() - 0.5) * 7,
    });
  }
}

export function updateConfetti(state, dt) {
  for (const piece of state.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 26 * dt;
    piece.rotation += piece.spin * dt;
  }
  state.confetti = state.confetti.filter((piece) => piece.y < 700);
}

export function drawConfetti(ctx, confetti) {
  for (const piece of confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rotation);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

export function clampToPitch(x, y, margin = 8) {
  return {
    x: clamp(x, PITCH.left + margin, PITCH.right - margin),
    y: clamp(y, PITCH.top + margin, PITCH.bottom - margin),
  };
}
