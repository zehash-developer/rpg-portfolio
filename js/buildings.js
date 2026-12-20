/* Paints every building onto the static world canvas: houses and shops, the town gate, and the Oracle.
   It only draws. A stop arrives here as a merge of three owners' fields (the field list is in the comment above the stops in layout.js):
   the content entry, design.js (look: wall, roof, style, texture, trim, floors) and layout.js
   (position and windows, chimney). Roof shapes and row positions come from roofs.js. */
Town.buildings = (() => {
  const { px, disc, ell, shade } = Town.gfx;
  const PLAQUE_FONT = '8px "Press Start 2P", monospace';
  const PLAQUE_CHAR_WIDTH = 8;
  const PLAQUE_MAX_CHARS = 9;
  const FLOWER_COLORS = ['#f2a0c0', '#ffe27a', '#f4f0ff'];
  const PAPER = '#f1dfb0';
  const BEAM = '#4a2f2a';

  /* ---------- walls ---------- */
  /** Surface patterns drawn over the plain wall colour. */
  const TEXTURES = {
    boards(g, s, x0, top) {
      for (let y = top + 4; y < s.b - 3; y += 4) px(g, x0, y, s.w, 1, shade(s.wall, -22));
    },
    brick(g, s, x0, top) {
      const joint = shade(s.wall, -26);
      for (let y = top + 3, row = 0; y < s.b - 4; y += 4, row++) {
        px(g, x0, y, s.w, 1, joint);
        for (let x = x0 + (row % 2 ? 0 : 4); x < x0 + s.w; x += 8) px(g, x, y + 1, 1, 3, joint);
      }
    },
    timber(g, s, x0, top) {
      px(g, x0, top, s.w, 2, BEAM);
      px(g, x0 + 1, top, 2, s.wallH, BEAM); px(g, x0 + s.w - 3, top, 2, s.wallH, BEAM);
      // A beam just below each upper floor's windows: windows sit GROUND_WINDOW_RISE + FLOOR_RISE * floor above the base.
      for (let floor = 1; floor < s.storeys; floor++) px(g, x0, s.b - 30 - Town.design.FLOOR_RISE * (floor - 1), s.w, 2, BEAM);
    }
  };

  function drawWalls(g, s) {
    const { x, b, w, wallH, wall } = s;
    const x0 = Math.round(x - w / 2), top = b - wallH;
    px(g, x0 + 4, b, w, 5, 'rgba(0,0,0,.28)');
    px(g, x0, top, w, wallH, wall);
    TEXTURES[s.texture](g, s, x0, top);
    px(g, x0, top, 2, wallH, shade(wall, 16)); px(g, x0 + w - 3, top, 3, wallH, shade(wall, -30));
    px(g, x0, b - 4, w, 4, '#5a5470');
    for (let xx = x0 + 3; xx < x0 + w; xx += 9) px(g, xx, b - 4, 1, 4, '#463f5c');
  }

  /* ---------- roofs ---------- */
  function drawFlatRoof(g, s, top) {
    const { x, w, roofH: rh, roof, wall } = s;
    const x0 = Math.round(x - w / 2);
    px(g, x0 - 3, top - rh + 2, w + 6, rh, shade(wall, -12));
    px(g, x0 - 3, top + 1, w + 6, 3, shade(roof, -40));
    for (let xx = x0 - 3; xx < x0 + w + 3; xx += 10) px(g, xx, top - rh - 2, 6, 5, shade(wall, -12));
    px(g, x0 - 3, top - rh + 2, w + 6, 3, roof);
    px(g, x0 + 8, top - rh - 8, 2, 10, '#d9d2e8'); px(g, x0 + 10, top - rh - 8, 9, 5, roof);
  }

  function drawPitchedRoof(g, s, top) {
    const { x, w, roofH: rh, roof, style } = s;
    let lastHalf = -1;
    for (let r = 0; r < rh; r++) {
      const half = Town.roofs.halfWidth(style, w, rh, r), y = Town.roofs.rowY(top, rh, r);
      px(g, x - half, y, half * 2, 1, r % 4 === 3 ? shade(roof, -35) : roof);
      if (style === 'stepped' && half !== lastHalf) px(g, x - half, y, half * 2, 1, shade(roof, 22));   // lit lip of each stair
      else if (style !== 'cone') { px(g, x - half, y, 1, 1, shade(roof, -50)); px(g, x + half - 1, y, 1, 1, shade(roof, -50)); }
      lastHalf = half;
    }
    px(g, x - w / 2 - Town.roofs.HANG, top + 2, w + Town.roofs.HANG * 2, 2, shade(roof, -45));   // eaves
    if (style === 'cone') {
      px(g, x - 1, top - rh - 3, 2, 6, '#d9d2e8'); px(g, x + 1, top - rh - 3, 6, 3, '#e0813f');   // spire and pennant
    }
  }

  const drawRoof = (g, s, top) => (s.style === 'flat' ? drawFlatRoof(g, s, top) : drawPitchedRoof(g, s, top));

  function drawChimney(g, c) {
    px(g, c.x - 3, c.topY, 7, c.baseY - c.topY, '#6c5a68');
    px(g, c.x - 3, c.topY, 2, c.baseY - c.topY, '#7f6c7c');
    px(g, c.x - 4, c.topY - 2, 9, 3, '#4a3c52');
  }

  /* ---------- the parts of a front wall ---------- */
  /** A dark plaque with `label` in `colour`, centred on x, its text row starting at y `py`. Used for buildings and the barn. */
  function drawLabel(g, cx, py, label, colour) {
    const pw = label.length * PLAQUE_CHAR_WIDTH + 8;
    px(g, cx - pw / 2 - 2, py - 2, pw + 4, 15, '#12082a'); px(g, cx - pw / 2, py, pw, 11, '#2a1d3a');
    g.font = PLAQUE_FONT; g.textBaseline = 'top'; g.fillStyle = colour;
    g.fillText(label, Math.round(cx - pw / 2 + 4), py + 2);
  }

  /** The sign on a building's wall. (layout warns when a sign is too long.) */
  const drawPlaque = (g, s, top) => drawLabel(g, s.x, top + 5, s.sign.slice(0, PLAQUE_MAX_CHARS), '#ffb83d');

  function drawWindow(g, s, spot) {
    const { x: wx, y: wy } = spot;
    const ground = wy === s.b - Town.design.GROUND_WINDOW_RISE;
    px(g, wx - 2, wy - 2, 14, 14, '#3a2418'); px(g, wx, wy, 10, 10, '#ffd27a');
    px(g, wx + 4, wy, 2, 10, '#3a2418'); px(g, wx, wy + 4, 10, 2, '#3a2418');
    px(g, wx - 3, wy + 12, 16, 2, '#5a3a28');
    if (s.shutters && ground) { px(g, wx - 5, wy - 1, 3, 12, s.shutters); px(g, wx + 12, wy - 1, 3, 12, s.shutters); }
    if (s.flowers && ground) {
      for (let i = 0; i < 3; i++) px(g, wx + 1 + i * 4, wy + 9, 2, 3, FLOWER_COLORS[(i + s.index) % FLOWER_COLORS.length]);
    }
  }

  function drawDoor(g, s) {
    const { x, b, doorColor } = s;
    px(g, x - 9, b - 22, 18, 22, '#2a160e'); px(g, x - 7, b - 20, 14, 20, doorColor);
    px(g, x - 7, b - 20, 14, 2, shade(doorColor, 14)); px(g, x, b - 20, 1, 20, shade(doorColor, -26));
    px(g, x + 3, b - 10, 2, 2, '#ffd27a'); px(g, x - 12, b, 24, 3, '#8b7e9c'); px(g, x - 12, b + 3, 24, 1, '#5f5675');
  }

  /** A striped canopy over the door, scalloped along its lower edge. */
  function drawAwning(g, s) {
    const [first, second] = s.awning, left = s.x - 14, stripes = 7;
    px(g, left, s.b - 30, stripes * 4, 1, shade(first, -40));
    for (let i = 0; i < stripes; i++) {
      const col = i % 2 ? second : first;
      px(g, left + i * 4, s.b - 29, 4, 6, col); px(g, left + i * 4 + 1, s.b - 23, 2, 1, col);
    }
  }

  /** What makes the scroll shop a shop: a giant scroll on the roof and barrels of scrolls at the door. */
  function drawScrollShopTrim(g, s, x0, top) {
    const emblemY = top - s.roofH - 8;
    px(g, s.x - 11, emblemY, 22, 6, PAPER); px(g, s.x - 11, emblemY + 5, 22, 1, '#c9a96a');
    px(g, s.x - 14, emblemY - 1, 4, 8, '#7a4a22'); px(g, s.x + 10, emblemY - 1, 4, 8, '#7a4a22');
    px(g, s.x - 7, emblemY + 2, 14, 1, '#9c7a4c');
    [x0 - 9, x0 + s.w + 1].forEach(bx => {
      px(g, bx, s.b - 9, 8, 9, '#6a4426'); px(g, bx, s.b - 6, 8, 1, '#3a2418'); px(g, bx, s.b - 3, 8, 1, '#3a2418');
      [1, 3, 5].forEach(dx => px(g, bx + dx, s.b - 15 + (dx % 4), 2, 7, PAPER));
    });
  }

  function drawHouse(g, s) {
    const x0 = Math.round(s.x - s.w / 2), top = s.b - s.wallH;
    drawWalls(g, s);
    drawRoof(g, s, top);
    if (s.chimney) drawChimney(g, s.chimney);
    drawPlaque(g, s, top);
    s.windows.forEach(spot => drawWindow(g, s, spot));
    drawDoor(g, s);
    if (s.awning) drawAwning(g, s);
    if (s.kind === 'store') drawScrollShopTrim(g, s, x0, top);
  }

  /* ---------- the gate and the oracle ---------- */
  function drawGate(g, s) {
    const { x, b } = s;
    px(g, x - 18, b, 36, 4, 'rgba(0,0,0,.25)');
    [x - 14, x + 12].forEach(postX => {
      px(g, postX, b - 34, 4, 34, '#5a3a28'); px(g, postX, b - 34, 2, 34, '#7d4d30'); px(g, postX - 1, b - 36, 6, 3, '#3a2418');
    });
    px(g, x - 16, b - 30, 32, 3, '#3a2418');
    px(g, x - 22, b - 26, 44, 15, '#12082a'); px(g, x - 20, b - 24, 40, 11, '#2a1d3a');
    g.font = PLAQUE_FONT; g.textBaseline = 'top'; g.fillStyle = '#7ee7f5'; g.fillText(s.sign.slice(0, 5), x - 20, b - 22);
    px(g, x - 12, b - 11, 2, 6, '#3a2418'); px(g, x + 10, b - 11, 2, 6, '#3a2418');
  }

  function drawOracle(g, s) {
    const { x, b, w, roofH: rh } = s, x0 = x - w / 2;
    px(g, x0 - 6, b, w + 16, 5, 'rgba(0,0,0,.3)');
    px(g, x0 - 8, b - 5, w + 16, 5, '#a89cc4'); px(g, x0 - 4, b - 10, w + 8, 5, '#bfb4d8'); px(g, x0 - 8, b - 1, w + 16, 1, '#6a5f88');
    px(g, x0 + 4, b - 52, w - 8, 42, '#2b1647');
    px(g, x - 13, b - 38, 26, 28, '#12082a'); ell(g, x, b - 38, 13, 8, '#12082a');
    px(g, x - 9, b - 34, 18, 24, '#7a2c6e'); ell(g, x, b - 34, 9, 6, '#7a2c6e');
    px(g, x - 5, b - 30, 10, 20, '#d94f8c'); ell(g, x, b - 30, 5, 4, '#d94f8c');
    [x0 + 2, x0 + 22, x0 + w - 30, x0 + w - 10].forEach(cx => {
      px(g, cx, b - 56, 8, 46, '#d8d0ea'); px(g, cx, b - 56, 3, 46, '#efe9fb'); px(g, cx + 6, b - 56, 2, 46, '#9c90b8');
      px(g, cx - 2, b - 58, 12, 4, '#b8acd2'); px(g, cx - 2, b - 12, 12, 3, '#b8acd2');
      for (let yy = b - 52; yy < b - 14; yy += 5) px(g, cx + 3, yy, 2, 1, '#b8acd2');
    });
    px(g, x0 - 4, b - 64, w + 8, 8, '#cfc6e4'); px(g, x0 - 4, b - 58, w + 8, 2, '#8d82ab');
    for (let r = 0; r < rh; r++) {
      const half = Math.round((w / 2 + 4) * (r / rh));
      px(g, x - half, b - 64 - rh + r, half * 2, 1, r % 6 === 5 ? '#a99ec6' : '#e6dff5');
    }
    px(g, x - w / 2 - 4, b - 66, w + 8, 2, '#8d82ab');
    ell(g, x, b - 76, 9, 5, '#2b1647'); ell(g, x, b - 76, 7, 3, '#f6e6ff'); disc(g, x, b - 76, 2, '#d94f8c');
    px(g, x0 - 14, b - 14, 6, 14, '#5a4a7a'); px(g, x0 - 16, b - 18, 10, 5, '#3a2c58');
    px(g, x0 + w + 8, b - 14, 6, 14, '#5a4a7a'); px(g, x0 + w + 6, b - 18, 10, 5, '#3a2c58');
  }

  /** Paint one stop onto the world canvas. */
  function draw(g, stop) {
    if (stop.kind === 'oracle') drawOracle(g, stop);
    else if (stop.kind === 'gate') drawGate(g, stop);
    else drawHouse(g, stop);
  }

  return { draw, drawLabel };
})();
