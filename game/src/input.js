// Ember Ridge Grand Prix — keyboard and mouse input.
// One clear job: turn keys and clicks into a single input state.
export function createInput() {
  const keys = new Set();
  const state = {
    up: false, down: false, left: false, right: false,
    drift: false, boost: false,
    mouseX: 0, mouseY: 0, clicked: false, clickX: 0, clickY: 0,
  };
  const held = new Set();

  function refresh() {
    state.up = keys.has('ArrowUp') || keys.has('KeyW');
    state.down = keys.has('ArrowDown') || keys.has('KeyS');
    state.left = keys.has('ArrowLeft') || keys.has('KeyA');
    state.right = keys.has('ArrowRight') || keys.has('KeyD');
    state.drift = keys.has('Space');
    state.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  // onAction fires for one-shot keys: pause, restart, mute, menu confirms.
  return {
    state,
    attach(onAction) {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        if (e.repeat) return;
        keys.add(e.code);
        refresh();
        if (onAction) onAction(e.code);
      });
      window.addEventListener('keyup', (e) => { keys.delete(e.code); refresh(); });
      window.addEventListener('blur', () => { keys.clear(); refresh(); });
      const canvas = document.getElementById('game');
      canvas.addEventListener('mousemove', (e) => {
        const r = canvas.getBoundingClientRect();
        state.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
        state.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
      });
      canvas.addEventListener('mousedown', (e) => {
        const r = canvas.getBoundingClientRect();
        state.clickX = (e.clientX - r.left) * (canvas.width / r.width);
        state.clickY = (e.clientY - r.top) * (canvas.height / r.height);
        state.clicked = true;
      });
    },
    consumeClick() {
      const c = state.clicked;
      state.clicked = false;
      return c;
    },
    isDown(code) { return keys.has(code); },
    held,
  };
}
