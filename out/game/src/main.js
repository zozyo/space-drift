// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and run over.
//
// ?seed=N fixes the sector. ?shot=title|chart|survey|over (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DISCOVER, EVENT_DOCK, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_CYCLE, ACTION_DOCK, ACTION_FILE, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed ^ 0x9e3779b9));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best chart then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.hover);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** A read-only peek at the live state, for play-testing from the console. */
function exposeDebug() {
  window.__kestrel = () => ({
    screen: null,
    docked: world.state.docked,
    fuel: Math.round(world.state.fuel),
    oxygen: Math.round(world.state.oxygen),
    samples: world.state.samples,
    credits: world.state.credits,
    discovered: world.state.discovered,
    surveyed: world.state.surveyed,
    ship: { x: Math.round(world.state.ship.x), y: Math.round(world.state.ship.y), speed: Math.round(Math.hypot(world.state.ship.vx, world.state.ship.vy)) },
    log: world.state.log.length,
    over: world.state.over,
  });
}

function runGame() {
  const input = createInput(
    canvas,
    (clientX, clientY) => renderer.toField(clientX, clientY),
    (x, y) => renderer.hitContact(x, y, world.state.contacts),
  );
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let dockPressed = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Survey cutter at Kestrel Station. Press E to launch.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = world.score();
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(`Run over. Score ${score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & (ACTION_CONFIRM | ACTION_DOCK) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_SCAN) world.fireScan();
    if (actions & ACTION_FILE && world.state.docked) {
      world.fileChart();
      announce('Chart filed.');
      return;
    }
    dockPressed = (actions & ACTION_DOCK) !== 0;
    if (dockPressed && !world.state.docked) {
      if (world.requestDock()) {
        dockPressed = false;
        announce('Docked. Tanks refilled, samples banked.');
      }
    }
    if (actions & ACTION_CYCLE) {
      const charted = world.state.contacts.filter((c) => c.type !== 'station');
      const at = charted.indexOf(world.state.target);
      const next = charted[(at + 1) % charted.length];
      world.setTarget(next);
      announce(next.revealed ? `Target set: ${next.name}.` : 'Target set: an unresolved contact.');
    }
    if (actions & ACTION_CONFIRM && input.pointer.inside) {
      const hit = renderer.hitContact(input.pointer.x, input.pointer.y, world.state.contacts);
      if (hit) {
        world.setTarget(hit);
        announce(hit.revealed ? `Target set: ${hit.name}.` : 'Target set: an unresolved contact.');
      }
    }
  }

  function step() {
    const events = world.step(STEP, { ...input.command(), dock: dockPressed });
    dockPressed = false;
    if (events & EVENT_DISCOVER) announce('Survey complete. Discovery logged.');
    if (events & EVENT_DOCK) announce('Docked. Tanks refilled, samples banked.');
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        if (screen === SCREEN_TITLE) world.state.time += STEP;
        else step();
        accumulator -= STEP;
        if (screen === SCREEN_OVER) break;
      }
    } else {
      accumulator = 0;
    }
    if (world.state.over && screen === SCREEN_PLAY) endGame();
    renderer.draw(world.state, screen, best, input.pointer.hover);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  exposeDebug();
  announce('Kestrel Sector. Press Enter to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
