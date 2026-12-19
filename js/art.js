/* Pixel art for the ground: grass, road and pond, plus the tree sprites.
   renderWorld() paints all of the static scenery, buildings included (via buildings.js), once into an
   offscreen canvas. It only reads the world; lights, chimneys and the oracle's orb are computed by layout.js. */
Town.art = (() => {
  const { px, disc, ell, mulberry } = Town.gfx;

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

  /** Paint everything that never moves. Call after the plaque font has loaded. */
  function renderWorld(world) {
    const canvas = document.createElement('canvas');
    canvas.width = world.W; canvas.height = world.H;
    const g = canvas.getContext('2d');
    drawGround(g, world);
    Town.props.paintGround(g, world.scenery);
    world.stops.forEach(stop => Town.buildings.draw(g, stop));
    Town.props.paintItems(g, world.scenery, world.sceneryText);
    return canvas;
  }

  return { renderWorld, treeSprites };
})();
