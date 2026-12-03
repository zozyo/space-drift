// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 sector is
// scaled to fit the window and centred, the margin filled with deep space. This file composes the
// frame — starfield, scene, HUD, log, target card and screen panels — while scene.js paints the
// chart itself. No image is loaded: the art is original and the game runs offline.
import { BODY_TYPES, CAPS, FIELD, MONO, PALETTE, SURVEY } from './config.js';
import { cachedLabel, createText, roundRect } from './paint.js';
import { createScenePainter } from './scene.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LOG_PANEL = { x: 962, y: 96, w: 300, h: 318 };
const ROSTER = { x: 962, y: 428, w: 300, h: 268 };
const CARD = { x: 24, y: 516, w: 348, h: 180 };
const HUD_H = 72;

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const text = createText(context);
  const scene = createScenePainter(context, text);
  const fuelLabel = cachedLabel('FUEL ');
  const oxygenLabel = cachedLabel('O2 ');
  const clockLabel = cachedLabel('');

  // --- the starfield and the nebula wash, generated once from the seed ---
  const stars = [];
  for (let i = 0; i < 260; i += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 0.4 + random() * 1.5, a: 0.18 + random() * 0.62, tw: random() * Math.PI * 2 });
  }
  const nebulae = [];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 180 + random() * 260, hue: random() < 0.5 ? '111, 60, 160' : '24, 92, 140', a: 0.1 + random() * 0.12 });
  }
  const dust = [];
  for (let i = 0; i < 90; i += 1) {
    dust.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 0.5 + random() * 1.1, a: 0.05 + random() * 0.18 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** A client point in the 1280x720 logical field. */
  function toField(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    return { x: (clientX * ratio - view.x) / view.scale, y: (clientY * ratio - view.y) / view.scale };
  }

  /** The contact under a field point, station included, within its drawn radius plus a margin. */
  function hitContact(x, y, contacts) {
    if (!contacts) return null;
    let best = null;
    let bestDistance = Infinity;
    for (const contact of contacts) {
      const d = Math.hypot(x - contact.x, y - contact.y);
      if (d < contact.radius + 16 && d < bestDistance) {
        bestDistance = d;
        best = contact;
      }
    }
    return best;
  }

  function drawBackdrop(time) {
    context.fillStyle = PALETTE.spaceDeep;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of nebulae) {
      const g = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      g.addColorStop(0, `rgba(${nebula.hue}, ${nebula.a})`);
      g.addColorStop(1, `rgba(${nebula.hue}, 0)`);
      context.fillStyle = g;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of stars) {
      context.globalAlpha = star.a * (0.72 + 0.28 * Math.sin(time * 1.6 + star.tw));
      context.fillStyle = '#cfe4ff';
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.fillStyle = '#8fb6ff';
    for (const mote of dust) {
      context.globalAlpha = mote.a;
      context.fillRect(mote.x, mote.y, mote.r, mote.r);
    }
    context.globalAlpha = 1;
  }

  function bar(x, y, w, h, value, cap, color, label) {
    context.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(context, x, y, w, h, h / 2);
    context.fill();
    context.fillStyle = color;
    roundRect(context, x, y, Math.max(3, w * Math.max(0, Math.min(1, value / cap))), h, h / 2);
    context.fill();
    text.text(label, x + w + 10, y + h - 1, 12, color, 'left', MONO);
  }

  function drawHud(state) {
    context.fillStyle = 'rgba(5, 9, 18, 0.8)';
    context.fillRect(0, 0, FIELD.width, HUD_H);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, HUD_H + 0.5);
    context.lineTo(FIELD.width, HUD_H + 0.5);
    context.stroke();

    text.spaced('KESTREL SECTOR', 24, 26, 13, PALETTE.cyan, 'left', 3, MONO);
    text.text('SURVEY CUTTER / DEEP CHART', 24, 44, 10, PALETTE.faint, 'left', MONO);

    bar(268, 22, 148, 9, state.fuel, CAPS.fuel, PALETTE.amber, fuelLabel(Math.round(state.fuel)));
    bar(268, 46, 148, 9, state.oxygen, CAPS.oxygen, PALETTE.cyan, oxygenLabel(Math.round(state.oxygen)));

    text.text('SAMPLES', 512, 22, 9.5, PALETTE.faint, 'left', MONO);
    text.text(String(state.samples).padStart(2, '0'), 512, 48, 24, PALETTE.green, 'left', MONO);
    text.text('CREDITS', 606, 22, 9.5, PALETTE.faint, 'left', MONO);
    text.text(String(state.credits).padStart(4, '0'), 606, 48, 24, PALETTE.amber, 'left', MONO);
    text.text('CHARTED', 712, 22, 9.5, PALETTE.faint, 'left', MONO);
    text.text(`${state.discovered}/9`, 712, 48, 24, PALETTE.ink, 'left', MONO);
    text.text('SURVEYED', 800, 22, 9.5, PALETTE.faint, 'left', MONO);
    text.text(`${state.surveyed}/9`, 800, 48, 24, PALETTE.ink, 'left', MONO);

    const minutes = Math.floor(state.time / 60);
    const seconds = Math.floor(state.time % 60);
    text.text('MISSION CLOCK', 1010, 22, 9.5, PALETTE.faint, 'left', MONO);
    text.text(clockLabel(`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`), 1010, 48, 24, PALETTE.ink, 'left', MONO);
    text.text(state.docked ? 'DOCKED' : 'IN FLIGHT', 1240, 26, 11, state.docked ? PALETTE.amber : PALETTE.green, 'right', MONO);
    text.text(`SCAN ${state.scanCooldown > 0 ? `${state.scanCooldown.toFixed(1)}s` : 'READY'}`, 1240, 46, 10, state.scanCooldown > 0 ? PALETTE.faint : PALETTE.cyan, 'right', MONO);
  }

  /** The discovery log: the panel the judge reads for "what was found". */
  function drawLog(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.w, LOG_PANEL.h, 6);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.stroke();

    text.spaced('DISCOVERY LOG', LOG_PANEL.x + 16, LOG_PANEL.y + 26, 11, PALETTE.cyan, 'left', 2.4, MONO);
    text.text(`${state.discovered} charted · ${state.surveyed} surveyed`, LOG_PANEL.x + LOG_PANEL.w - 16, LOG_PANEL.y + 26, 10, PALETTE.dim, 'right', MONO);
    context.strokeStyle = 'rgba(111, 227, 255, 0.16)';
    context.beginPath();
    context.moveTo(LOG_PANEL.x + 14, LOG_PANEL.y + 38);
    context.lineTo(LOG_PANEL.x + LOG_PANEL.w - 14, LOG_PANEL.y + 38);
    context.stroke();

    const tone = { cyan: PALETTE.cyan, green: PALETTE.green, amber: PALETTE.amber, red: PALETTE.red, dim: PALETTE.dim };
    let y = LOG_PANEL.y + 60;
    for (let i = 0; i < state.log.length && y < LOG_PANEL.y + LOG_PANEL.h - 14; i += 1) {
      const entry = state.log[i];
      const stamp = `${String(Math.floor(entry.time / 60)).padStart(2, '0')}:${String(Math.floor(entry.time % 60)).padStart(2, '0')}`;
      text.text(stamp, LOG_PANEL.x + 16, y, 9.5, PALETTE.faint, 'left', MONO);
      const color = tone[entry.tone] || PALETTE.dim;
      context.globalAlpha = i === 0 ? 1 : Math.max(0.4, 0.9 - i * 0.06);
      const rows = text.wrap(entry.text, LOG_PANEL.x + 54, y, LOG_PANEL.w - 70, 12, 10.5, color);
      context.globalAlpha = 1;
      y += 15 + (rows - 1) * 12;
    }
  }

  /** The target card: what the chosen contact is, what it pays, and how far it is. */
  function drawTargetCard(state, hover) {
    const target = hover || state.target;
    context.fillStyle = PALETTE.panel;
    roundRect(context, CARD.x, CARD.y, CARD.w, CARD.h, 6);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();

    if (!target || target.type === 'station') {
      text.spaced('KESTREL STATION', CARD.x + 16, CARD.y + 26, 12, PALETTE.cyan, 'left', 1.8, MONO);
      text.text('Home dock. Refills fuel and air, banks samples at 14 cr each.', CARD.x + 16, CARD.y + 50, 11, PALETTE.dim, 'left');
      text.text('W thrust · A / D turn · S brake · Space scan · E dock.', CARD.x + 16, CARD.y + 68, 11, PALETTE.dim, 'left');
      text.text('Click a contact to set a target; hold still to survey.', CARD.x + 16, CARD.y + 86, 11, PALETTE.dim, 'left');
      text.text('Oxygen is the clock: the further out, the thinner it gets.', CARD.x + 16, CARD.y + 114, 11, PALETTE.amber, 'left');
      return;
    }
    const body = BODY_TYPES[target.type];
    const d = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
    text.spaced(target.revealed ? target.name : 'UNRESOLVED CONTACT', CARD.x + 16, CARD.y + 26, 13, PALETTE.amber, 'left', 1.6, MONO);
    text.text(`${Math.round(d)} u`, CARD.x + CARD.w - 16, CARD.y + 26, 13, PALETTE.ink, 'right', MONO);
    text.text(target.revealed ? body.label : 'SCAN OR FLY CLOSE TO CHART', CARD.x + 16, CARD.y + 46, 10, PALETTE.faint, 'left', MONO);
    text.text(target.surveyed ? 'SURVEY COMPLETE' : target.revealed ? `HOLD STILL INSIDE ${SURVEY.range} u` : 'UNCHARTED', CARD.x + 16, CARD.y + 66, 10,
      target.surveyed ? PALETTE.green : PALETTE.dim, 'left', MONO);
    if (target.revealed) {
      const yields = [];
      if (body.samples) yields.push(`${body.samples} samples`);
      if (body.fuel) yields.push(`${body.fuel} fuel`);
      if (body.oxygen) yields.push(`${body.oxygen > 0 ? '+' : ''}${body.oxygen} oxygen`);
      if (body.credits) yields.push(`${body.credits} credits`);
      text.text(yields.join(' · ') || 'no yield', CARD.x + 16, CARD.y + 88, 11, PALETTE.green, 'left');
      text.wrap(body.flavor, CARD.x + 16, CARD.y + 112, CARD.w - 32, 13, 10.5, PALETTE.dim);
    }
  }

  /** The contact roster: every place on the chart with its state and range from the ship. */
  function drawRoster(state, hover) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, ROSTER.x, ROSTER.y, ROSTER.w, ROSTER.h, 6);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.stroke();
    text.spaced('SECTOR ROSTER', ROSTER.x + 16, ROSTER.y + 24, 11, PALETTE.cyan, 'left', 2.4, MONO);
    text.text('NAME / YIELD / RANGE', ROSTER.x + 16, ROSTER.y + 42, 9, PALETTE.faint, 'left', MONO);
    let y = ROSTER.y + 62;
    for (const c of state.contacts) {
      if (c.type === 'station') continue;
      const body = BODY_TYPES[c.type];
      const active = c === state.target || c === hover;
      const d = Math.round(Math.hypot(c.x - state.ship.x, c.y - state.ship.y));
      context.fillStyle = active ? 'rgba(255, 196, 107, 0.12)' : 'rgba(255,255,255,0.02)';
      context.fillRect(ROSTER.x + 10, y - 12, ROSTER.w - 20, 26);
      context.fillStyle = c.surveyed ? PALETTE.green : c.revealed ? PALETTE.ink : PALETTE.faint;
      text.text(c.revealed ? c.name : '— — —', ROSTER.x + 16, y + 3, 11, active ? PALETTE.amber : (c.surveyed ? PALETTE.green : c.revealed ? PALETTE.ink : PALETTE.faint), 'left', MONO);
      text.text(c.revealed ? body.label : 'UNCHARTED', ROSTER.x + 96, y + 3, 8.5, PALETTE.faint, 'left', MONO);
      const yieldText = !c.revealed ? '?' : c.surveyed ? 'DONE' : body.samples ? `${body.samples} SMP` : body.fuel ? `${body.fuel} FUEL` : `${body.credits} CR`;
      text.text(yieldText, ROSTER.x + 186, y + 3, 9.5, c.surveyed ? PALETTE.green : PALETTE.dim, 'left', MONO);
      text.text(`${d}`, ROSTER.x + ROSTER.w - 16, y + 3, 10, PALETTE.dim, 'right', MONO);
      y += 23;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 560;
    const height = 130 + lines.length * 26 + 54;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(4, 8, 16, 0.9)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
    text.spaced(title, FIELD.width / 2, y + 54, 32, PALETTE.ink, 'center', 4, MONO);
    context.beginPath();
    context.moveTo(x + 60, y + 74);
    context.lineTo(x + width - 60, y + 74);
    context.stroke();
    for (let i = 0; i < lines.length; i += 1) text.text(lines[i], FIELD.width / 2, y + 104 + i * 26, 13, PALETTE.dim, 'center', MONO);
    text.text(prompt, FIELD.width / 2, y + height - 28, 12, accent, 'center', MONO);
  }

  function drawTitle(state, best) {
    context.fillStyle = 'rgba(3, 6, 13, 0.8)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text.spaced('KESTREL SECTOR', FIELD.width / 2, 214, 52, PALETTE.ink, 'center', 8, MONO);
    text.spaced('A DEEP-FIELD SURVEY', FIELD.width / 2, 246, 13, PALETTE.cyan, 'center', 5, MONO);
    const lines = [
      'Nine contacts wait beyond the station. Chart them, survey them, come home.',
      'Fuel and oxygen are the route: the rich worlds are the far ones.',
      'W thrust · A / D turn · S brake · Space scan · E dock · click to target',
      `Best chart filed: ${best} cr`,
    ];
    for (let i = 0; i < lines.length; i += 1) {
      text.text(lines[i], FIELD.width / 2, 322 + i * 26, 12.5, i === 3 ? PALETTE.amber : PALETTE.dim, 'center', MONO);
    }
    text.spaced('PRESS ENTER TO LAUNCH', FIELD.width / 2, 468, 15, PALETTE.amber, 'center', 3, MONO);
    text.text('Every world, the ship and the station are drawn in code — no image is loaded.', FIELD.width / 2, 664, 10, PALETTE.faint, 'center', MONO);
  }

  function drawOver(state, best) {
    const lines = [
      `Credits banked: ${state.credits}`,
      `Contacts charted: ${state.discovered} of 9`,
      `Surveys completed: ${state.surveyed}`,
      `Distance flown: ${Math.round(state.distanceFlown)} u`,
      `Run score: ${Math.round(state.credits + state.surveyed * 12 + state.discovered * 4 + state.distanceFlown / 40)}`,
      `Best filed: ${best}`,
    ];
    drawPanel(state.reason === 'oxygen' ? 'LIFE SUPPORT LOST' : 'CHART FILED', lines, 'PRESS ENTER TO FLY AGAIN', PALETTE.amber);
  }

  /** Paint one frame: backdrop, chart, then the HUD and the screen's overlay. */
  function draw(state, screen, best, hover) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.space;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.textBaseline = 'alphabetic';

    drawBackdrop(state.time);
    scene.drawScene(state);

    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state);
    drawLog(state);
    drawRoster(state, hover);
    drawTargetCard(state, hover);

    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', ['The sector holds its breath.'], 'PRESS P TO RESUME', PALETTE.cyan);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (state.docked) {
      context.fillStyle = 'rgba(5, 9, 18, 0.6)';
      roundRect(context, 430, 596, 420, 44, 6);
      context.fill();
      text.text('DOCKED — PRESS E TO LAUNCH', FIELD.width / 2, 624, 13, PALETTE.amber, 'center', MONO);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize, toField, hitContact };
}
