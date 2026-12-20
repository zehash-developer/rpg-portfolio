/* Where the scenery goes: the plaza with its fountain, the cafe, the flea market round its bonfire, the playground, the campfire,
   the farm fields, benches along the road, and the little things standing between buildings.
   This file only decides placement and returns plain data; props.js paints and animates it.

   Also here: the rail fence round the ranch with its gate gap, and the signpost near the start.

   Two kinds of ground are used:
   - Yards: the empty stretch of a row of buildings, beside the last house. These suit things with a front
     door on the road: the cafe, the flea market, the fountain plaza.
   - Meadows: any open ground clear of the road, the buildings and each other. These suit the fields,
     playground, campfire, wells and flower beds, found by trying random spots from a fixed seed.
   Everything is deterministic, but meadow features share one random stream in the order of `meadowQueue`
   (the farm, then any yard feature with no yard, then MEADOW_FEATURES), so adding or removing a place can move
   where a field or the playground lands. A yard feature with no wide-enough yard is built on open ground
   instead; only if there is no room there either is it warned about and left out. Each yard feature's `h`
   in YARD_FEATURES must cover what its builder claims, since the open-ground fallback uses it.

   Items (`plan().items`) are { type, x, y (their feet) } plus extras that depend on the type, which props.js ITEMS reads.
   Types with extras are listed here; plain types (barrels, crates, well, cart, silo, haystack, trough, farmsign,
   scarecrow, slide, seesaw, tent, signpost, garden, woodpile and so on) have none beyond `w` and `facing`, which every
   gap prop receives. The authority is the painter for each type in props.js ITEMS:
     bench       facing 'north' | 'south' (the way the sitter looks)
     table       umbrella (index into the umbrella colours)
     stall       canopy (index into the canopy colours), goods (index into the sets of wares)
     rug         colour (index into the rug colours)
     barn        w (its width, walls included)
     stallsign   label (the client's short plate, 5 characters at most)
     cafe        w (the building's width)
     log         flip
     flowerbed   w
     laundry     w (the gap it spans)
   Every type in here needs a painter in props.js ITEMS; paving kinds need one in PAVING; attractions need
   an entry in DRAWERS, TAP_AREA and BUBBLE_HEIGHT. props.js warns, and skips what it can't draw. */
Town.scenery = (() => {
  const { mulberry } = Town.gfx;

  const SEED = 77;
  const WORLD_EDGE = 16;                    // keep meadow features this far inside the world
  const BUILDING_PAD = 14;                  // air between a meadow feature and any building
  const FEATURE_PAD = 8;                    // air between two features
  const ROAD_CLEARANCE = 10;                // air between a meadow feature and the road's edge
  const TRIES_PER_FEATURE = 600;

  /* Yard features, in priority order: each takes the first yard (top of the town first) that is wide enough.
     Widths include side space. Reorder this list to move things around the town. */
  const YARD_FEATURES = [{ type: 'fountain', w: 80, h: 46 }, { type: 'fleamarket', w: 140, h: 160 }, { type: 'cafe', w: 124, h: 84 }];   // h is used when there is no yard and one is placed on open ground instead
  const FLEA = { ringX: 50, ringY: 36, stalls: 8, centreRise: 46, groveRise: 30 };   // the stalls stand on this ellipse round the bonfire; one slot is left open for the entrance
  /* Bodacious Bulls: an open barn you walk into, one bull per client in a stall along its back wall, a silo beside it,
     a farmyard in front, and a signboard. Sizes in pixels. The barn grows with the number of clients. */
  const FARM = {
    stall: 42, wall: 6, floorDepth: 34, wallH: 30, roofH: 36, yardDepth: 34, margin: 56,
    siloW: 28, siloH: 92,                 // siloH is the painted height, dome and vent included
    bullRise: 14,                         // a bull's feet stand this far in from the barn's front edge
    partitionH: 24,                       // the low walls between stalls
    plateRise: 46,                        // a stall's name plate sits this far above the barn's front edge
    troughW: 28, signW: 78, signH: 32,
    fence: 4,                             // the rail fence round the ranch is this thick
    gateW: 40,                            // the gap in its south side that the gate closes
    signRoom: 26                          // land kept south of the fence for the signboard, so it can be read before the gate opens
  };
  const GATE_STAND_OFFSET = 14;           // where a visitor stands to knock: this far south of the fence line
  const SIGN_FOOT = 12;                   // only the signboard's posts block walkers; the board above them is overhead
  const MAX_CLIENT_SIGN = 5;              // a plate is 8px per letter and a stall is 42px wide
  const GROVE_OFFSETS = [-62, -43, -22, 22, 43, 62];   // tree x offsets from the market's centre: a gap in the middle for the entrance
  const GROVE_VARIANTS = [0, 2, 1];                    // green, autumn orange, teal (see art.js treeSprites)

  /* Meadow features, largest first so they get the pick of the open ground. */
  const MEADOW_FEATURES = [
    { type: 'field', w: 104, h: 46, crop: 0 }, { type: 'field', w: 104, h: 46, crop: 1 }, { type: 'field', w: 104, h: 46, crop: 2 },
    { type: 'playground', w: 88, h: 54 }, { type: 'campfire', w: 68, h: 48 },
    { type: 'well', w: 22, h: 22 }, { type: 'well', w: 22, h: 22 },
    { type: 'flowerbed', w: 40, h: 16 }, { type: 'flowerbed', w: 40, h: 16 }, { type: 'flowerbed', w: 40, h: 16 }, { type: 'flowerbed', w: 40, h: 16 }
  ];

  const BENCH = { w: 20, h: 9 };
  const BENCH_EVERY = 44;                   // road points between benches (about 260px)
  const BENCH_SETBACK = 9;                  // from the road's edge to the bench's centre
  const FIELD_HAYSTACK_INSET = 12;          // how far in from a field's right edge its haystacks stand
  const FIELD_UNPLANTED = 22;               // a field is planted this far short of its right edge to leave room for the haystacks

  /** Small things that fit in the narrow gap between two buildings (10px and up). */
  const GAP_PROPS = ['barrels', 'crates', 'flowerpots', 'woodpile', 'mailbox', 'haybale', 'laundry'];
  /** Things for the wider pockets some gaps open into (layout.js marks those gaps `pocket`). */
  const POCKET_PROPS = ['well', 'cart', 'garden', 'signpost', 'bench'];
  const CAFE_BUILDING_WIDTH = 66;

  const rectsOverlap = (a, b, pad) => a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;
  const distanceToRect = (p, r) => Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x1), Math.max(r.y0 - p.y, 0, p.y - r.y1));
  /** A rect `w` by `h`, centred on x, standing on y. */
  const standingRect = (x, y, w, h) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y });


  /* ---------- the scene being built ---------- */
  /** What the builders add to: the result arrays, plus two helpers every builder uses. */
  function createScene(farmSigns) {
    const out = { footprints: [], obstacles: [], fields: [], paving: [], items: [], attractions: [], lights: [], fires: [], trees: [], farm: null, gate: null };
    return {
      out, farmSigns,
      /** Reserve ground: trees and lamps keep out of `rect`; an optional `obstacle` also stops walkers. */
      claim(rect, obstacle) { out.footprints.push(rect); if (obstacle) out.obstacles.push(obstacle); },
      item(type, x, y, extra) { out.items.push(Object.assign({ type, x, y }, extra)); }
    };
  }

  /* ---------- yard builders: each gets the yard { x0, x1, b } it stands in ---------- */
  function cafe(scene, yard) {
    const { out, item, claim } = scene;
    const feature = YARD_FEATURES.find(f => f.type === 'cafe');
    const left = (yard.x0 + yard.x1) / 2 - feature.w / 2, b = yard.b, bx = left + CAFE_BUILDING_WIDTH / 2;
    const halfBuilding = CAFE_BUILDING_WIDTH / 2 + 5;      // plus the eaves, as for any building
    claim({ x0: left, x1: left + feature.w, y0: b - 78, y1: b + 4 }, { x0: bx - halfBuilding, x1: bx + halfBuilding, y0: b - 56, y1: b + 1 });
    item('cafe', bx, b, { w: CAFE_BUILDING_WIDTH });
    [left + 86, left + 112].forEach((tx, i) => {
      item('table', tx, b - 2, { umbrella: i });
      out.obstacles.push({ x0: tx - 5, x1: tx + 5, y0: b - 7, y1: b });
    });
    out.attractions.push({ type: 'cafe', x: bx, y: b + 13, cx: bx, cy: b });
  }

  /** A flea market: stalls in a ring round a big bonfire, on cobbles, with rugs, crates and lantern light. */
  function fleamarket(scene, yard) {
    const { out, item, claim } = scene;
    const cx = (yard.x0 + yard.x1) / 2, b = yard.b, cy = b - FLEA.centreRise;
    const { ringX, ringY, stalls } = FLEA;
    claim({ x0: cx - ringX - 20, x1: cx + ringX + 20, y0: cy - ringY - FLEA.groveRise - 40, y1: b + 4 },   // the market plus the grove above it
      { x0: cx - 8, x1: cx + 8, y0: cy - 6, y1: cy + 4 });                       // the bonfire itself
    /* A grove along the road side, split by the entrance so you can still walk in. Not random: the usual
       tree scatter keeps well away from scenery, which would leave this strip bare. */
    GROVE_OFFSETS.forEach((dx, i) => out.trees.push({ x: cx + dx, y: cy - ringY - FLEA.groveRise + (i % 2) * 3, variant: GROVE_VARIANTS[i % GROVE_VARIANTS.length] }));
    out.paving.push({ x: cx, y: cy + 2, rx: ringX + 16, ry: ringY + 10, kind: 'cobble' });
    for (let k = 1; k < stalls; k++) {                                            // k = 0 is the open entrance on the road side
      const angle = (k / stalls) * 2 * Math.PI;
      const x = Math.round(cx + ringX * Math.sin(angle)), y = Math.round(cy - ringY * Math.cos(angle));
      item('stall', x, y, { canopy: k, goods: k });
      out.obstacles.push({ x0: x - 14, x1: x + 14, y0: y - 16, y1: y });
      out.lights.push({ x, y: y - 24, r: 30, col: '255,200,110', a: 0.4 });       // a lantern on each stall
      if (k % 3 === 0) out.attractions.push({ type: 'market', x, y: y + 13, cx: x, cy: y });
    }
    item('rug', cx - 28, cy + 10, { colour: 0 });
    item('rug', cx + 28, cy + 10, { colour: 1 });
    item('barrels', cx - ringX - 14, cy + 4);
    item('crates', cx + ringX + 14, cy + 6);
    out.lights.push({ x: cx, y: cy - 8, r: 120, col: '255,140,50', a: 0.85, flicker: true });
    out.fires.push({ x: cx, y: cy - 12 });
    out.attractions.push({ type: 'bonfire', x: cx, y: cy + 14, cx, cy });
  }

  function fountain(scene, yard) {
    const { out, item, claim } = scene;
    const cx = (yard.x0 + yard.x1) / 2, b = yard.b, cy = b - 20;
    claim({ x0: cx - 40, x1: cx + 40, y0: b - 40, y1: b + 3 }, { x0: cx - 20, x1: cx + 20, y0: cy - 8, y1: cy + 9 });
    out.paving.push({ x: cx, y: cy, rx: 38, ry: 17, kind: 'plaza' });
    item('bench', cx - 32, cy + 8, { facing: 'south' });
    item('bench', cx + 32, cy + 8, { facing: 'south' });
    out.lights.push({ x: cx, y: cy - 10, r: 44, col: '126,231,245', a: 0.32 });
    out.attractions.push({ type: 'fountain', x: cx, y: cy + 14, cx, cy });
  }

  const YARD_BUILDERS = { cafe, fleamarket, fountain };

  /** Give each yard feature, in priority order, the first yard wide enough for it. Returns the features that found none. */
  function placeYardFeatures(scene, yards) {
    const openYards = [...yards];     // top of the town first
    const unhoused = [];
    YARD_FEATURES.forEach(feature => {
      const i = openYards.findIndex(yard => yard.x1 - yard.x0 >= feature.w);
      if (i >= 0) YARD_BUILDERS[feature.type](scene, openYards.splice(i, 1)[0]);
      else unhoused.push(feature);
    });
    return unhoused;
  }

  /* ---------- meadow builders: each gets the open rect it was given ---------- */
  /** The open barn, its bulls, silo, trough, signboard and the farmer's spot. Sizes come from FARM; the barn grows with the clients.
      `found` is the open ground it was given: the ranch fills it except for FARM.signRoom along the bottom, where the signboard stands outside the fence. */
  function farmstead(scene, found) {
    const { out, item, claim, farmSigns: signs } = scene;
    const rect = { x0: Math.round(found.x0), x1: Math.round(found.x1), y0: Math.round(found.y0), y1: Math.round(found.y1 - FARM.signRoom) };   // the ranch itself, on whole pixels
    const { stall, wall, floorDepth, wallH, roofH, yardDepth, siloW, siloH } = FARM;
    const barnW = signs.length * stall + 2 * wall, half = barnW / 2;
    const b = rect.y1 - yardDepth, bx = rect.x0 + 4 + half;         // b: the barn's front edge, where its floor meets the yard
    const top = b - floorDepth - wallH - roofH;
    item('barn', bx, b, { w: barnW });
    // The side walls and the back wall (with the roof above it) block; the floor between them is open: walk in from the front.
    out.obstacles.push(
      { x0: bx - half, x1: bx - half + wall, y0: top, y1: b },
      { x0: bx + half - wall, x1: bx + half, y0: top, y1: b },
      { x0: bx - half, x1: bx + half, y0: top, y1: b - floorDepth });
    const bulls = signs.map((sign, i) => {
      const x = bx - half + wall + stall * (i + 0.5);
      item('stallsign', x, b + 1, { label: sign });
      return { index: i, sign, x, y: b - FARM.bullRise };
    });
    out.lights.push({ x: bx, y: b - 34, r: 100, col: '255,190,110', a: 0.6, flicker: true });   // a lantern in the rafters

    const siloX = bx + half + 20;
    item('silo', siloX, b);
    out.obstacles.push({ x0: siloX - siloW / 2, x1: siloX + siloW / 2, y0: b - siloH, y1: b });
    item('haystack', siloX, b + 22); item('haystack', siloX - 24, b + 26);
    const troughX = bx + 48;
    item('trough', troughX, b + 22);
    out.obstacles.push({ x0: troughX - FARM.troughW / 2, x1: troughX + FARM.troughW / 2, y0: b + 14, y1: b + 22 });

    const signX = Math.round(bx - 60), signY = rect.y1 + FARM.signRoom - 4;   // the signboard stands outside the fence, left of the gate
    item('farmsign', signX, signY);
    out.obstacles.push({ x0: signX - FARM.signW / 2, x1: signX + FARM.signW / 2, y0: signY - SIGN_FOOT, y1: signY });
    out.attractions.push({ type: 'farm', x: signX, y: signY + 10, cx: signX, cy: signY - 4 });

    out.farm = { bulls, farmer: { x: bx + 24, y: b + 20, roam: { x: 76, y: 8 } } };
    claim(found);
    fenceRanch(scene, rect, Math.round(bx));
  }

  /** A rail fence round the whole ranch with one gap in the south side, at the barn's doorway, which `out.gate` describes (the gate closes it).
      The ranch must be wider than the gap plus its posts; even one client's 54px barn plus margin fits. */
  function fenceRanch(scene, rect, gateX) {
    const { out, item } = scene, t = FARM.fence, half = FARM.gateW / 2;
    const pieces = [
      { x0: rect.x0, x1: rect.x1, y0: rect.y0, y1: rect.y0 + t },                 // north
      { x0: rect.x0, x1: rect.x0 + t, y0: rect.y0, y1: rect.y1 },                 // west
      { x0: rect.x1 - t, x1: rect.x1, y0: rect.y0, y1: rect.y1 },                 // east
      { x0: rect.x0, x1: gateX - half, y0: rect.y1 - t, y1: rect.y1 },            // south, left of the gate
      { x0: gateX + half, x1: rect.x1, y0: rect.y1 - t, y1: rect.y1 }             // south, right of the gate
    ];
    pieces.forEach(r => {
      item('fence', (r.x0 + r.x1) / 2, r.y1, { w: r.x1 - r.x0, h: r.y1 - r.y0 });
      out.obstacles.push(r);
    });
    const reach = 2;     // the shut gate blocks a little past the fence line on both sides, so nobody squeezes through the corners
    out.gate = { x: gateX, y: rect.y1, w: FARM.gateW, rect: { x0: gateX - half, x1: gateX + half, y0: rect.y1 - t - reach, y1: rect.y1 + reach }, standAt: { x: gateX, y: rect.y1 + GATE_STAND_OFFSET } };
  }

  function field(scene, rect, feature) {
    const { out, item, claim } = scene;
    out.fields.push({ x0: rect.x0, y0: rect.y0, x1: rect.x1 - FIELD_UNPLANTED, y1: rect.y1, crop: feature.crop });
    item('haystack', rect.x1 - FIELD_HAYSTACK_INSET, rect.y1 - 2);
    item('haystack', rect.x1 - FIELD_HAYSTACK_INSET, rect.y0 + 16);
    if (feature.crop === 0) {
      const sx = (rect.x0 + rect.x1 - FIELD_UNPLANTED) / 2, sy = (rect.y0 + rect.y1) / 2 + 6;
      item('scarecrow', sx, sy);
      out.obstacles.push({ x0: sx - 3, x1: sx + 3, y0: sy - 4, y1: sy });
      out.attractions.push({ type: 'scarecrow', x: sx, y: sy + 10, cx: sx, cy: sy });
    }
    claim(rect);
  }

  function playground(scene, rect) {
    const { out, item, claim } = scene;
    const { x0, y1 } = rect;
    out.paving.push({ x: x0 + 20, y: y1 - 12, rx: 19, ry: 8, kind: 'sand' });
    item('slide', x0 + 22, y1 - 22);
    item('seesaw', x0 + 48, y1 - 8);
    const swingX = x0 + 72;
    out.obstacles.push({ x0: swingX - 14, x1: swingX - 10, y0: y1 - 8, y1: y1 - 4 }, { x0: swingX + 10, x1: swingX + 14, y0: y1 - 8, y1: y1 - 4 });
    out.attractions.push({ type: 'swing', x: swingX, y: y1 + 6, cx: swingX, cy: y1 - 6 });
    claim(rect, { x0: x0 + 12, x1: x0 + 34, y0: y1 - 26, y1: y1 - 18 });
  }

  function campfire(scene, rect) {
    const { out, item, claim } = scene;
    const fx = rect.x0 + 26, fy = rect.y0 + 30;
    out.paving.push({ x: fx, y: fy + 2, rx: 23, ry: 10, kind: 'dirt' });
    item('log', fx - 19, fy + 9, { flip: false });
    item('log', fx + 17, fy + 11, { flip: true });
    item('tent', rect.x1 - 14, rect.y1 - 2);
    out.lights.push({ x: fx, y: fy - 6, r: 84, col: '255,140,50', a: 0.78, flicker: true });
    out.fires.push({ x: fx, y: fy - 8 });
    out.attractions.push({ type: 'campfire', x: fx, y: fy + 13, cx: fx, cy: fy });
    claim(rect, { x0: rect.x1 - 28, x1: rect.x1, y0: rect.y1 - 22, y1: rect.y1 });
    out.obstacles.push({ x0: fx - 6, x1: fx + 6, y0: fy - 5, y1: fy + 3 });
  }

  function well(scene, rect) {
    scene.item('well', (rect.x0 + rect.x1) / 2, rect.y1);
    scene.claim(rect, { x0: rect.x0 + 2, x1: rect.x1 - 2, y0: rect.y1 - 14, y1: rect.y1 });
  }

  function flowerbed(scene, rect) {
    scene.item('flowerbed', (rect.x0 + rect.x1) / 2, rect.y1, { w: rect.x1 - rect.x0 });
    scene.claim(rect);
  }

  const MEADOW_BUILDERS = { field, playground, campfire, well, flowerbed };

  /* ---------- finding ground ---------- */
  /** `isFree(rect, roadPad)` and `findSpot(w, h)` for this world: open ground clear of buildings, features, water and the road. */
  function groundFinder(ctx, scene, rnd) {
    const { W, H, road, roadRadius, solids, lake, topLimit } = ctx;     // topLimit: features go no higher than this (the mountains are above)
    const isFree = (rect, roadPad = ROAD_CLEARANCE) =>
      rect.x0 >= WORLD_EDGE && rect.x1 <= W - WORLD_EDGE && rect.y0 >= topLimit && rect.y1 <= H - WORLD_EDGE &&
      !solids.some(s => rectsOverlap(rect, s, BUILDING_PAD)) &&
      !scene.out.footprints.some(f => rectsOverlap(rect, f, FEATURE_PAD)) &&
      !lake.hitsRect(rect, Town.lake.PAD.feature) &&
      road.every(p => distanceToRect(p, rect) >= roadRadius + roadPad);
    function findSpot(w, h) {
      for (let tries = 0; tries < TRIES_PER_FEATURE; tries++) {
        const x = WORLD_EDGE + w / 2 + rnd() * (W - 2 * WORLD_EDGE - w), y = topLimit + h + rnd() * (H - topLimit - WORLD_EDGE - h);
        const rect = standingRect(x, y, w, h);
        if (isFree(rect)) return rect;
      }
      return null;
    }
    return { isFree, findSpot };
  }

  /**
   * The biggest things pick their ground first: the farm, then any yard feature that had no yard, then the rest.
   * Each entry is { name, w, h, build(rect) }, so placing them needs to know nothing about what is being placed.
   */
  function meadowQueue(scene, unhoused) {
    const queue = [];
    scene.farmSigns.forEach(sign => {
      if (sign.length > MAX_CLIENT_SIGN) console.warn(`The stall plate "${sign}" is longer than ${MAX_CLIENT_SIGN} characters and will overlap its neighbour.`);
    });
    if (scene.farmSigns.length) {
      const barnWidth = scene.farmSigns.length * FARM.stall + 2 * FARM.wall;
      queue.push({ name: 'farm', w: barnWidth + FARM.margin, h: FARM.roofH + FARM.wallH + FARM.floorDepth + FARM.yardDepth + 6 + FARM.signRoom, build: rect => farmstead(scene, rect) });
    }
    unhoused.forEach(feature => queue.push({   // a yard feature with no yard: stand its yard on open ground instead
      name: feature.type, w: feature.w, h: feature.h,
      build: rect => YARD_BUILDERS[feature.type](scene, { x0: rect.x0, x1: rect.x1, b: rect.y1 - 4 })
    }));
    MEADOW_FEATURES.forEach(feature => queue.push({ name: feature.type, w: feature.w, h: feature.h, build: rect => MEADOW_BUILDERS[feature.type](scene, rect, feature) }));
    return queue;
  }

  function placeMeadowFeatures(queue, findSpot) {
    queue.forEach(feature => {
      const rect = findSpot(feature.w, feature.h);
      if (rect) feature.build(rect);
      else console.warn(`No room in the town for the ${feature.name} (it needs ${feature.w}x${feature.h}px of open ground); it was left out.`);
    });
  }

  /* ---------- benches and gap props ---------- */
  /** Benches beside the straight runs of road, alternating sides, always facing the road. */
  function placeBenches(scene, ctx, isFree) {
    const { road, roadRadius } = ctx;
    for (let i = 24, n = 0; i < road.length - 24; i += BENCH_EVERY, n++) {
      const a = road[i - 1], b = road[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const heading = (b.x - a.x) / len;                       // +1 where the road runs east, -1 west, 0 where it turns south
      if (Math.abs(heading) < 0.9) continue;                   // only along the straight runs, not the road's turns
      const offset = (n % 2 ? 1 : -1) * heading * (roadRadius + BENCH_SETBACK);   // + is south of the road, - is north
      const x = Math.round(road[i].x), y = Math.round(road[i].y + offset);
      const rect = standingRect(x, y + 4, BENCH.w, BENCH.h);
      if (!isFree(rect, 0)) continue;                           // a roadside bench sits right at the road's edge
      scene.item('bench', x, y, { facing: offset > 0 ? 'north' : 'south' });   // always facing the road
      scene.claim(rect);
    }
  }

  /* ---------- the signpost near the start ---------- */
  /* The signpost stands beside the road near the start, at the first clear spot from `signpostFrom`. */
  const WAYPOST = {
    setback: 42,          // from the road's centre line to the post's foot: its top (about 27px up) must stay clear of the road's edge (13)
    sides: [1, -1],       // south of the road first, then north
    sideways: 24,         // a target this close to straight ahead (in x) gets a straight arm, not an east or west one
    w: 40, h: 12,         // the footprint it needs, arms included
    search: 90, step: 3   // how far along the road to look, and in what steps (road points)
  };
  const WAYPOST_TARGETS = ['ranch', 'lake', 'oracle'];   // the arms, top to bottom; labels are data.scenery.waypost.labels (6 letters at most); props.js sizes the post to fit
  /** Which way an arm points to reach `to` from `from`: east, west, or straight south/north when it is nearly in line. */
  function armDirection(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    if (Math.abs(dx) < WAYPOST.sideways) return dy > 0 ? 's' : 'n';
    return dx > 0 ? 'e' : 'w';
  }

  /** A signpost pointing to the ranch, the lake and the oracle. Needs the farm placed first (it points at the ranch gate). It is only decoration, so with no room it is left out with a warning. */
  function placeWaypost(scene, ctx, isFree) {
    const targets = { oracle: ctx.oracle };
    if (scene.out.gate) targets.ranch = scene.out.gate;
    const lakeBounds = ctx.lake.bounds;
    if (lakeBounds) targets.lake = { x: (lakeBounds.x0 + lakeBounds.x1) / 2, y: (lakeBounds.y0 + lakeBounds.y1) / 2 };
    const { road } = ctx, last = Math.min(road.length - 1, ctx.signpostFrom + WAYPOST.search);
    for (let i = ctx.signpostFrom; i < last; i += WAYPOST.step) {
      for (const side of WAYPOST.sides) {
        const x = Math.round(road[i].x), y = Math.round(road[i].y + side * WAYPOST.setback);
        const rect = standingRect(x, y, WAYPOST.w, WAYPOST.h);
        if (!isFree(rect, 0)) continue;
        const arms = WAYPOST_TARGETS.filter(to => targets[to]).map(to => ({ to, dir: armDirection({ x, y }, targets[to]) }));
        scene.item('waypost', x, y, { arms });
        scene.claim(rect, { x0: x - 3, x1: x + 3, y0: y - 4, y1: y });   // only the post's foot blocks walkers
        return;
      }
    }
    console.warn('No clear spot beside the road near the start for the signpost; it was left out.');
  }

  /** A small prop in every gap between buildings: ordinary clutter in a narrow gap, something bigger in a pocket. */
  function placeGapProps(scene, gaps) {
    gaps.forEach((gap, i) => {
      const props = gap.pocket ? POCKET_PROPS : GAP_PROPS;
      scene.item(props[i % props.length], gap.x, gap.b + 1, { w: gap.w, facing: 'south' });   // `facing` only matters to a pocket bench
      if (gap.pocket) scene.out.obstacles.push({ x0: gap.x - 8, x1: gap.x + 8, y0: gap.b - 6, y1: gap.b + 1 });
    });
  }

  /**
   * ctx: { W, H, road, roadRadius, solids (building rects), lake (from lake.js: lake.hitsRect(rect, pad)), yards [{x0,x1,b}], gaps [{x (centre), w, b, pocket}], topLimit (no feature goes higher), farmSigns }
   * ctx.farmSigns: the short plate for each client (data.farm.clients[].sign); one stall and one bull each.
   * ctx.signpostFrom: the road index to start looking for a spot for the signpost; ctx.oracle: where the road ends. ctx.lake.bounds locates the lake.
   * Returns { footprints, obstacles, fields, paving, items, attractions, lights, fires, trees, farm, gate }.
   *   gate        null, or { x, y, w, rect } where the ranch fence has its gap; rect is what a shut gate blocks (see farm.js)
   *   farm        null, or { bulls: [{ index, sign, x, y }], farmer: { x, y, roam: { x, y } } } for farm.js to bring to life
   *   trees       trees the scenery wants planted ({ x, y, variant }); layout adds them to the random ones
   *   footprints  rects that trees and lamps must stay out of
   *   obstacles   rects the spirit, villagers and creatures can't walk through
   *   paving      ellipses painted on the ground under everything (plaza, sandpit, camp dirt)
   *   items       static things painted into the world, y-sorted: { type, x, y, ...extras }
   *   attractions things you can use: { type, x, y (where you stand), cx, cy (what is drawn), ... }
   * The order matters: yards claim ground first, the meadows avoid those claims (and share one random stream), the signpost comes after the farm (it points at the ranch gate), benches avoid everything, and gap props check nothing so they come last.
   */
  function plan(ctx) {
    const scene = createScene(ctx.farmSigns);
    const unhoused = placeYardFeatures(scene, ctx.yards);
    const { isFree, findSpot } = groundFinder(ctx, scene, mulberry(SEED));
    placeMeadowFeatures(meadowQueue(scene, unhoused), findSpot);
    placeWaypost(scene, ctx, isFree);
    placeBenches(scene, ctx, isFree);
    placeGapProps(scene, ctx.gaps);
    return scene.out;
  }

  return { plan, FARM };
})();
