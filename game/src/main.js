// Lantern League boot and game loop: builds the match, wires keyboard and
// mouse input, steps the simulation, renders every frame and plays the
// synthesized sounds the simulation asks for. With ?shot=cover|goal|
// midfield|fulltime it stages a frozen screenshot moment instead.

import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createMatch, distributeKeeperBallIfReady, stepMatch } from './match.js';
import { attachInputListeners, createInputState, emptyFrameInput, readFrameInput } from './input.js';
import { renderMatchFrame } from './render.js';
import { playMatchEventSounds } from './audio.js';
import { requestedShotName, stageShotMoment } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const ctx = canvas.getContext('2d');

const state = createMatch(20261208);
const input = createInputState();
attachInputListeners(canvas, input);

const shotName = requestedShotName();
if (shotName) stageShotMoment(state, shotName);

const statusLine = document.getElementById('status');
let lastStatusText = '';

function describeMatchForScreenReader() {
  const clock = `${String(Math.floor(state.elapsed)).padStart(2, '0')}:00`;
  return `Lantern League. Ember ${state.score.ember}, Tide ${state.score.tide}. Clock ${clock}. ${state.phase === 'fulltime' ? 'Full time.' : 'Play in progress.'}`;
}

let lastTimestamp = performance.now();

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;

  if (!state.frozen) {
    const frameInput = readFrameInput(input);
    stepMatch(state, frameInput, dt);
    distributeKeeperBallIfReady(state);
    if (state.events.length > 0) {
      playMatchEventSounds(state.events);
      state.events.length = 0;
    }
  } else {
    // Frozen screenshot staging still renders the real game each frame.
    stepMatch(state, emptyFrameInput(), 0);
    state.events.length = 0;
  }

  renderMatchFrame(ctx, state);

  const statusText = describeMatchForScreenReader();
  if (statusLine && statusText !== lastStatusText) {
    statusLine.textContent = statusText;
    lastStatusText = statusText;
  }

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
