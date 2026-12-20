/* The mountains along the north edge: two ranges of peaks, a rock face you can't climb, boulders at its foot and a
   cave mouth. They are the town's northern wall, and they give the top of the map somewhere to end.
   This file owns all of it and other files only ask questions:
     plan(W, band)   the geometry: how tall the band is, where the cliff's top edge runs, and contains(x, y) for collision.
     paint(g, cliffs, W)   the still picture, painted once into the world.
   Each part of the picture is its own small function below, so a part can be changed or replaced on its own. */
Town.cliffs = (() => {
  const { px, ell } = Town.gfx;

  const FACE_HEIGHT = 26;               // the sheer rock face at the foot of the mountains
  const RIDGE_CLEARANCE = 16;           // the face's top edge sits this far above the foot of the band, on average
  const RIDGE_STEP = 4;                 // the cliff's top edge moves in blocks this tall
  const CAVE_AT = 0.62;                // the cave mouth is this far along the cliff, as a fraction of the world's width
  const CAVE = { halfWidth: 13, height: 20 };
  const BOULDER_EVERY = 34;
  const STARS = 40;

  const COLOURS = {
    sky: '#1c1646', star: '#cfd6e2',
    farRock: '#59607e', farSnow: '#e6ecf8', nearRock: '#3d4466', nearSnow: '#bcc6dc',
    lip: '#a89cc4', faceLight: '#7a6f94', faceDark: '#6a5f84', crack: '#4a4068', foot: '#3a3050', boulder: '#6a5f84', boulderLit: '#8a7fa4',
    caveDark: '#12082a', caveFrame: '#a89cc4'
  };

  /** A triangle wave: 0 at the top of each peak, 1 at the bottom of each valley. */
  const sawtooth = (x, period, phase) => Math.abs(((x + phase) % period) - period / 2) / (period / 2);

  /** y of the top of the distant range at column x (smaller is higher). */
  const farPeakY = x => 18 + 40 * sawtooth(x, 120, 30);
  /** y of the top of the nearer, darker range at column x. */
  const nearPeakY = x => 46 + 30 * sawtooth(x, 76, 0);

  const column = (g, x, y, height, colour) => { if (height > 0) px(g, x, y, 1, height, colour); };

  /* ---------- geometry ---------- */
  /** `band` is how tall the mountain strip is, from the top of the world. */
  function plan(W, band) {
    /** y of the top edge of the rock face at column x: it wanders up and down, but in square steps, never smoothly. */
    const ridgeY = x => {
      const wander = 9 * Math.sin(x / 41) + 6 * Math.sin(x / 17 + 2);
      return Math.round((band - FACE_HEIGHT - RIDGE_CLEARANCE + wander) / RIDGE_STEP) * RIDGE_STEP;
    };
    const faceBottom = x => ridgeY(x) + FACE_HEIGHT;
    /** Is this point mountain: inside the rock, on the face, or within `pad` pixels below it? */
    const contains = (x, y, pad = 0) => y < faceBottom(x) + pad;
    return { band, ridgeY, faceBottom, contains, caveX: Math.round(W * CAVE_AT) };
  }

  /* ---------- the picture, part by part ---------- */
  function paintSky(g, W, band) {
    px(g, 0, 0, W, band, COLOURS.sky);
    for (let i = 0; i < STARS; i++) px(g, (i * 97) % W, (i * 53) % 30, 1, 1, COLOURS.star);
  }

  /** The two ranges, far then near, each with a snowy top. */
  function paintRanges(g, cliffs, W) {
    for (let x = 0; x < W; x++) {
      const ridge = cliffs.ridgeY(x), far = farPeakY(x), near = Math.min(nearPeakY(x), ridge);
      column(g, x, far, ridge - far, COLOURS.farRock);
      if (far < 34) column(g, x, far, 5, COLOURS.farSnow);
      column(g, x, near, ridge - near, COLOURS.nearRock);
      if (near < 56) column(g, x, near, 4, COLOURS.nearSnow);
    }
  }

  /** The sheer face: a lit lip on top, vertical strata, a few cracks and a dark foot. */
  function paintFace(g, cliffs, W) {
    for (let x = 0; x < W; x++) {
      const ridge = cliffs.ridgeY(x);
      column(g, x, ridge, 2, COLOURS.lip);
      column(g, x, ridge + 2, FACE_HEIGHT - 6, (x >> 2) % 2 ? COLOURS.faceLight : COLOURS.faceDark);
      if ((x * 7) % 23 === 0) column(g, x, ridge + 4, FACE_HEIGHT - 10, COLOURS.crack);
      column(g, x, ridge + FACE_HEIGHT - 4, 4, COLOURS.foot);
    }
  }

  function paintBoulders(g, cliffs, W) {
    for (let x = 18; x < W; x += BOULDER_EVERY) {
      const y = cliffs.faceBottom(x) + 2, r = 4 + (x % 3);
      ell(g, x, y, r + 1, 3, COLOURS.foot); ell(g, x, y, r, 3, COLOURS.boulder); px(g, x - 2, y - 2, 2, 1, COLOURS.boulderLit);
    }
  }

  /** A dark arched doorway cut into the face, framed in stone. */
  function paintCave(g, cliffs) {
    const x = cliffs.caveX, top = cliffs.ridgeY(x) + FACE_HEIGHT - CAVE.height, w = CAVE.halfWidth;
    ell(g, x, top, w + 2, 9, COLOURS.caveFrame); px(g, x - w - 2, top, 2 * w + 4, CAVE.height, COLOURS.caveFrame);
    ell(g, x, top, w, 8, COLOURS.caveDark); px(g, x - w, top, 2 * w, CAVE.height, COLOURS.caveDark);
  }

  function paint(g, cliffs, W) {
    paintSky(g, W, cliffs.band);
    paintRanges(g, cliffs, W);
    paintFace(g, cliffs, W);
    paintBoulders(g, cliffs, W);
    paintCave(g, cliffs);
  }

  return { plan, paint };
})();
