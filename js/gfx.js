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

  return { clamp, dist, mulberry, px, disc, ell, shade, spriteFrom };
})();
