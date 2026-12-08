// Input: keyboard + mouse, and the pass/shoot/tackle/trick intents they raise.
// One job: turn raw keys and clicks into game intents, nothing else.
export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    sprint: false,
    passQueued: false,
    shootHeld: false,
    shootReleased: false,
    tackleQueued: false,
    trickQueued: false,
    mousePass: null, // {x, y} in view coords, or null
    enterQueued: false,
    muteQueued: false,
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyC: 'shootHeld',
};

export function attachInput(input, canvas) {
  const down = (e) => {
    if (e.code === 'KeyX' && !e.repeat) input.passQueued = true;
    else if (e.code === 'KeyV' && !e.repeat) input.tackleQueued = true;
    else if (e.code === 'KeyZ' && !e.repeat) input.trickQueued = true;
    else if (e.code === 'Enter' && !e.repeat) input.enterQueued = true;
    else if (e.code === 'KeyM' && !e.repeat) input.muteQueued = true;
    else if (e.code === 'KeyC' && !e.repeat) input.shootReleased = false;
    const name = KEYMAP[e.code];
    if (name) { input[name] = true; e.preventDefault(); }
  };
  const up = (e) => {
    if (e.code === 'KeyC') { input.shootHeld = false; input.shootReleased = true; }
    const name = KEYMAP[e.code];
    if (name && name !== 'shootHeld') input[name] = false;
  };
  const click = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mousePass = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousedown', click);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    canvas.removeEventListener('mousedown', click);
  };
}

// Consume the one-shot intents after the sim reads them each frame.
export function consumeIntents(input) {
  const out = {
    pass: input.passQueued,
    tackle: input.tackleQueued,
    trick: input.trickQueued,
    shootReleased: input.shootReleased,
    enter: input.enterQueued,
    mute: input.muteQueued,
    mousePass: input.mousePass,
  };
  input.passQueued = false;
  input.tackleQueued = false;
  input.trickQueued = false;
  input.shootReleased = false;
  input.enterQueued = false;
  input.muteQueued = false;
  input.mousePass = null;
  return out;
}
