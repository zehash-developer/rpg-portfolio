/* Where the scenery goes: the plaza with its fountain, the cafe, the flea market round its bonfire, the playground, the campfire,
   the farm fields, benches along the road, and the little things standing between buildings.
   This file only decides placement and returns plain data; props.js paints and animates it.

   Two kinds of ground are used:
   - Yards: the empty stretch of a row of buildings, beside the last house. These suit things with a front
     door on the road: the cafe, the flea market, the fountain plaza.
   - Meadows: any open ground clear of the road, the buildings and each other. These suit the fields,
     playground, campfire, wells and flower beds, found by trying random spots from a fixed seed.
   Everything is deterministic, but meadow features share one random stream in list order, so adding or
   removing a place can move where a field or the playground lands. Yard features are best-effort: a yard
   too narrow for its feature is warned about and the feature left out.

   Items (`plan().items`) are { type, x, y (their feet) } plus extras that depend on the type, which props.js ITEMS reads:
     bench       facing 'north' | 'south' (the way the sitter looks)
     table       umbrella (index into the umbrella colours)
     stall       canopy (index into the canopy colours), goods (index into the sets of wares)
     rug         colour (index into the rug colours)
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
  const TOP_EDGE = 70;
  const BUILDING_PAD = 14;                  // air between a meadow feature and any building
  const FEATURE_PAD = 8;                    // air between two features
  const ROAD_CLEARANCE = 10;                // air between a meadow feature and the road's edge
  const POND_PAD = 10;
  const TRIES_PER_FEATURE = 600;

  /* Yard features, in priority order: each takes the first yard (top of the town first) that is wide enough.
     Widths include side space. Reorder this list to move things around the town. */
  const YARD_FEATURES = [{ type: 'fountain', w: 76 }, { type: 'fleamarket', w: 140 }, { type: 'cafe', w: 124 }];
  const FLEA = { ringX: 50, ringY: 36, stalls: 8, centreRise: 46, groveRise: 30 };   // the stalls stand on this ellipse round the bonfire; one slot is left open for the entrance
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
  const FIELD_HAYSTACK_INSET = 12;          // a field is planted 22px short of its right edge to leave room for haystacks
  const FIELD_UNPLANTED = 22;

  /** Small things that fit in the narrow gap between two buildings (10px and up). */
  const GAP_PROPS = ['barrels', 'crates', 'flowerpots', 'woodpile', 'mailbox', 'haybale', 'laundry'];
  /** Things for the wider pockets some gaps open into (layout.js marks those gaps `pocket`). */
  const POCKET_PROPS = ['well', 'cart', 'garden', 'signpost', 'bench'];
  const CAFE_BUILDING_WIDTH = 66;

  const rectsOverlap = (a, b, pad) => a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;
  const distanceToRect = (p, r) => Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x1), Math.max(r.y0 - p.y, 0, p.y - r.y1));
  /** A rect `w` by `h`, centred on x, standing on y. */
  const standingRect = (x, y, w, h) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y });

  /**
   * ctx: { W, H, road, roadRadius, solids (building rects), pond, yards [{x0,x1,b}], gaps [{x (centre), w, b, pocket}] }
   * Returns { footprints, obstacles, fields, paving, items, attractions, lights, fires, trees }.
   *   trees       trees the scenery wants planted ({ x, y, variant }); layout adds them to the random ones
   *   footprints  rects that trees and lamps must stay out of
   *   obstacles   rects the spirit, villagers and creatures can't walk through
   *   paving      ellipses painted on the ground under everything (plaza, sandpit, camp dirt)
   *   items       static things painted into the world, y-sorted: { type, x, y, ...extras }
   *   attractions things you can use: { type, x, y (where you stand), cx, cy (what is drawn), ... }
   */
  function plan(ctx) {
    const rnd = mulberry(SEED);
    const out = { footprints: [], obstacles: [], fields: [], paving: [], items: [], attractions: [], lights: [], fires: [], trees: [] };
    const { W, H, road, roadRadius, solids, pond } = ctx;
    const pondRect = { x0: pond.x - pond.rx, x1: pond.x + pond.rx, y0: pond.y - pond.ry, y1: pond.y + pond.ry };

    const claim = (rect, obstacle) => { out.footprints.push(rect); if (obstacle) out.obstacles.push(obstacle); };
    const item = (type, x, y, extra) => out.items.push(Object.assign({ type, x, y }, extra));

    /* ---- yards: things with a front on the road ---- */
    function cafe(yard) {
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
    function fleamarket(yard) {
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

    function fountain(yard) {
      const cx = (yard.x0 + yard.x1) / 2, b = yard.b, cy = b - 20;
      claim({ x0: cx - 40, x1: cx + 40, y0: b - 40, y1: b + 3 }, { x0: cx - 20, x1: cx + 20, y0: cy - 8, y1: cy + 9 });
      out.paving.push({ x: cx, y: cy, rx: 38, ry: 17, kind: 'plaza' });
      item('bench', cx - 32, cy + 8, { facing: 'south' });
      item('bench', cx + 32, cy + 8, { facing: 'south' });
      out.lights.push({ x: cx, y: cy - 10, r: 44, col: '126,231,245', a: 0.32 });
      out.attractions.push({ type: 'fountain', x: cx, y: cy + 14, cx, cy });
    }

    const YARD_BUILDERS = { cafe, fleamarket, fountain };
    const openYards = [...ctx.yards];     // top of the town first
    YARD_FEATURES.forEach(feature => {
      const i = openYards.findIndex(yard => yard.x1 - yard.x0 >= feature.w);
      if (i >= 0) YARD_BUILDERS[feature.type](openYards.splice(i, 1)[0]);
      else console.warn(`No yard beside a row of buildings is wide enough for the ${feature.type} (${feature.w}px); it was left out.`);
    });

    /* ---- meadows: anywhere open ---- */
    const isFree = (rect, roadPad = ROAD_CLEARANCE) =>
      rect.x0 >= WORLD_EDGE && rect.x1 <= W - WORLD_EDGE && rect.y0 >= TOP_EDGE && rect.y1 <= H - WORLD_EDGE &&
      !solids.some(s => rectsOverlap(rect, s, BUILDING_PAD)) &&
      !out.footprints.some(f => rectsOverlap(rect, f, FEATURE_PAD)) &&
      !rectsOverlap(rect, pondRect, POND_PAD) &&
      road.every(p => distanceToRect(p, rect) >= roadRadius + roadPad);

    function findSpot(w, h) {
      for (let tries = 0; tries < TRIES_PER_FEATURE; tries++) {
        const x = WORLD_EDGE + w / 2 + rnd() * (W - 2 * WORLD_EDGE - w), y = TOP_EDGE + h + rnd() * (H - TOP_EDGE - WORLD_EDGE - h);
        const rect = standingRect(x, y, w, h);
        if (isFree(rect)) return rect;
      }
      return null;
    }

    const MEADOW_BUILDERS = {
      field(rect, feature) {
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
      },
      playground(rect) {
        const { x0, y1 } = rect;
        out.paving.push({ x: x0 + 20, y: y1 - 12, rx: 19, ry: 8, kind: 'sand' });
        item('slide', x0 + 22, y1 - 22);
        item('seesaw', x0 + 48, y1 - 8);
        const swingX = x0 + 72;
        out.obstacles.push({ x0: swingX - 14, x1: swingX - 10, y0: y1 - 8, y1: y1 - 4 }, { x0: swingX + 10, x1: swingX + 14, y0: y1 - 8, y1: y1 - 4 });
        out.attractions.push({ type: 'swing', x: swingX, y: y1 + 6, cx: swingX, cy: y1 - 6 });
        claim(rect, { x0: x0 + 12, x1: x0 + 34, y0: y1 - 26, y1: y1 - 18 });
      },
      campfire(rect) {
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
      },
      well(rect) { item('well', (rect.x0 + rect.x1) / 2, rect.y1); claim(rect, { x0: rect.x0 + 2, x1: rect.x1 - 2, y0: rect.y1 - 14, y1: rect.y1 }); },
      flowerbed(rect) { item('flowerbed', (rect.x0 + rect.x1) / 2, rect.y1, { w: rect.x1 - rect.x0 }); claim(rect); }
    };
    MEADOW_FEATURES.forEach(feature => {
      const rect = findSpot(feature.w, feature.h);
      if (rect) MEADOW_BUILDERS[feature.type](rect, feature);
      else console.warn(`No room in the town for a ${feature.type}; it was left out.`);
    });

    /* ---- benches facing the road ---- */
    for (let i = 24, n = 0; i < road.length - 24; i += BENCH_EVERY, n++) {
      const a = road[i - 1], b = road[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const heading = (b.x - a.x) / len;                       // +1 where the road runs east, -1 west, 0 where it turns south
      if (Math.abs(heading) < 0.9) continue;                   // only along the straight runs, not the road's turns
      const offset = (n % 2 ? 1 : -1) * heading * (roadRadius + BENCH_SETBACK);   // + is south of the road, - is north
      const x = Math.round(road[i].x), y = Math.round(road[i].y + offset);
      const rect = standingRect(x, y + 4, BENCH.w, BENCH.h);
      if (!isFree(rect, 0)) continue;                           // a roadside bench sits right at the road's edge
      item('bench', x, y, { facing: offset > 0 ? 'north' : 'south' });   // always facing the road
      claim(rect);
    }

    /* ---- between the buildings ---- */
    ctx.gaps.forEach((gap, i) => {
      const props = gap.pocket ? POCKET_PROPS : GAP_PROPS;
      item(props[i % props.length], gap.x, gap.b + 1, { w: gap.w, facing: 'south' });   // `facing` only matters to a pocket bench
      if (gap.pocket) out.obstacles.push({ x0: gap.x - 8, x1: gap.x + 8, y0: gap.b - 6, y1: gap.b + 1 });
    });

    return out;
  }

  return { plan };
})();
