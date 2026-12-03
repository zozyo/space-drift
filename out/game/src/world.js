// The sector's rules and state, with no drawing and no browser in it: the ship's momentum, the
// contacts worth reaching, the scan pulse, the survey timer, docking, life support and the
// discovery log. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound.
import {
  BODY_TYPES, CAPS, DOCK, FIELD, NAME_POOL, OXYGEN_DRAIN, SCAN, SECTOR, SHIP, START, STATION, SURVEY,
} from './config.js';
import { between } from './random.js';

export const EVENT_LOG = 1;
export const EVENT_SCAN = 2;
export const EVENT_DISCOVER = 4;
export const EVENT_DOCK = 8;
export const EVENT_OVER = 16;
export const EVENT_ALERT = 32;

/** How close a contact must be to be charted without a scan pulse. */
const PROXIMITY_REVEAL = 132;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const ship = { x: STATION.x + 54, y: STATION.y, vx: 0, vy: 0, angle: -0.12, thrusting: false };
  const state = {
    ship,
    contacts: [],
    log: [],
    fuel: START.fuel,
    oxygen: START.oxygen,
    samples: START.samples,
    credits: START.credits,
    time: 0,
    docked: true,
    dockLock: 1.2,
    over: false,
    reason: '',
    target: null,
    scan: { active: false, x: 0, y: 0, r: 0 },
    scanCooldown: 0,
    survey: { contact: null, progress: 0 },
    discovered: 0,
    surveyed: 0,
    distanceFlown: 0,
    best: 0,
    logSeq: 0,
    trail: [],
  };

  const names = [];
  const takeName = () => {
    if (names.length === 0) names.push(...shuffleNames());
    return names.pop();
  };

  function shuffleNames() {
    const pool = [...NAME_POOL];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool;
  }

  function addLog(text, tone) {
    state.logSeq += 1;
    state.log.unshift({ id: state.logSeq, text, tone: tone || 'dim', time: state.time });
    if (state.log.length > 40) state.log.length = 40;
  }

  /**
   * Lay out the nine contacts in three rings around the station, each ring further and richer
   * than the last. Positions are hand-placed slots with a seeded jitter, so the chart always
   * reads as a composition and never stacks two bodies on top of each other.
   */
  function buildSector() {
    state.contacts.length = 0;
    const slots = [
      [[322, 176], [300, 468], [452, 300]],
      [[604, 150], [640, 400], [520, 580]],
      [[806, 196], [866, 452], [688, 606]],
    ];
    let id = 0;
    for (let ring = 0; ring < SECTOR.rings.length; ring += 1) {
      const spec = SECTOR.rings[ring];
      for (let index = 0; index < spec.count; index += 1) {
        const type = spec.types[index % spec.types.length];
        const body = BODY_TYPES[type];
        const slot = slots[ring][index];
        const box = SECTOR.box;
        state.contacts.push({
          id,
          type,
          name: takeName(),
          x: Math.min(box.right - body.radius, Math.max(box.left + body.radius, slot[0] + between(random, -18, 18))),
          y: Math.min(box.bottom - body.radius - 30, Math.max(box.top + body.radius + 30, slot[1] + between(random, -16, 16))),
          radius: body.radius,
          ring,
          revealed: false,
          surveyed: false,
          spin: between(random, -0.5, 0.5),
          phase: between(random, 0, Math.PI * 2),
          pulse: 0,
        });
        id += 1;
      }
    }
    // The station's own contact is charted from the start.
    state.contacts.push({
      id: 99, type: 'station', name: STATION.name, x: STATION.x, y: STATION.y,
      radius: STATION.radius, ring: -1, revealed: true, surveyed: true, spin: 0, phase: 0, pulse: 0,
    });
  }

  function reset() {
    state.fuel = START.fuel;
    state.oxygen = START.oxygen;
    state.samples = START.samples;
    state.credits = START.credits;
    state.time = 0;
    state.docked = true;
    state.dockLock = 1.2;
    state.over = false;
    state.reason = '';
    state.target = null;
    state.scan.active = false;
    state.scanCooldown = 0;
    state.survey.contact = null;
    state.survey.progress = 0;
    state.discovered = 0;
    state.surveyed = 0;
    state.distanceFlown = 0;
    state.log.length = 0;
    state.logSeq = 0;
    names.length = 0;
    state.trail.length = 0;
    ship.x = STATION.x + 84;
    ship.y = STATION.y - 6;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -0.1;
    buildSector();
    addLog('Kestrel Station: survey cutter released. Nine contacts on the chart, all unread.', 'cyan');
    addLog('Hold W to burn. Space pings the scanner. E docks or launches.', 'dim');
  }

  /** Choose the navigation target under a chart point, or clear it. */
  function setTarget(contact) {
    state.target = contact && contact.type !== 'station' ? contact : null;
    return state.target;
  }

  /** The nearest contact whose surface is within `margin` of (x, y); the station is skipped. */
  function nearestContact(x, y, margin) {
    let best = null;
    let bestGap = margin;
    for (const contact of state.contacts) {
      if (contact.type === 'station') continue;
      const gap = distance(x, y, contact.x, contact.y) - contact.radius;
      if (gap < bestGap) {
        bestGap = gap;
        best = contact;
      }
    }
    return best;
  }

  /** Fire the scan pulse: a ring that resolves every contact it sweeps over. */
  function fireScan() {
    if (state.scanCooldown > 0 || state.fuel < SCAN.fuel || state.over) return false;
    state.fuel = Math.max(0, state.fuel - SCAN.fuel);
    state.scan.active = true;
    state.scan.x = ship.x;
    state.scan.y = ship.y;
    state.scan.r = 0;
    state.scanCooldown = SCAN.cooldown;
    addLog('Scan pulse away. The dark gives up its contacts.', 'cyan');
    return true;
  }

  /** Chart a contact: name it, count it, and let a beacon hand over two more. */
  function reveal(contact) {
    if (contact.revealed) return false;
    contact.revealed = true;
    state.discovered += 1;
    const body = BODY_TYPES[contact.type];
    addLog(`Contact resolved: ${contact.name}, ${body.label.toLowerCase()}.`, 'cyan');
    if (body.reveal) {
      let handed = 0;
      for (const other of state.contacts) {
        if (handed >= body.reveal) break;
        if (!other.revealed && other.type !== 'station') {
          other.revealed = true;
          state.discovered += 1;
          handed += 1;
          addLog(`Beacon chart hands over ${other.name}.`, 'amber');
        }
      }
    }
    return true;
  }

  /** Finish a survey: apply the body's yield and write the discovery to the log. */
  function completeSurvey(contact) {
    const body = BODY_TYPES[contact.type];
    contact.surveyed = true;
    contact.pulse = 1;
    state.surveyed += 1;
    state.samples += body.samples;
    state.fuel = Math.min(CAPS.fuel, state.fuel + body.fuel);
    state.oxygen = Math.max(0, Math.min(CAPS.oxygen, state.oxygen + body.oxygen));
    state.credits += body.credits;
    const gains = [];
    if (body.samples) gains.push(`+${body.samples} sample${body.samples === 1 ? '' : 's'}`);
    if (body.fuel) gains.push(`+${body.fuel} fuel`);
    if (body.oxygen > 0) gains.push(`+${body.oxygen} O2`);
    if (body.oxygen < 0) gains.push(`${body.oxygen} O2`);
    if (body.credits) gains.push(`+${body.credits} cr`);
    addLog(`${contact.name} surveyed. ${gains.join(', ')}.`, 'green');
    addLog(body.flavor, 'dim');
    return EVENT_DISCOVER;
  }

  function dock() {
    state.docked = true;
    ship.vx = 0;
    ship.vy = 0;
    const banked = state.samples * DOCK.sampleValue;
    state.credits += banked;
    state.samples = 0;
    state.fuel = CAPS.fuel;
    state.oxygen = CAPS.oxygen;
    addLog(`Docked at Kestrel. Samples banked for ${banked} credits; tanks and air refilled.`, 'amber');
    return EVENT_DOCK;
  }

  /** File the chart from the dock: the run closes and scores, a fresh one starts on launch. */
  function fileChart() {
    if (!state.docked || state.over) return 0;
    return endRun('dock');
  }

  /** Ask to dock: only honoured inside the station's approach ring. */
  function requestDock() {
    if (state.docked || state.over) return false;
    const gap = distance(ship.x, ship.y, STATION.x, STATION.y) - STATION.radius;
    if (gap > DOCK.range + 26) return false;
    ship.vx *= 0.2;
    ship.vy *= 0.2;
    dock();
    return true;
  }

  function endRun(reason) {
    if (state.over) return 0;
    state.over = true;
    state.reason = reason;
    addLog(reason === 'oxygen' ? 'Life support exhausted. The cutter goes dark.' : 'Chart filed with Kestrel Station. The run is closed.', reason === 'oxygen' ? 'red' : 'amber');
    return EVENT_OVER;
  }

  /** Score a finished run: banked credits, survey work and how far the chart reaches. */
  function score() {
    return Math.round(state.credits + state.surveyed * 12 + state.discovered * 4 + state.distanceFlown / 40);
  }

  /**
   * One fixed step. `input` is { thrust, turn, brake, dock } with turn -1..1. Returns EVENT_* flags.
   * While docked the ship sits still and the clock runs only on launch.
   */
  function step(dt, input) {
    let events = 0;
    if (state.over) return events;
    state.time += dt;
    if (state.scanCooldown > 0) state.scanCooldown = Math.max(0, state.scanCooldown - dt);

    for (const contact of state.contacts) {
      if (contact.pulse > 0) contact.pulse = Math.max(0, contact.pulse - dt * 1.4);
      contact.phase += dt * contact.spin;
    }

    if (state.docked) {
      if (input.dock) {
        state.docked = false;
        state.dockLock = 1.2;
        ship.vx = 52;
        ship.vy = 0;
        addLog('Undocked. The sector is yours; the air is counting.', 'cyan');
        events |= EVENT_LOG;
      }
      return events;
    }

    // --- flight: thrust along the nose, drag, and a hard speed cap ---
    const thrusting = input.thrust && state.fuel > 0;
    ship.thrusting = thrusting;
    if (input.turn) ship.angle += input.turn * SHIP.turn * dt;
    if (thrusting) {
      ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
      if (state.fuel === 0) {
        addLog('Fuel dry. You are on momentum now.', 'red');
        events |= EVENT_ALERT;
      }
    }
    if (input.brake) {
      ship.vx *= 1 - 1.6 * dt;
      ship.vy *= 1 - 1.6 * dt;
    }
    const drag = 1 - SHIP.drag * dt;
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    state.distanceFlown += speed * dt;
    state.trail.push({ x: ship.x, y: ship.y });
    if (state.trail.length > 26) state.trail.shift();

    // The sector edge is a soft wall: bounce with a little loss so the ship never leaves the chart.
    if (ship.x < 26) { ship.x = 26; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > FIELD.width - 26) { ship.x = FIELD.width - 26; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 26) { ship.y = 26; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > FIELD.height - 26) { ship.y = FIELD.height - 26; ship.vy = -Math.abs(ship.vy) * 0.4; }

    // --- life support: the clock that makes a route a decision ---
    state.oxygen = Math.max(0, state.oxygen - OXYGEN_DRAIN * dt - (thrusting ? 0.18 * dt : 0));
    if (state.oxygen <= 0) events |= endRun('oxygen');

    // --- scan pulse: expand, reveal what the ring crosses ---
    if (state.scan.active) {
      state.scan.r += SCAN.speed * dt;
      for (const contact of state.contacts) {
        if (contact.revealed) continue;
        const d = distance(state.scan.x, state.scan.y, contact.x, contact.y);
        if (d <= state.scan.r && d > state.scan.r - SCAN.speed * dt - SCAN.ringWidth) reveal(contact);
      }
      if (state.scan.r > SCAN.radius) state.scan.active = false;
    }

    // --- proximity charting: flying close resolves a contact without a pulse ---
    for (const contact of state.contacts) {
      if (contact.revealed) continue;
      if (distance(ship.x, ship.y, contact.x, contact.y) < PROXIMITY_REVEAL) reveal(contact);
    }

    // --- survey: hold station inside range, slow, until the bar fills ---
    const near = nearestContact(ship.x, ship.y, SURVEY.range);
    const slow = speed < 78;
    if (near && !near.surveyed && near.revealed && slow) {
      if (state.survey.contact !== near) {
        state.survey.contact = near;
        state.survey.progress = 0;
      }
      state.survey.progress += dt / SURVEY.seconds;
      state.fuel = Math.max(0, state.fuel - SURVEY.fuel * dt);
      if (state.survey.progress >= 1) {
        events |= completeSurvey(near);
        state.survey.contact = null;
        state.survey.progress = 0;
      }
    } else if (state.survey.contact) {
      state.survey.contact = null;
      state.survey.progress = 0;
    }

    // --- docking: inside the station's ring and slow enough, once clear of the undock ---
    state.dockLock = Math.max(0, state.dockLock - dt);
    const toStation = distance(ship.x, ship.y, STATION.x, STATION.y) - STATION.radius;
    if (state.dockLock === 0 && toStation < DOCK.range && speed < DOCK.maxSpeed) events |= dock();

    if (state.oxygen <= 0) events |= 0;
    return events;
  }

  reset();
  return { state, reset, step, fireScan, endRun, score, addLog, setTarget, reveal, fileChart, requestDock };
}
