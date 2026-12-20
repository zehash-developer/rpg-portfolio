/* The lake: a stepped stretch of water in the south-east corner, with a wooden dock, boats and a fisher.
   The shore is straight lines and square corners, like everything else in this blocky world. This file owns the
   whole lake, and other files only ask questions:
     plan(W, H)        the geometry (which pixels are water, where the dock, boats and fisher are). Pure data and small
                       functions: layout.js uses it for collision, scenery.js to keep features off the water.
     PAD               how far each kind of thing keeps from the water's edge.
     paint(g, lake)    the still picture: shore, depth-shaded water, reeds, lily pads and the dock, painted once.
     sparkle(...)      the shimmer on the water, drawn every frame.
     create(lake, spec, rnd)   the actors: boats that bob and drift, and the fisher on the dock (data.lake.fisher). */
Town.lake = (() => {
  const { px, line, bobber, ell } = Town.gfx;

  /* The water is a union of rectangles that step in towards the corner. Each is given as offsets from the world's
     south-east corner: { dx0, dy0, dx1, dy1 } (negative is up and to the left). */
  const SHAPE = [
    { dx0: -200, dy0: -120, dx1: 0, dy1: 0 },
    { dx0: -140, dy0: -200, dx1: 0, dy1: -100 },
    { dx0: -260, dy0: -70, dx1: -150, dy1: 0 },
    { dx0: -70, dy0: -250, dx1: 0, dy1: -190 }
  ];
  /** How far each kind of thing keeps from the water's edge, in pixels. They differ because a tree's crown is wide,
      a lamp is slim, a walker may stand right at the edge, and a feature (cafe, field) wants breathing room. */
  const PAD = { tree: 14, lamp: 6, walk: 4, feature: 10 };

  const DOCK_ROW = 90;                  // the dock leaves the shore along the row this far above the bottom of the world; it must cross the lake's west edge
  const DOCK = { inland: 12, reach: 86, half: 5 };   // planks start this far on land and reach this far into the water
  const ON_DOCK_SLACK = 2;              // a walker whose feet are this close to the planks still counts as on them
  const BOAT_SPOTS = [                  // offsets from where the dock leaves the shore; `angler` boats carry a fisher with a rod
    { dx: 38, dy: 40, angler: false }, { dx: 96, dy: 30, angler: true }, { dx: 70, dy: 56, angler: false }, { dx: 150, dy: 8, angler: true }
  ];
  const BOAT_MARGIN = -14;              // a boat's spot must be at least this far inside the water's edge
  const BOAT_DRIFT = 4, BOAT_BOB = 1.2; // pixels a boat drifts sideways and rises and falls
  const SHORE = { sand: 6, wet: 2 };    // how far the dry-sand and wet-sand bands reach beyond the water
  const DEPTH_BANDS = [                 // [depth in pixels from the nearest shore, colour]: the first band that fits is used
    [3, '#74c4da'], [9, '#4aa6c4'], [20, '#3b8fb0'], [Infinity, '#2f7aa0']
  ];
  const COUNTS = { reeds: 9, pads: 12, waves: 60, sparkles: 70 };   // reeds: pixels between reeds along an edge
  const SPOT_STEP = 53, SPOT_MIX = 97;  // multipliers that scatter the pads, waves and sparkles evenly over the lake without any randomness

  /* ---------- geometry ---------- */
  function plan(W, H) {
    const rects = SHAPE.map(s => ({ x0: W + s.dx0, y0: H + s.dy0, x1: W + s.dx1, y1: H + s.dy1 }));
    const bounds = {
      x0: Math.min(...rects.map(r => r.x0)), y0: Math.min(...rects.map(r => r.y0)),
      x1: Math.max(...rects.map(r => r.x1)), y1: Math.max(...rects.map(r => r.y1))
    };
    const inside = (r, x, y, pad) => x > r.x0 - pad && x < r.x1 + pad && y > r.y0 - pad && y < r.y1 + pad;
    /** Is this point in the water, or within `pad` pixels of it? (A negative pad asks how far *inside* it is.) */
    const contains = (x, y, pad = 0) => rects.some(r => inside(r, x, y, pad));
    /** Does this rect touch the water, or come within `pad` of it? */
    const hitsRect = (rect, pad = 0) => rects.some(r => rect.x0 < r.x1 + pad && rect.x1 > r.x0 - pad && rect.y0 < r.y1 + pad && rect.y1 > r.y0 - pad);
    /** How many pixels in from the nearest shore this point is (0 or less means on land). Each rectangle's own inset is
        measured, and the deepest wins, so two rectangles that overlap leave no seam in the shading. */
    const depthAt = (x, y) => Math.max(...rects.map(r => Math.min(x - r.x0, r.x1 - x, y - r.y0, r.y1 - y)));

    const dockY = Math.round(H - DOCK_ROW);
    let shoreX = 0;
    while (shoreX < W && !contains(shoreX, dockY)) shoreX += 2;    // walk in from the west until the water starts
    if (shoreX >= W) console.warn(`The lake's dock row (${DOCK_ROW}px above the bottom) never meets the water, so the dock is off the map.`);
    const dock = { x0: shoreX - DOCK.inland, x1: shoreX + DOCK.reach, y0: dockY - DOCK.half, y1: dockY + DOCK.half };
    /** The dock is the one stretch of "water" you may walk on. */
    const onDock = (x, y) => x >= dock.x0 && x <= dock.x1 && y >= dock.y0 - ON_DOCK_SLACK && y <= dock.y1 + ON_DOCK_SLACK;

    const boats = BOAT_SPOTS.map(s => ({ x: shoreX + s.dx, y: dockY + s.dy, angler: s.angler })).filter(spot => {
      const afloat = contains(spot.x, spot.y, BOAT_MARGIN);
      if (!afloat) console.warn(`A boat at (${Math.round(spot.x)}, ${Math.round(spot.y)}) is not in open water and was left out.`);
      return afloat;
    });
    return {
      rects, bounds, contains, hitsRect, depthAt, dock, onDock, boats,
      fisher: { x: dock.x1 - 8, y: dockY + 4 },                      // stands at the end of the dock, facing the water
      bobber: { x: dock.x1 + 16, y: dockY + 3 }                       // where his float sits
    };
  }

  /* ---------- the still picture, part by part ---------- */
  const shadeOfDepth = depth => DEPTH_BANDS.find(([limit]) => depth < limit)[1];

  /** The sand and wet sand round the water, as bands grown out from each rectangle. */
  function paintShore(g, lake) {
    [[SHORE.sand, '#d8c58f'], [SHORE.wet, '#a8905a']].forEach(([grow, colour]) =>
      lake.rects.forEach(r => px(g, r.x0 - grow, r.y0 - grow, r.x1 - r.x0 + 2 * grow, r.y1 - r.y0 + 2 * grow, colour)));
  }

  /** The water itself, pixel by pixel, lighter near the shore and darker in the middle. */
  function paintWater(g, lake) {
    const { x0, y0, x1, y1 } = lake.bounds;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const depth = lake.depthAt(x, y);
        if (depth > 0) px(g, x, y, 1, 1, shadeOfDepth(depth));
      }
    }
  }

  /** A deterministic point in the lake's bounding box, for scattering decoration. */
  const scatter = (lake, i) => ({
    x: lake.bounds.x0 + (i * SPOT_STEP) % (lake.bounds.x1 - lake.bounds.x0),
    y: lake.bounds.y0 + (i * SPOT_MIX) % (lake.bounds.y1 - lake.bounds.y0)
  });

  function paintDecoration(g, lake) {
    for (let i = 0; i < COUNTS.pads; i++) {                          // lily pads in the shallows, some in flower
      const { x, y } = scatter(lake, i + 1), depth = lake.depthAt(x, y);
      if (depth < 6 || depth > 16) continue;
      ell(g, x, y, 4, 2, '#2f7a58');
      if (i % 4 === 0) px(g, x, y - 1, 2, 2, '#e98fb4');
    }
    for (let i = 0; i < COUNTS.waves; i++) {                         // little wave dashes in the deep water
      const { x, y } = scatter(lake, i + 40);
      if (lake.depthAt(x, y) > 12) px(g, x, y, 5, 1, '#8fd6ee');
    }
    lake.rects.forEach(r => {                                        // reeds along the west and north shores
      for (let x = r.x0 + 4; x < r.x1; x += COUNTS.reeds) paintReed(g, lake, x, r.y0 - 3);
      for (let y = r.y0 + 4; y < r.y1; y += COUNTS.reeds) paintReed(g, lake, r.x0 - 3, y);
    });
  }

  function paintReed(g, lake, x, y) {
    if (lake.contains(x, y, SHORE.sand)) return;                      // only on dry land, not in the sand or the water
    px(g, x, y - 6, 1, 6, '#3f7d4f'); px(g, x + 1, y - 8, 1, 5, '#5aa064');
    if ((x + y) % 3 === 0) px(g, x, y - 9, 2, 3, '#6a4426');          // a cattail on some
  }

  /** The planks, rails and posts. */
  function paintDock(g, lake) {
    const { dock } = lake, length = dock.x1 - dock.x0, thick = dock.y1 - dock.y0;
    px(g, dock.x0 + 2, dock.y1, length, 4, 'rgba(0,0,0,.28)');
    px(g, dock.x0, dock.y0, length, thick, '#a8723a');
    for (let x = dock.x0 + 6; x < dock.x1; x += 7) px(g, x, dock.y0, 1, thick, '#7a4a22');
    px(g, dock.x0, dock.y0, length, 1, '#c9954f'); px(g, dock.x0, dock.y1 - 1, length, 1, '#6a3d1a');
    [dock.x0 + 10, dock.x0 + length / 2, dock.x1 - 4].forEach(x => px(g, Math.round(x), dock.y1, 3, 7, '#4a2f2a'));   // posts standing in the water
    px(g, dock.x1 - 4, dock.y0 - 5, 3, 6, '#4a2f2a');
  }

  function paint(g, lake) {
    paintShore(g, lake);
    paintWater(g, lake);
    paintDecoration(g, lake);
    paintDock(g, lake);
  }

  /** The shimmer on the water. `visible(x, y, margin)` says whether a world point is on screen. */
  function sparkle(c, lake, camX, camY, t, visible) {
    for (let i = 0; i < COUNTS.sparkles; i++) {
      const { x, y } = scatter(lake, i + 7);
      if (lake.depthAt(x, y) < 4 || !visible(x, y, 8)) continue;
      const lit = Town.prefs.reduceMotion ? i % 4 === 0 : Math.sin(t * 2 + i * 1.7) > 0.55;
      if (lit) px(c, Math.round(x - camX), Math.round(y - camY), 3, 1, '#d8f6ff');
    }
  }

  /* ---------- the boats ---------- */
  const ANGLER = { skin: '#e0a878', hair: '#e8e8f0', shirt: '#d94f4f', pants: '#3a4a7a', hat: '#e0c24a', head: 'hat' };
  const ROD = { handX: 3, handY: 12, tipX: 14, tipY: 22, floatX: 20, floatY: 3 };   // from the boat's centre: where the rod is held, its tip, and the float

  /** A rowing boat that rocks and drifts a little. A boat with an angler has a rod, a line and a bobber. */
  class Boat {
    constructor(spot, angler, rnd) {
      this.home = spot;
      this.x = spot.x; this.y = spot.y;
      this.angler = angler;                // sprites from Town.people.buildSprites, or null for an empty boat
      this.clock = rnd() * 10;
      this.hitW = 0.1; this.hitH = 0.1;    // never matches a tap: you can't walk on water
    }

    get bodyY() { return this.y - 6; }
    canInteract() { return false; }        // scenery that is an actor only so it is drawn in depth order

    update(dt) {
      this.clock += dt;
      const still = Town.prefs.reduceMotion;
      this.x = this.home.x + (still ? 0 : Math.sin(this.clock * 0.35) * BOAT_DRIFT);
      this.y = this.home.y + (still ? 0 : Math.sin(this.clock * 0.9) * BOAT_BOB);
    }

    draw(c, camX, camY) {
      const sx = Math.round(this.x - camX), sy = Math.round(this.y - camY);
      ell(c, sx, sy + 3, 15, 3, 'rgba(20,60,90,.35)');
      if (this.angler) Town.people.drawFigure(c, this.angler, sx - 3, sy - 1, 'right', false, this.clock);   // he sits behind the hull, so his legs are hidden
      px(c, sx - 12, sy - 4, 24, 1, '#c9a070'); px(c, sx - 11, sy - 3, 22, 4, '#8a5a35'); px(c, sx - 9, sy + 1, 18, 2, '#6a4426');
      px(c, sx + 11, sy - 6, 2, 3, '#8a5a35'); px(c, sx - 13, sy - 5, 2, 2, '#8a5a35');                          // bow and stern lift
      if (this.angler) this.drawRod(c, sx, sy);
    }

    drawRod(c, sx, sy) {
      const dip = !Town.prefs.reduceMotion && Math.sin(this.clock * 2) > 0.85 ? 1 : 0;
      line(c, sx + ROD.handX, sy - ROD.handY, sx + ROD.tipX, sy - ROD.tipY, '#7a4a22');
      line(c, sx + ROD.tipX, sy - ROD.tipY, sx + ROD.floatX, sy + ROD.floatY + dip, '#d8f6ff');
      bobber(c, sx + ROD.floatX, sy + ROD.floatY + dip);
    }
  }

  /** The lake's actors: its boats, and the fisher on the dock when `spec` (data.lake) has one. */
  function create(lake, spec, rnd) {
    const angler = Town.people.buildSprites(ANGLER);
    const actors = lake.boats.map(spot => new Boat(spot, spot.angler ? angler : null, rnd));
    if (spec && spec.fisher) actors.push(Town.people.createFisher(spec.fisher, { x: lake.fisher.x, y: lake.fisher.y, bobber: lake.bobber }, rnd));
    return actors;
  }

  return { plan, paint, sparkle, create, PAD };
})();
