// Frame rendering: night sky and lanterns, the crowd stands, the marked
// pitch with both goals, every player sorted by depth, the ball with its
// height shadow, and the HUD on top.

import { drawBallWithShadow } from './ball.js';
import { drawCentreBanner, drawControlsHint, drawFullTimePanel, drawPassAimArrow, drawScoreboard, drawStaminaAndCharge, drawTravellingPassArrow } from './hud.js';
import { drawConfetti, drawCrowdStands, drawGoalWithNet, drawNightSkyAndLanterns, drawPitchMarkings, drawPitchSurface } from './pitch.js';
import { drawPlayerFigure } from './players.js';

export function renderMatchFrame(ctx, state) {
  drawNightSkyAndLanterns(ctx, state.timeSeconds);
  drawPitchSurface(ctx);
  drawPitchMarkings(ctx);
  drawGoalWithNet(ctx, -1);
  drawGoalWithNet(ctx, 1);
  drawCrowdStands(ctx, state.crowdJump, state.crowdPhase);

  drawPassAimArrow(ctx, state, controlledPlayer(state));
  drawTravellingPassArrow(ctx, state);

  // Players in depth order so nearer figures overlap farther ones.
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) {
    drawPlayerFigure(ctx, player, {
      controlled: player.id === state.controlledId,
      showStamina: player.id === state.controlledId || player.id === state.ball.ownerId,
    });
  }

  drawBallWithShadow(ctx, state.ball);
  drawConfetti(ctx, state.confetti);

  drawScoreboard(ctx, state);
  // The full-time panel owns the end screen: no stamina bar or controls
  // hint underneath it.
  if (state.phase !== 'fulltime') {
    drawStaminaAndCharge(ctx, state, controlledPlayer(state));
    drawControlsHint(ctx);
  }
  drawCentreBanner(ctx, state.banner);

  if (state.phase === 'fulltime') drawFullTimePanel(ctx, state);
}

export function controlledPlayer(state) {
  return state.players.find((p) => p.id === state.controlledId) ?? null;
}
