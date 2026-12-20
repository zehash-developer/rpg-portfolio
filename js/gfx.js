/* Small pixel-drawing and math helpers shared by every module. */
Town.gfx = (() => {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /** Deterministic random numbers so the town looks the same on every load. */
  function mulberry(seed) {
    let a = seed | 0;
    return function next() {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function px(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }

  /** Filled pixel-art circle (no anti-aliasing). */
  function disc(c, cx, cy, r, color) {
    c.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.round(Math.sqrt(r * r - dy * dy));
      c.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
    }
  }

  /** Filled pixel-art ellipse. */
  function ell(c, cx, cy, rx, ry, color) {
    c.fillStyle = color;
    for (let dy = -ry; dy <= ry; dy++) {
      const hw = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
      c.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
    }
  }

  /** Lighten (amount > 0) or darken a #rrggbb colour. */
  function shade(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const f = v => clamp(v, 0, 255);
    return `rgb(${f((n >> 16) + amount)},${f(((n >> 8) & 255) + amount)},${f((n & 255) + amount)})`;
  }

  /** Turn an array of equal-width strings plus a char->colour map into a canvas. */
  function spriteFrom(rows, palette) {
    const canvas = document.createElement('canvas');
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const c = canvas.getContext('2d');
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const color = palette[row[x]];
        if (color) px(c, x, y, 1, 1, color);
      }
    });
    return canvas;
  }

  /** A straight line of 1px dots from (x0, y0) to (x1, y1): fishing rods and lines. */
  function line(c, x0, y0, x1, y1, color) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= steps; i++) px(c, Math.round(x0 + (x1 - x0) * i / steps), Math.round(y0 + (y1 - y0) * i / steps), 1, 1, color);
  }

  /** A fishing float sitting at (x, y): red below, white on top. */
  function bobber(c, x, y) {
    px(c, x - 1, y, 2, 2, '#d94f4f');
    px(c, x - 1, y - 1, 2, 1, '#f4f0ff');
  }

  const SPEECH_FONT = '8px "Press Start 2P", monospace';
  const SPEECH_CHAR_WIDTH = 8;
  const SPEECH_LINE_HEIGHT = 11;

  /** Greedy word wrap into lines of at most `width` characters. */
  function wrapText(text, width) {
    const lines = [];
    let line = '';
    text.split(' ').forEach(word => {
      if (line && (line + ' ' + word).length > width) { lines.push(line); line = word; }
      else line = line ? line + ' ' + word : word;
    });
    if (line) lines.push(line);
    return lines;
  }

  /** A parchment speech bubble centred on screen x `sx`, its tail tip at screen y `tailY`. Text needs the pixel font loaded. */
  function speechBubble(c, sx, tailY, lines) {
    const widest = Math.max(...lines.map(l => l.length));
    const w = widest * SPEECH_CHAR_WIDTH + 10, h = lines.length * SPEECH_LINE_HEIGHT + 6;
    const left = sx - Math.round(w / 2);
    px(c, left - 2, tailY - h - 2, w + 4, h + 4, '#12082a');
    px(c, left, tailY - h, w, h, '#f4e8c8');
    px(c, sx - 2, tailY + 2, 4, 2, '#12082a'); px(c, sx - 1, tailY, 2, 2, '#f4e8c8');
    c.font = SPEECH_FONT; c.textBaseline = 'top'; c.fillStyle = '#2a1d3a';
    lines.forEach((line, i) => c.fillText(line, left + 5, tailY - h + 4 + i * SPEECH_LINE_HEIGHT));
  }

  return { clamp, dist, mulberry, px, disc, ell, shade, spriteFrom, line, bobber, wrapText, speechBubble };
})();
