// Keyboard + mouse for Emberwild. One small object is read every frame:
// where the player wants to walk, whether they are working, attacking,
// eating, or pressing a craft key. The world never touches the DOM.
export const ACTION_WORK = 'work';
export const ACTION_ATTACK = 'attack';
export const ACTION_EAT = 'eat';

/** Attach listeners to a canvas and return the live input state. */
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    mx: 0,
    my: 0,
    work: false,
    attack: false,
    eat: false,
    craft: null,
    // Mouse position in canvas pixels, for the aim cursor.
    mouseX: 0,
    mouseY: 0,
  };

  const updateMove = () => {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    state.mx = x;
    state.my = y;
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Digit1') state.craft = '1';
    if (event.code === 'Digit2') state.craft = '2';
    if (event.code === 'Digit3') state.craft = '3';
    if (event.code === 'Digit4') state.craft = '4';
    if (event.code === 'KeyQ') state.eat = true;
    if (event.code === 'Space') {
      state.attack = true;
      event.preventDefault();
    }
    updateMove();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') state.attack = false;
    updateMove();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    state.work = false;
    state.attack = false;
    updateMove();
  });

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = event.clientX - rect.left;
    state.mouseY = event.clientY - rect.top;
    // Left button gathers, right button attacks — both are the same swing
    // up close, so either does the job the player meant.
    state.work = true;
    state.attack = true;
  });
  window.addEventListener('mouseup', () => {
    state.work = false;
    state.attack = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = event.clientX - rect.left;
    state.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    state,
    /** The craft key pressed since the last frame (or null), consumed once. */
    takeCraft() {
      const key = state.craft;
      state.craft = null;
      return key;
    },
    /** The eat key pressed since the last frame (or false), consumed once. */
    takeEat() {
      const eat = state.eat;
      state.eat = false;
      return eat;
    },
  };
}
