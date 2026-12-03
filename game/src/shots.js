// The screenshot scenes behind ?shot=title|chart|survey|over. Each one plays the real rules
// forward from a fresh sector with a simple autopilot (turn toward the target, burn, brake on
// approach, hold station to survey), so every frame is what a short real run looks like and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Turn the nose toward (x, y) and burn; brake when close and slow enough to hold station. */
function pilot(state, x, y, hold, standoff) {
  const ship = state.ship;
  const dx = x - ship.x;
  const dy = y - ship.y;
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const distance = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (hold && distance < (standoff || 54)) return { thrust: false, brake: true, turn: Math.max(-1, Math.min(1, diff * 3)) };
  const brake = distance < (standoff || 54) + 60 && speed > 55;
  return { thrust: !brake, brake, turn: Math.max(-1, Math.min(1, diff * 2.4)) };
}

function fly(world, seconds, aim) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const command = aim ? pilot(world.state, aim.x, aim.y, false) : { thrust: false, brake: false, turn: 0 };
    world.step(STEP, { ...command, dock: false });
  }
}

/** Fly to a contact and chart it; survey it when asked. */
function visit(world, contact, survey) {
  const state = world.state;
  if (state.docked) world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
  const standoff = contact.radius + 30;
  for (let i = 0; i < 900 && Math.hypot(state.ship.x - contact.x, state.ship.y - contact.y) > standoff; i += 1) {
    world.step(STEP, { ...pilot(state, contact.x, contact.y, false, standoff), dock: false });
  }
  if (survey) {
    for (let i = 0; i < 300 && !contact.surveyed; i += 1) {
      world.step(STEP, { ...pilot(state, contact.x, contact.y, true, standoff), dock: false });
    }
  }
  return contact;
}

/** Hold beside a contact for `seconds` so the survey arc is part-filled when the frame is taken. */
function holdPartial(world, contact, seconds) {
  const standoff = contact.radius + 30;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, { ...pilot(world.state, contact.x, contact.y, true, standoff), dock: false });
}

/** Park the ship at a bearing and range from a contact, nose pointed at it, for a clean frame. */
function park(world, contact, bearing, standoff) {
  const ship = world.state.ship;
  ship.x = contact.x + Math.cos(bearing) * standoff;
  ship.y = contact.y + Math.sin(bearing) * standoff;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = bearing + Math.PI;
}

/**
 * Set `world` to the named scene and return the screen to draw, the best score and any contact to
 * show hovered. Every scene runs the real step() so the frame is a genuine game state.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  const contacts = state.contacts.filter((c) => c.type !== 'station');
  const ice = contacts[0];
  const rock = contacts[1];
  const ocean = contacts[2];
  const giant = contacts[3];
  const derelict = contacts[4];
  const comet = contacts[5];
  const lava = contacts[6];
  const beacon = contacts[7];
  const anomaly = contacts[8];

  if (name === 'title') {
    // The chart itself is the title's backdrop, with a scan pulse rolling out from the station.
    world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
    visit(world, ice, true);
    visit(world, rock, true);
    visit(world, ocean, true);
    world.setTarget(anomaly);
    // Park in the open right of the title panel, nose toward the far ring, and ping.
    const ship = state.ship;
    ship.x = 812;
    ship.y = 330;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -0.42;
    world.fireScan();
    for (let i = 0; i < 26; i += 1) world.step(STEP, { thrust: true, brake: false, turn: 0, dock: false });
    return { screen: SCREEN_TITLE, best: 0, hover: null };
  }

  if (name === 'chart') {
    // The cover: four worlds read (one a derelict, so credits are on the board), the cutter in
    // open space with a target line out to the far ring, and a scan pulse still expanding.
    world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
    visit(world, ice, true);
    visit(world, rock, true);
    visit(world, derelict, true);
    // Park between the middle and far rings, then ping: the pulse charts the far worlds.
    const ship = state.ship;
    ship.x = 556;
    ship.y = 316;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -0.66;
    world.setTarget(lava);
    world.fireScan();
    for (let i = 0; i < 34; i += 1) world.step(STEP, { thrust: true, brake: false, turn: 0, dock: false });
    return { screen: SCREEN_PLAY, best: 0, hover: giant };
  }

  if (name === 'survey') {
    // Deep in the far ring: three worlds read, the volcanic world mid-survey with its arc filling.
    world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
    visit(world, ice, true);
    visit(world, derelict, true);
    visit(world, ocean, true);
    visit(world, comet, true);
    world.setTarget(lava);
    fly(world, 3.0, lava);
    park(world, lava, -2.75, lava.radius + 92);
    world.fireScan();
    holdPartial(world, lava, 1.5);
    return { screen: SCREEN_PLAY, best: 0, hover: lava };
  }

  // 'over': a finished run — five surveys, then home to bank the samples and file the chart.
  world.step(STEP, { thrust: false, brake: false, turn: 0, dock: true });
  visit(world, ice, true);
  visit(world, rock, true);
  visit(world, derelict, true);
  visit(world, ocean, true);
  visit(world, comet, true);
  visit(world, beacon, true);
  world.setTarget(null);
  for (let i = 0; i < 1200 && !state.docked; i += 1) {
    world.step(STEP, { ...pilot(state, 126, 372, false, 40), dock: false });
  }
  const score = world.score();
  world.fileChart();
  return { screen: SCREEN_OVER, best: score, hover: null };
}
