// Emberfall Vale — keyboard and mouse input.
//
// The game polls this object once per frame: `keys` holds every
// code currently held down, `pressed` holds codes that went down
// since the last endFrame() call, and `mouse` tracks the pointer

const PREVENTED_CODES = new Set([
  'Tab',
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const KEY_LABELS = {
  Space: 'Space',
  Tab: 'Tab',
  Enter: 'Enter',
  Escape: 'Esc',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
};

export function keyLabel(code) {
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return code.slice(6);
  return code;
}

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false },

    consumePressed(code) {
      if (!this.pressed.has(code)) return false;
      this.pressed.delete(code);
      return true;
    },

    wasPressed(code) {
      return this.pressed.has(code);
    },

    endFrame() {
      this.pressed.clear();
      this.mouse.clicked = false;
    },

    axis() {
      let x = 0;
      let y = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const scale = 1 / Math.sqrt(2);
        x *= scale;
        y *= scale;
      }
      return { x, y };
    },

    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('click', onClick);
      this.keys.clear();
      this.pressed.clear();
      this.mouse.down = false;
      this.mouse.clicked = false;
    },
  };

  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    input.mouse.x = (event.clientX - rect.left) * scaleX;
    input.mouse.y = (event.clientY - rect.top) * scaleY;
  }

  function onKeyDown(event) {
    if (PREVENTED_CODES.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(event.code);
    input.pressed.add(event.code);
  }

  function onKeyUp(event) {
    input.keys.delete(event.code);
  }

  function onBlur() {
    input.keys.clear();
    input.pressed.clear();
    input.mouse.down = false;
  }

  function onMouseMove(event) {
    updateMouse(event);
  }

  function onMouseDown(event) {
    updateMouse(event);
    input.mouse.down = true;
  }

  function onMouseUp(event) {
    updateMouse(event);
    input.mouse.down = false;
  }

  function onClick(event) {
    updateMouse(event);
    input.mouse.clicked = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('click', onClick);

  return input;
}
