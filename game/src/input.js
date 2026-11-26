// Keyboard and optional mouse input state for flight controls and hotkeys.
// Supports arrows + WASD + mouse steering, throttle keys, gear, pause, restart, mute.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    pitch: 0,
    roll: 0,
    throttleDelta: 0,
    mouseActive: false,
    mouseX: 0,
    mouseY: 0,
    actions: {
      start: false,
      restart: false,
      pause: false,
      mute: false,
      gear: false,
    },
  };

  function onKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      if (code === 'Space' || code === 'Enter') state.actions.start = true;
      if (code === 'KeyR') state.actions.restart = true;
      if (code === 'KeyP' || code === 'Escape') state.actions.pause = true;
      if (code === 'KeyM') state.actions.mute = true;
      if (code === 'KeyG') state.actions.gear = true;
    }
    keys.add(code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onPointerMove(e) {
    if (!state.mouseActive) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    state.mouseX = Math.max(-1, Math.min(1, nx));
    state.mouseY = Math.max(-1, Math.min(1, ny));
  }

  function onPointerDown(e) {
    state.actions.start = true;
    if (e.button === 0) {
      state.mouseActive = true;
      onPointerMove(e);
    }
  }

  function onPointerUp() {
    state.mouseActive = false;
    state.mouseX = 0;
    state.mouseY = 0;
  }

  function onBlur() {
    keys.clear();
    state.mouseActive = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  function sample() {
    let pitch = 0;
    let roll = 0;
    let throttleDelta = 0;

    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('KeyW') || keys.has('Equal') || keys.has('ShiftLeft')) throttleDelta += 1;
    if (keys.has('KeyS') || keys.has('Minus') || keys.has('ControlLeft')) throttleDelta -= 1;

    if (state.mouseActive) {
      roll = Math.abs(state.mouseX) > 0.08 ? state.mouseX : roll;
      pitch = Math.abs(state.mouseY) > 0.08 ? -state.mouseY : pitch;
    }

    state.pitch = Math.max(-1, Math.min(1, pitch));
    state.roll = Math.max(-1, Math.min(1, roll));
    state.throttleDelta = throttleDelta;
    return state;
  }

  function consumeAction(name) {
    const fired = state.actions[name];
    state.actions[name] = false;
    return fired;
  }

  return { sample, consumeAction };
}
