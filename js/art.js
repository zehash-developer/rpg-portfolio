/* Pixel art for the static parts of the town: ground, road, pond and buildings.
   renderWorld() paints all of it once into an offscreen canvas. It only reads the world;
   lights, chimneys and the oracle's orb are computed by layout.js. */
Town.art = (() => {
  const { px, disc, ell, shade, mulberry } = Town.gfx;
  const PLAQUE_FONT = '8px "Press Start 2P", monospace';

  /* ---------- trees (drawn per frame, y-sorted with the actors) ---------- */
  function makeTree(leaf, light, dark) {
    const canvas = document.createElement('canvas');
    canvas.width = 30; canvas.height = 36;
    const t = canvas.getContext('2d');
    px(t, 13, 26, 5, 9, '#4a2f2a'); px(t, 13, 26, 2, 9, '#6a4538');
    const blobs = [[15, 13, 11], [9, 18, 8], [21, 18, 8], [15, 22, 8]];
    blobs.forEach(([x, y, r]) => disc(t, x, y, r + 1, '#1b3a2c'));
    blobs.forEach(([x, y, r]) => disc(t, x, y, r, leaf));
    disc(t, 12, 10, 5, light); disc(t, 8, 16, 3, light); disc(t, 19, 15, 3, dark);
    return canvas;
  }
  const treeSprites = [
    makeTree('#3f7d4f', '#56a064', '#2f6a43'),
    makeTree('#2f6f68', '#4a9a8c', '#245a55'),
    makeTree('#c7773a', '#e39a4f', '#a85c2c'),
    makeTree('#d98aab', '#f0b0c8', '#bd6e90')
  ];

  /* ---------- ground, road, pond ---------- */
  function drawGround(g, world) {
    const rnd = mulberry(11);
    const { W, H, road, pond } = world;
    px(g, 0, 0, W, H, '#3a6b4c');
    for (let y = 0; y < H; y += 16) {
      for (let x = 0; x < W; x += 16) {
        if (((x >> 4) + (y >> 4)) % 2 === 0) px(g, x, y, 16, 16, 'rgba(0,0,0,.035)');
      }
    }
    const tufts = Math.round((W * H) / 270);
    for (let i = 0; i < tufts; i++) {
      const x = rnd() * W | 0, y = rnd() * H | 0, r = rnd();
      if (r < 0.5) px(g, x, y, 2, 1, '#2e5b40');
      else if (r < 0.9) px(g, x, y, 1, 2, '#4b8459');
      else px(g, x, y, 1, 1, '#5a9a66');
    }
    const petals = ['#f2a0c0', '#ffe27a', '#f4f0ff', '#8fd0ff'];
    for (let i = 0; i < Math.round((W * H) / 5400); i++) {
      const x = rnd() * W | 0, y = rnd() * H | 0;
      px(g, x, y, 2, 2, petals[(rnd() * 4) | 0]); px(g, x + 1, y + 2, 1, 1, '#2e5b40');
    }
    road.forEach(p => disc(g, Math.round(p.x), Math.round(p.y), 13, '#8a6a47'));
    road.forEach(p => disc(g, Math.round(p.x), Math.round(p.y), 11, '#c9a574'));
    road.forEach((p, i) => { if (i % 2 === 0) disc(g, Math.round(p.x), Math.round(p.y), 7, '#d2b182'); });
    for (let i = 0; i < road.length * 1.4; i++) {
      const p = road[(rnd() * road.length) | 0];
      px(g, p.x + (rnd() - 0.5) * 20 | 0, p.y + (rnd() - 0.5) * 20 | 0, 2, 1, rnd() < 0.5 ? '#e6cc9f' : '#a8855c');
    }
    ell(g, pond.x, pond.y, pond.rx + 3, pond.ry + 3, '#2a5a52');
    ell(g, pond.x, pond.y, pond.rx, pond.ry, '#3b8fb0');
    ell(g, pond.x - 5, pond.y - 3, pond.rx - 14, pond.ry - 7, '#4aa6c4');
    for (let i = 0; i < 5; i++) ell(g, pond.x - 30 + i * 15 + (i % 2) * 5, pond.y + 6 + (i % 3) * 4, 4, 2, '#2f7a58');
    ell(g, pond.x + 20, pond.y - 6, 5, 2, '#e98fb4');
  }

  /* ---------- buildings ---------- */
  function drawRoof(g, s, top) {
    const { x, w, roofH: rh, roof, wall } = s;
    const x0 = Math.round(x - w / 2), hang = 5;
    if (s.style === 'gable') {
      for (let r = 0; r < rh; r++) {
        const half = Math.round((w / 2 + hang) * (0.4 + 0.6 * r / rh)), y = top - rh + r + 3;
        px(g, x - half, y, half * 2, 1, r % 4 === 3 ? shade(roof, -35) : roof);
        px(g, x - half, y, 1, 1, shade(roof, -50)); px(g, x + half - 1, y, 1, 1, shade(roof, -50));
      }
      px(g, x - w / 2 - hang, top + 2, w + hang * 2, 2, shade(roof, -45));
    } else if (s.style === 'cone') {
      for (let r = 0; r < rh; r++) {
        const half = Math.round((w / 2 + hang) * (0.05 + 0.95 * r / rh)), y = top - rh + r + 3;
        px(g, x - half, y, half * 2, 1, r % 4 === 3 ? shade(roof, -35) : roof);
      }
      px(g, x - w / 2 - hang, top + 2, w + hang * 2, 2, shade(roof, -45));
      px(g, x - 1, top - rh - 3, 2, 6, '#d9d2e8'); px(g, x + 1, top - rh - 3, 6, 3, '#e0813f');
    } else {
      px(g, x0 - 3, top - rh + 2, w + 6, rh, shade(wall, -12));
      px(g, x0 - 3, top + 1, w + 6, 3, shade(roof, -40));
      for (let xx = x0 - 3; xx < x0 + w + 3; xx += 10) px(g, xx, top - rh - 2, 6, 5, shade(wall, -12));
      px(g, x0 - 3, top - rh + 2, w + 6, 3, roof);
      px(g, x0 + 8, top - rh - 8, 2, 10, '#d9d2e8'); px(g, x0 + 10, top - rh - 8, 9, 5, roof);
    }
  }

  function drawHouse(g, s) {
    const { x, b, w, wallH: wh, roofH: rh, wall } = s;
    const x0 = Math.round(x - w / 2), top = b - wh;
    px(g, x0 + 4, b, w, 5, 'rgba(0,0,0,.28)');
    px(g, x0, top, w, wh, wall);
    for (let yy = top + 4; yy < b - 3; yy += 4) px(g, x0, yy, w, 1, shade(wall, -22));
    px(g, x0, top, 2, wh, shade(wall, 16)); px(g, x0 + w - 3, top, 3, wh, shade(wall, -30));
    px(g, x0, b - 4, w, 4, '#5a5470');
    for (let xx = x0 + 3; xx < x0 + w; xx += 9) px(g, xx, b - 4, 1, 4, '#463f5c');
    drawRoof(g, s, top);
    if (s.style !== 'flat') {
      const cx = x0 + w - 16;
      px(g, cx, top - rh - 6, 7, 12, '#6c5a68'); px(g, cx - 1, top - rh - 8, 9, 3, '#4a3c52');
    }
    const label = s.sign.slice(0, 9);  // layout warns when a sign is too long
    const pw = label.length * 8 + 8, py = top + 5;
    px(g, x - pw / 2 - 2, py - 2, pw + 4, 15, '#12082a'); px(g, x - pw / 2, py, pw, 11, '#2a1d3a');
    g.font = PLAQUE_FONT; g.textBaseline = 'top'; g.fillStyle = '#ffb83d';
    g.fillText(label, Math.round(x - pw / 2 + 4), py + 2);
    [x0 + 10, x0 + w - 20].forEach(wx => {
      const wy = top + 21;
      px(g, wx - 2, wy - 2, 14, 14, '#3a2418'); px(g, wx, wy, 10, 10, '#ffd27a');
      px(g, wx + 4, wy, 2, 10, '#3a2418'); px(g, wx, wy + 4, 10, 2, '#3a2418');
      px(g, wx - 3, wy + 12, 16, 2, '#5a3a28');
    });
    px(g, x - 9, b - 22, 18, 22, '#2a160e'); px(g, x - 7, b - 20, 14, 20, '#6a3f26');
    px(g, x - 7, b - 20, 14, 2, '#7d4d30'); px(g, x, b - 20, 1, 20, '#4a2b19');
    px(g, x + 3, b - 10, 2, 2, '#ffd27a'); px(g, x - 12, b, 24, 3, '#8b7e9c'); px(g, x - 12, b + 3, 24, 1, '#5f5675');
  }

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

  /** Paint everything that never moves. Call after the plaque font has loaded. */
  function renderWorld(world) {
    const canvas = document.createElement('canvas');
    canvas.width = world.W; canvas.height = world.H;
    const g = canvas.getContext('2d');
    drawGround(g, world);
    world.stops.forEach(s => {
      if (s.kind === 'oracle') drawOracle(g, s);
      else if (s.kind === 'gate') drawGate(g, s);
      else drawHouse(g, s);
    });
    return canvas;
  }

  return { renderWorld, treeSprites };
})();
