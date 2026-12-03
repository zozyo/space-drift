// Keyboard and mouse input. Held keys give the ship a continuous command (thrust, turn, brake);
// one-shot presses (scan, dock, confirm, pause) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice. The pointer hovers
// and clicks contacts on the chart to set a navigation target.
export const ACTION_CONFIRM = 1;
export const ACTION_SCAN = 2;
export const ACTION_DOCK = 4;
export const ACTION_PAUSE = 8;
export const ACTION_FILE = 16;
export const ACTION_CYCLE = 32;

const THRUST = new Set(['KeyW', 'ArrowUp']);
const BRAKE = new Set(['KeyS', 'ArrowDown']);
const LEFT = new Set(['KeyA', 'ArrowLeft']);
const RIGHT = new Set(['KeyD', 'ArrowRight']);
const CONFIRM = new Set(['Space', 'Enter']);
const DOCK = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);
const FILE = new Set(['KeyF']);
const CYCLE = new Set(['Tab', 'KeyQ']);

/**
 * `toField` maps a pointer event's client coordinates into the 1280x720 logical field, and
 * `hitContact` returns the contact under a field point (or null); both come from the renderer so
 * the input layer never needs to know the canvas scale.
 */
export function createInput(target, toField, hitContact) {
  let thrust = false;
  let brake = false;
  let left = false;
  let right = false;
  let actions = 0;
  const pointer = { x: -999, y: -999, inside: false, hover: null };

  window.addEventListener('keydown', (event) => {
    if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= event.code === 'Space' ? ACTION_SCAN : ACTION_CONFIRM;
    } else if (DOCK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DOCK;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (FILE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_FILE;
    } else if (CYCLE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CYCLE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    thrust = false;
    brake = false;
    left = false;
    right = false;
  });

  target.addEventListener('pointermove', (event) => {
    const point = toField(event.clientX, event.clientY);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
    pointer.hover = hitContact(point.x, point.y);
    target.style.cursor = pointer.hover ? 'pointer' : 'crosshair';
  });
  target.addEventListener('pointerleave', () => {
    pointer.inside = false;
    pointer.hover = null;
  });
  target.addEventListener('pointerdown', (event) => {
    const point = toField(event.clientX, event.clientY);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
    pointer.hover = hitContact(point.x, point.y);
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The held command this frame: thrust, brake and turn in -1..1. */
    command() {
      return { thrust, brake, turn: (right ? 1 : 0) - (left ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The pointer's field position and whatever contact it is over, for hover and click target. */
    pointer,
    clearHover() {
      pointer.hover = null;
    },
  };
}
