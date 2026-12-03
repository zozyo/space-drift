// The screenshot scenes behind ?shot=title|chart|survey|over. Each one plays the real rules
// forward from a fresh sector with a simple autopilot (turn toward the target, burn, brake on
// approach, hold station to survey), so every frame is what a short real run looks like and the
// same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Turn the nose toward (x, y) and burn; brake when close and slow enough to hold station. */
function pilot(state, x, y, hold) {
  const ship = state.ship;
  const dx = x - ship.x;
  const dy = y - ship.y;
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const distance = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (hold && distance < 58) return { thrust: false, brake: true, turn: Math.max(-1, Math.min(1, diff * 3)) };
  const brake = distance < 90 && speed > 70;
  return { thrust: !brake, brake, turn: Math.max(-1, Math.min(1, diff * 2.2)) };
}

function fly(world, seconds, aim) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const command = aim ? pilot(world.state, aim.x, aim.y, false) : { thrust: false, brake: false, turn: 0 };
    world.step(STEP, { ...command, dock: false });
  }
}

function hold(world, seconds, aim) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, { ...pilot(world.state, aim.x, aim.y, true), dock: false });
}

/** Fly at a contact, chart it, and survey it if asked; returns the contact. */
function visit(world, contact, survey) {
  const state = world.state;
  // launch if still docked
  if (state.docked) world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
  for (let i = 0; i < 900 && Math.hypot(state.ship.x - contact.x, state.ship.y - contact.y) > contact.radius + 30; i += 1) {
    world.step(STEP, { ...pilot(state, contact.x, contact.y, false), dock: false });
  }
  if (survey) {
    for (let i = 0; i < 260 && !contact.surveyed; i += 1) {
      world.step(STEP, { ...pilot(state, contact.x, contact.y, true), dock: false });
    }
  }
  return contact;
}

/**
 * Set `world` to the named scene and return the screen to draw, the best score and any contact to
 * show hovered. Every scene runs the real step() so the frame is a genuine game state.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  const contacts = state.contacts.filter((c) => c.type !== 'station');
  const near = contacts[0];
  const mid = contacts[3];
  const far = contacts[6];

  if (name === 'title') {
    // The chart itself is the title's backdrop: a scan pulse rolling out from the station.
    world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
    fly(world, 1.0, near);
    world.fireScan();
    fly(world, 0.5, near);
    return { screen: SCREEN_TITLE, best: 0, hover: null };
  }

  if (name === 'chart') {
    // The cover: out among the middle ring, a scan in flight, two worlds already read.
    world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
    visit(world, near, true);
    const second = contacts[2];
    world.setTarget(second);
    fly(world, 3.2, second);
    world.fireScan();
    fly(world, 0.55, second);
    return { screen: SCREEN_PLAY, best: 0, hover: second };
  }

  if (name === 'survey') {
    // Mid-survey on a far, rich world: the arc filling, the log carrying the approach.
    world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
    visit(world, near, true);
    visit(world, mid, false);
    world.setTarget(far);
    fly(world, 5.4, far);
    world.fireScan();
    fly(world, 0.7, far);
    // hold inside survey range long enough to show a partial arc
    const before = state.surveyed;
    for (let i = 0; i < 130 && state.surveyed === before; i += 1) {
      world.step(STEP, { ...pilot(state, far.x, far.y, true), dock: false });
    }
    return { screen: SCREEN_PLAY, best: 0, hover: far };
  }

  // 'over': a finished run — three surveys, then home to bank them and file the chart.
  world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
  visit(world, near, true);
  visit(world, contacts[1], true);
  visit(world, mid, true);
  visit(world, contacts[4], false);
  for (let i = 0; i < 900 && !state.docked; i += 1) {
    world.step(STEP, { ...pilot(state, 126, 372, true), dock: false });
  }
  world.endRun('dock');
  return { screen: SCREEN_OVER, best: 0, hover: null };
}
