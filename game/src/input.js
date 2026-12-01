// Emberfall Isle — keyboard and mouse. WASD or arrows to walk, E to gather,
// C for the crafting menu, 1–4 to craft, F to eat a berry, G to eat meat,
// T to light the torch, click to strike. Nothing else is needed to play.
export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, worldX: 0, worldY: 0 },
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) input.mouse.clicked = true;
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
}

// Keys pressed since the last frame; call once per frame after reading.
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

export function wasPressed(input, code) {
  return input.pressed.has(code);
}
