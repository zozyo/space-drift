// The scene painter: backdrop, survey grid, the celestial bodies, the station, the ship with its
// flame and drift trail, the scan ring and the target line. Given the world's state, it paints
// the sector; the HUD and the screen panels are separate files. Every body is drawn from code,
// so the art is original and the game loads no image.
import { BODY_TYPES, FIELD, MONO, PALETTE, SCAN, SHIP, STATION } from './config.js';
import { roundRect } from './paint.js';

export function createScenePainter(context, text) {
  const { spaced } = text;

  function drawGrid() {
    context.save();
    context.strokeStyle = 'rgba(111, 227, 255, 0.05)';
    context.lineWidth = 1;
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.height);
      context.stroke();
    }
    for (let y = 0; y <= FIELD.height; y += 80) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    context.setLineDash([3, 9]);
    context.strokeStyle = 'rgba(111, 227, 255, 0.07)';
    for (const ring of [190, 360, 520]) {
      context.beginPath();
      context.ellipse(STATION.x, STATION.y, ring, ring * 0.72, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.setLineDash([]);
    context.restore();
  }

  function drawGasGiant(c) {
    const r = c.radius;
    context.save();
    context.translate(c.x, c.y);
    context.rotate(-0.24);
    context.strokeStyle = 'rgba(226, 186, 140, 0.42)';
    context.lineWidth = 5;
    context.beginPath();
    context.ellipse(0, 0, r * 1.72, r * 0.42, 0, Math.PI, Math.PI * 2);
    context.stroke();
    const g = context.createRadialGradient(-r * 0.36, -r * 0.36, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#f3c79b');
    g.addColorStop(0.55, BODY_TYPES.gasgiant.color);
    g.addColorStop(1, BODY_TYPES.gasgiant.color2);
    context.fillStyle = g;
    context.beginPath();
    context.arc(0, 0, r, 0, Math.PI * 2);
    context.fill();
    context.save();
    context.beginPath();
    context.arc(0, 0, r, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = 'rgba(120, 64, 40, 0.34)';
    for (let i = -2; i <= 2; i += 1) context.fillRect(-r, i * r * 0.32 - 2.5, r * 2, i % 2 === 0 ? 7 : 5);
    context.fillStyle = 'rgba(255, 236, 210, 0.28)';
    context.beginPath();
    context.ellipse(r * 0.24, -r * 0.12, r * 0.34, r * 0.15, 0.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.strokeStyle = 'rgba(240, 205, 160, 0.5)';
    context.lineWidth = 5;
    context.beginPath();
    context.ellipse(0, 0, r * 1.72, r * 0.42, 0, 0, Math.PI);
    context.stroke();
    context.restore();
  }

  function drawPlanet(c) {
    const body = BODY_TYPES[c.type];
    const r = c.radius;
    const g = context.createRadialGradient(c.x - r * 0.38, c.y - r * 0.42, r * 0.1, c.x, c.y, r);
    g.addColorStop(0, body.color);
    g.addColorStop(0.62, body.color);
    g.addColorStop(1, body.color2);
    context.fillStyle = g;
    context.beginPath();
    context.arc(c.x, c.y, r, 0, Math.PI * 2);
    context.fill();
    context.save();
    context.beginPath();
    context.arc(c.x, c.y, r, 0, Math.PI * 2);
    context.clip();
    const shade = context.createLinearGradient(c.x - r, c.y - r, c.x + r, c.y + r);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.62)');
    context.fillStyle = shade;
    context.fillRect(c.x - r, c.y - r, r * 2, r * 2);
    if (c.type === 'ocean' || c.type === 'ice') {
      context.strokeStyle = 'rgba(255,255,255,0.28)';
      context.lineWidth = 1.4;
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.ellipse(c.x, c.y - r * 0.3 + i * r * 0.32, r * (0.82 - i * 0.1), r * 0.1, 0.16, 0, Math.PI * 2);
        context.stroke();
      }
    }
    if (c.type === 'rock' || c.type === 'lava') {
      context.fillStyle = c.type === 'lava' ? 'rgba(255, 196, 107, 0.85)' : 'rgba(0,0,0,0.24)';
      for (let i = 0; i < 5; i += 1) {
        const a = c.phase + i * 1.7;
        context.beginPath();
        context.arc(c.x + Math.cos(a) * r * 0.42, c.y + Math.sin(a) * r * 0.38, r * (0.18 + (i % 3) * 0.16), 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();
    context.strokeStyle = c.type === 'ice' ? 'rgba(200, 236, 247, 0.5)' : 'rgba(255,255,255,0.14)';
    context.lineWidth = 1.4;
    context.beginPath();
    context.arc(c.x, c.y, r + 1.5, 0, Math.PI * 2);
    context.stroke();
  }

  function drawComet(c) {
    const r = c.radius;
    const tail = 58;
    const angle = 2.5 + Math.sin(c.phase) * 0.08;
    const g = context.createLinearGradient(c.x, c.y, c.x + Math.cos(angle) * tail, c.y + Math.sin(angle) * tail);
    g.addColorStop(0, 'rgba(210, 240, 255, 0.6)');
    g.addColorStop(1, 'rgba(120, 180, 220, 0)');
    context.strokeStyle = g;
    context.lineWidth = 12;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(c.x, c.y);
    context.lineTo(c.x + Math.cos(angle) * tail, c.y + Math.sin(angle) * tail);
    context.stroke();
    context.fillStyle = '#eaf8ff';
    context.beginPath();
    context.arc(c.x, c.y, r * 0.62, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(160, 220, 255, 0.35)';
    context.beginPath();
    context.arc(c.x, c.y, r, 0, Math.PI * 2);
    context.fill();
  }

  function drawDerelict(c) {
    context.save();
    context.translate(c.x, c.y);
    context.rotate(0.5 + Math.sin(c.phase) * 0.05);
    context.fillStyle = '#8b97a9';
    context.fillRect(-c.radius * 0.9, -c.radius * 0.22, c.radius * 1.8, c.radius * 0.44);
    context.fillStyle = '#5c6675';
    context.fillRect(-c.radius * 0.3, -c.radius * 0.62, c.radius * 0.7, c.radius * 0.34);
    context.fillStyle = '#39424f';
    context.fillRect(c.radius * 0.5, -c.radius * 0.34, c.radius * 0.42, c.radius * 0.68);
    context.fillStyle = 'rgba(255, 107, 107, 0.9)';
    context.fillRect(-c.radius * 0.86, -2, 4, 4);
    context.restore();
  }

  function drawBeacon(c, t) {
    const blink = 0.5 + 0.5 * Math.sin(t * 4 + c.phase);
    context.save();
    context.translate(c.x, c.y);
    context.strokeStyle = 'rgba(255, 212, 121, 0.9)';
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(0, -c.radius);
    context.lineTo(0, c.radius);
    context.moveTo(-c.radius * 0.7, c.radius * 0.4);
    context.lineTo(0, -c.radius);
    context.lineTo(c.radius * 0.7, c.radius * 0.4);
    context.stroke();
    context.fillStyle = `rgba(255, 212, 121, ${0.25 + blink * 0.6})`;
    context.beginPath();
    context.arc(0, -c.radius, 3.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawAnomaly(c) {
    context.save();
    context.translate(c.x, c.y);
    context.rotate(c.phase * 0.6);
    for (let i = 0; i < 3; i += 1) {
      context.strokeStyle = `rgba(185, 140, 255, ${0.7 - i * 0.18})`;
      context.lineWidth = 2 - i * 0.4;
      context.beginPath();
      context.ellipse(0, 0, c.radius * (1 - i * 0.22), c.radius * (0.44 - i * 0.08), i * 0.9, 0, Math.PI * 2);
      context.stroke();
    }
    const g = context.createRadialGradient(0, 0, 0, 0, 0, c.radius * 0.6);
    g.addColorStop(0, 'rgba(230, 210, 255, 0.95)');
    g.addColorStop(1, 'rgba(120, 70, 200, 0.2)');
    context.fillStyle = g;
    context.beginPath();
    context.arc(0, 0, c.radius * 0.6, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawStation() {
    context.save();
    context.translate(STATION.x, STATION.y);
    context.strokeStyle = 'rgba(111, 227, 255, 0.9)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, STATION.radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = 'rgba(111, 227, 255, 0.4)';
    context.beginPath();
    context.arc(0, 0, STATION.radius + 9, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = '#9fe8ff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, STATION.radius * 0.62, 0, Math.PI * 2);
    context.stroke();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      context.beginPath();
      context.moveTo(Math.cos(a) * STATION.radius * 0.62, Math.sin(a) * STATION.radius * 0.62);
      context.lineTo(Math.cos(a) * STATION.radius, Math.sin(a) * STATION.radius);
      context.stroke();
    }
    context.fillStyle = '#0d2230';
    context.beginPath();
    context.arc(0, 0, STATION.radius * 0.42, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.arc(0, 0, STATION.radius * 0.2, 0, Math.PI * 2);
    context.fill();
    context.restore();
    spaced(STATION.name, STATION.x, STATION.y + STATION.radius + 20, 10, PALETTE.cyan, 'center', 2, MONO);
    text.text('HOME DOCK', STATION.x, STATION.y + STATION.radius + 33, 8.5, 'rgba(111,227,255,0.55)', 'center', MONO);
  }

  /** One contact: an unresolved blip, or its archetype plus its yield and survey state. */
  function drawContact(c, t, target) {
    if (!c.revealed) {
      // An unresolved contact still shows its silhouette, dimmed: the chart says "something is
      // there" without saying what, which is what makes flying out to it a decision.
      context.save();
      context.globalAlpha = 0.34;
      if (c.type === 'gasgiant') drawGasGiant(c);
      else if (c.type === 'comet') drawComet(c);
      else if (c.type === 'derelict') drawDerelict(c);
      else if (c.type === 'beacon') drawBeacon(c, t);
      else if (c.type === 'anomaly') drawAnomaly(c);
      else drawPlanet(c);
      context.restore();
      context.strokeStyle = 'rgba(143, 160, 189, 0.55)';
      context.setLineDash([2, 4]);
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(c.x, c.y, c.radius + 8, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      const bx = c.x + c.radius + 10;
      const by = c.y - c.radius - 8;
      context.fillStyle = 'rgba(9, 15, 26, 0.95)';
      context.beginPath();
      context.arc(bx, by, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(143, 160, 189, 0.55)';
      context.lineWidth = 1;
      context.stroke();
      text.text('?', bx, by + 4, 11, 'rgba(190, 206, 230, 0.95)', 'center', MONO);
      text.text('UNCHARTED', c.x, c.y + c.radius + 20, 9, 'rgba(143, 160, 189, 0.7)', 'center', MONO);
      return;
    }
    const body = BODY_TYPES[c.type];
    if (c.type === 'gasgiant') drawGasGiant(c);
    else if (c.type === 'comet') drawComet(c);
    else if (c.type === 'derelict') drawDerelict(c);
    else if (c.type === 'beacon') drawBeacon(c, t);
    else if (c.type === 'anomaly') drawAnomaly(c);
    else drawPlanet(c);

    if (c.surveyed) {
      context.strokeStyle = 'rgba(124, 232, 164, 0.75)';
      context.lineWidth = 1.6;
      context.beginPath();
      context.arc(c.x, c.y, c.radius + 7, 0, Math.PI * 2);
      context.stroke();
    } else {
      const pulse = 0.35 + 0.25 * Math.sin(t * 2 + c.phase);
      context.strokeStyle = `rgba(255, 196, 107, ${pulse})`;
      context.setLineDash([4, 6]);
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(c.x, c.y, c.radius + 9, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    if (c.pulse > 0) {
      context.strokeStyle = `rgba(124, 232, 164, ${c.pulse * 0.8})`;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(c.x, c.y, c.radius + (1 - c.pulse) * 46, 0, Math.PI * 2);
      context.stroke();
    }
    if (target === c) {
      const r = c.radius + 15;
      context.strokeStyle = 'rgba(255, 196, 107, 0.85)';
      context.lineWidth = 1.6;
      for (let i = 0; i < 4; i += 1) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        context.beginPath();
        context.arc(c.x, c.y, r, a - 0.34, a + 0.34);
        context.stroke();
      }
    }
    const labelY = c.y + c.radius + 20;
    // A dark plate behind the label keeps names legible over rings and scan pulses.
    const plateW = Math.max(64, c.name.length * 8.4 + 16);
    context.fillStyle = 'rgba(4, 8, 16, 0.74)';
    roundRect(context, c.x - plateW / 2, labelY - 11, plateW, 15, 3);
    context.fill();
    spaced(c.name, c.x, labelY, 11, target === c ? PALETTE.amber : PALETTE.ink, 'center', 1.6, MONO);
    const yields = [];
    if (body.samples) yields.push(`${body.samples} SMP`);
    if (body.fuel) yields.push(`+${body.fuel} FUEL`);
    if (body.oxygen > 0) yields.push(`+${body.oxygen} O2`);
    if (body.oxygen < 0) yields.push(`${body.oxygen} O2`);
    if (body.credits) yields.push(`+${body.credits} CR`);
    const yieldText = c.surveyed ? 'SURVEYED' : yields.join('  ');
    context.fillStyle = 'rgba(4, 8, 16, 0.6)';
    roundRect(context, c.x - Math.max(40, yieldText.length * 2.9), labelY + 4, Math.max(80, yieldText.length * 5.8), 12, 2);
    context.fill();
    text.text(yieldText, c.x, labelY + 13, 9.5, c.surveyed ? PALETTE.green : PALETTE.dim, 'center', MONO);
  }

  function drawShip(ship, trail) {
    for (let i = 0; i < trail.length; i += 1) {
      const p = trail[i];
      context.globalAlpha = (i / trail.length) * 0.3;
      context.fillStyle = PALETTE.cyan;
      context.beginPath();
      context.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 0.7 + Math.random() * 0.5;
      const flame = context.createLinearGradient(-SHIP.length * 0.62, 0, -SHIP.length * 0.62 - 22 * flick, 0);
      flame.addColorStop(0, 'rgba(255, 220, 150, 0.95)');
      flame.addColorStop(0.5, 'rgba(255, 150, 60, 0.7)');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-SHIP.length * 0.62, -5);
      context.lineTo(-SHIP.length * 0.62 - 22 * flick, 0);
      context.lineTo(-SHIP.length * 0.62, 5);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.hull;
    context.beginPath();
    context.moveTo(SHIP.length * 0.62, 0);
    context.lineTo(-SHIP.length * 0.36, -SHIP.width * 0.36);
    context.lineTo(-SHIP.length * 0.5, 0);
    context.lineTo(-SHIP.length * 0.36, SHIP.width * 0.36);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hullDark;
    context.beginPath();
    context.moveTo(-SHIP.length * 0.1, -SHIP.width * 0.3);
    context.lineTo(-SHIP.length * 0.44, -SHIP.width * 0.78);
    context.lineTo(-SHIP.length * 0.52, -SHIP.width * 0.2);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-SHIP.length * 0.1, SHIP.width * 0.3);
    context.lineTo(-SHIP.length * 0.44, SHIP.width * 0.78);
    context.lineTo(-SHIP.length * 0.52, SHIP.width * 0.2);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.ellipse(SHIP.length * 0.16, 0, 5.4, 3.2, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.save();
    context.globalAlpha = ship.thrusting ? 0.5 : 0.22;
    const glow = context.createRadialGradient(ship.x, ship.y, 0, ship.x, ship.y, 30);
    glow.addColorStop(0, 'rgba(111, 227, 255, 0.75)');
    glow.addColorStop(1, 'rgba(111, 227, 255, 0)');
    context.fillStyle = glow;
    context.fillRect(ship.x - 30, ship.y - 30, 60, 60);
    context.restore();
  }

  function drawScan(scan) {
    if (!scan.active) return;
    const fade = Math.max(0, 1 - scan.r / SCAN.radius);
    context.strokeStyle = `rgba(111, 227, 255, ${0.15 + fade * 0.55})`;
    context.lineWidth = 2.4;
    context.beginPath();
    context.arc(scan.x, scan.y, scan.r, 0, Math.PI * 2);
    context.stroke();
    const inner = scan.r - SCAN.ringWidth * 0.3;
    if (inner > 0) {
      context.strokeStyle = `rgba(111, 227, 255, ${Math.max(0, fade) * 0.16})`;
      context.lineWidth = SCAN.ringWidth * 0.6;
      context.beginPath();
      context.arc(scan.x, scan.y, inner, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawTargetLine(state) {
    const target = state.target;
    if (!target || state.docked) return;
    // A short hop needs no guide line: it would only sit on top of the two labels.
    const span = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
    if (span < 150) return;
    context.save();
    context.setLineDash([5, 7]);
    context.strokeStyle = 'rgba(255, 196, 107, 0.34)';
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(state.ship.x, state.ship.y);
    context.lineTo(target.x, target.y);
    context.stroke();
    context.restore();
    const d = span;
    // The readout sits off the line's midpoint, perpendicular, so it clears both labels.
    const mx = state.ship.x + (target.x - state.ship.x) * 0.5;
    const my = state.ship.y + (target.y - state.ship.y) * 0.5;
    const nx = -(target.y - state.ship.y) / (d || 1);
    const ny = (target.x - state.ship.x) / (d || 1);
    const lx = mx + nx * 22;
    const ly = my + ny * 22 + 4;
    context.fillStyle = 'rgba(5, 9, 18, 0.82)';
    roundRect(context, lx - 22, ly - 11, 44, 15, 3);
    context.fill();
    text.text(`${Math.round(d)} u`, lx, ly, 10, 'rgba(255, 196, 107, 0.9)', 'center', MONO);
  }

  function drawSurveyArc(state) {
    const survey = state.survey;
    if (!survey.contact || survey.progress <= 0) return;
    const c = survey.contact;
    context.strokeStyle = 'rgba(124, 232, 164, 0.18)';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(c.x, c.y, c.radius + 34, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = 'rgba(124, 232, 164, 0.95)';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(c.x, c.y, c.radius + 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, survey.progress));
    context.stroke();
    context.fillStyle = 'rgba(4, 8, 16, 0.85)';
    roundRect(context, c.x - 46, c.y - c.radius - 62, 92, 16, 3);
    context.fill();
    text.text(`SURVEYING ${Math.round(survey.progress * 100)}%`, c.x, c.y - c.radius - 50, 9.5, PALETTE.green, 'center', MONO);
  }

  /** Paint the whole sector chart for one frame. */
  function drawScene(state) {
    drawGrid();
    for (const contact of state.contacts) {
      if (contact.type === 'station') continue;
      drawContact(contact, state.time, state.target);
    }
    drawStation();
    drawTargetLine(state);
    drawScan(state.scan);
    drawShip(state.ship, state.trail);
    drawSurveyArc(state);
  }

  return { drawScene, drawGrid };
}

export { roundRect };
