// Sunset Sprint: input — keyboard driving plus mouse clicks on menus and buttons.
// The game never reads the network; this is the only place user input enters.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    clicks: [],
    mouse: { x: 0, y: 0 },
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.key)) e.preventDefault();
    input.keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * 1280;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * 720;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicks.push({
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    });
  });

  return input;
}

// Read the current driving command from the held keys.
export function readDrive(input) {
  const k = input.keys;
  const up = k.has('w') || k.has('arrowup');
  const down = k.has('s') || k.has('arrowdown');
  const left = k.has('a') || k.has('arrowleft');
  const right = k.has('d') || k.has('arrowright');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
  };
}

export function pressed(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

// Take and clear the click queue; returns clicks since the last call.
export function takeClicks(input) {
  const out = input.clicks;
  input.clicks = [];
  return out;
}

export function clickIn(clicks, x, y, w, h) {
  return clicks.some((c) => c.x >= x && c.x <= x + w && c.y >= y && c.y <= y + h);
}
