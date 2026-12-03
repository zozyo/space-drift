// Low-level canvas helpers shared by the scene and HUD painters: rounded rectangles, cached
// font strings, letter-spaced labels and word wrap. Nothing here knows about the game's rules.
import { FONT } from './config.js';

export function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

/** A text painter with a font cache: text(value, x, y, size, colour, align, family). */
export function createText(context) {
  const fonts = new Map();
  function text(value, x, y, size, color, align, family) {
    const key = `${size}|${family || FONT}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${family || FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }
  function spaced(value, x, y, size, color, align, spacing, family) {
    context.save();
    context.letterSpacing = `${spacing}px`;
    text(value, x, y, size, color, align, family);
    context.restore();
  }
  /** Word-wrap `value` inside `width`; returns how many lines it took. */
  function wrap(value, x, y, width, lineHeight, size, color, family) {
    const words = value.split(' ');
    let line = '';
    let row = 0;
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (context.measureText(next).width > width && line) {
        text(line, x, y + row * lineHeight, size, color, 'left', family);
        line = word;
        row += 1;
      } else line = next;
    }
    if (line) text(line, x, y + row * lineHeight, size, color, 'left', family);
    return row + 1;
  }
  return { text, spaced, wrap };
}

/** A label rebuilt only when its number changes, so a steady frame allocates no strings. */
export function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}
