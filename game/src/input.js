// Keyboard and mouse input: WASD or arrows to move, X or left click to
// pass, hold and release Z to shoot, Shift to sprint, C or right click to
// switch and press, Space to tackle, R or Enter to restart after full time.

export function createInputState() {
  return {
    keysDown: new Set(),
    mouseX: 640,
    mouseY: 365,
    queuedPass: false,
    queuedSwitch: false,
    queuedTackle: false,
    queuedRestart: false,
    passAimX: null,
    passAimY: null,
  };
}

export function attachInputListeners(canvas, input) {
  const heldKeys = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ']);

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (heldKeys.has(key)) event.preventDefault();
    if (event.repeat) return;
    input.keysDown.add(key);
    if (key === 'x') input.queuedPass = true;
    if (key === 'c') input.queuedSwitch = true;
    if (key === ' ') input.queuedTackle = true;
    if (key === 'r' || key === 'enter') input.queuedRestart = true;
  });

  window.addEventListener('keyup', (event) => {
    input.keysDown.delete(event.key.toLowerCase());
  });

  window.addEventListener('blur', () => {
    input.keysDown.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPointFromEvent(canvas, event);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPointFromEvent(canvas, event);
    input.mouseX = point.x;
    input.mouseY = point.y;
    if (event.button === 0) {
      input.queuedPass = true;
      input.passAimX = point.x;
      input.passAimY = point.y;
      input.queuedRestart = true; // also serves the Play Again button
    }
    if (event.button === 2) input.queuedSwitch = true;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

function canvasPointFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

// Builds the per-frame input object the match simulation consumes. Presses
// are consumed here so one click is one action.
export function readFrameInput(input) {
  const keys = input.keysDown;
  let moveX = 0;
  let moveY = 0;
  if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
  if (keys.has('d') || keys.has('arrowright')) moveX += 1;
  if (keys.has('w') || keys.has('arrowup')) moveY -= 1;
  if (keys.has('s') || keys.has('arrowdown')) moveY += 1;

  const frame = {
    moveX,
    moveY,
    sprint: keys.has('shift'),
    shootHeld: keys.has('z'),
    passPressed: input.queuedPass,
    switchPressed: input.queuedSwitch,
    tacklePressed: input.queuedTackle,
    restartPressed: input.queuedRestart,
    aimX: input.passAimX,
    aimY: input.passAimY,
    mouseX: input.mouseX,
    mouseY: input.mouseY,
  };
  input.queuedPass = false;
  input.queuedSwitch = false;
  input.queuedTackle = false;
  input.queuedRestart = false;
  input.passAimX = null;
  input.passAimY = null;
  return frame;
}

export function emptyFrameInput() {
  return {
    moveX: 0,
    moveY: 0,
    sprint: false,
    shootHeld: false,
    passPressed: false,
    switchPressed: false,
    tacklePressed: false,
    restartPressed: false,
    aimX: null,
    aimY: null,
    mouseX: 640,
    mouseY: 365,
  };
}
