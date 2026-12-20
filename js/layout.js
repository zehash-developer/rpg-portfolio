/* Turns the content data into a town: road, buildings, trees, lamps and collision.
   The town is a switchback. Buildings stand shoulder to shoulder along the road, the road turns at the end of
   each row, and the Oracle waits at the very end. What each building looks like is decided in design.js, and
   the scenery, lake and mountains are planned in scenery.js, lake.js and cliffs.js; this file only decides where
   the town's own parts go.

   Town.buildWorld(data) is a pipeline of small steps, in this order (see the function at the bottom):
     rows -> width -> mountains -> placeRows -> road -> stops (assemble, shape, lights)
          -> lake -> scenery -> trees -> lamps -> collision
   Steps that change what they are given: shapeStops (fills in the stops) and placeLamps (adds its lamps' lights to `lights`).
   The final order of `lights` is stop lights, scenery lights, then lamp lights.

   The world it returns: W, H, rows (the row count), road, stops, ranchGate (the ranch's gate, { open, stopsNeeded, x, y, w, rect, standAt }, or null; not the town gate stop), oracle (the last stop), spawn, lake, cliffs, trees,
   lamps, lights, chimneys, scenery, sceneryText, and the functions blocked, nearestRoadIndex, stopAt, stopNear, clampToWorld. */
Town.buildWorld = (() => {
  const { clamp, mulberry } = Town.gfx;

  /* ---- random seeds: they make the town the same on every load (scenery.js has its own, SEED). Changing the
     content or a seed still moves things, because later draws depend on earlier results. Never add, remove or
     reorder an rnd() call inside a loop without re-running tools/fingerprint.js and comparing. ---- */
  const TREE_SEED = 7, GAP_SEED = 53, DESIGN_SEED = 31;

  /* ---- rows of buildings ---- */
  const MAX_PER_ROW = 4;
  const GAP_MIN = 10, GAP_SPREAD = 12;      // pixels between neighbours; below 10 their collision boxes would merge
  const POCKET_CHANCE = 0.25, POCKET_GAP = 30;
  const YARD_PAD = 18, YARD_MIN = 76;       // empty stretch beside a row's last building: gap to it, and the narrowest worth using
  const SIDE_MARGIN = 70;                   // world edge to the first building: room for the road to turn
  const GATE_X = 62, GATE_SPACE = 28;       // the gate stands left of the first building on row 0
  const MIN_WORLD_WIDTH = 460;              // keeps the world wide enough for the oracle, the countryside and the lake even in a tiny town
  const MAX_SIGN = 9;
  const SIGNPOST_ROAD_INDEX = 8;            // the start signpost goes at the first clear spot beside the road from this point on, just past the spawn

  /* ---- the vertical layout, top to bottom: mountains, rows of houses, the oracle's forecourt, countryside ---- */
  const ROAD_PAD = 45;
  const ROAD_RADIUS = 13;                   // half the painted road width; art.js draws the road with discs this big
  const DOOR_SETBACK = 20;                  // a building's base sits this far above the road centre line
  const ROW_CLEARANCE = 12;                 // air between the tallest roof and the road above it
  /* Rows are spaced so the tallest building design.js can produce still clears the road above it. */
  const ROW_GAP = Town.design.MAX_FACADE_HEIGHT + DOOR_SETBACK + ROAD_RADIUS + ROW_CLEARANCE;
  const CLIFF_BAND = 130;                   // the strip of mountains along the top of the world (cliffs.js paints it)
  const SCENERY_BELOW_CLIFF = 20;           // scenery features keep this far below the mountain band
  const CLIFF_TREE_PAD = 6;                 // a tree's base keeps this far below the cliff's foot
  const FIRST_ROAD_Y = ROW_GAP + CLIFF_BAND;   // the mountains, then the same headroom above the first row of buildings
  const ORACLE_FORECOURT = 90;              // land below the last road: the Oracle's own space
  const COUNTRYSIDE_DEPTH = 330;            // open land below that: room for the farm, the fields, the camp and the playground

  /* ---- stops: reach, windows, chimneys ---- */
  const DOOR_REACH = 20;
  const ORACLE_REACH = 30;
  const SAGE_OFFSET = { dx: 112, dy: 14 };  // Hashim the sage stands on the road just east of the Oracle's steps (people.js places him here)
  const GROUND_WINDOW_OFFSET = [22, 34];    // [min, max] distance of a ground-floor window from the door line
  const UPPER_WINDOW_SPACING = 28;          // widest gap between the centres of neighbouring upper-floor windows
  const TOWER_WINDOW_OFFSET = 10;           // a tower's two windows sit this far either side of its centre (panes 14px wide with frame)
  const UPPER_WINDOW_WALL_MARGIN = 10;      // keeps the outer pane (7px from its centre) clear of the wall's shaded edge
  const CHIMNEY_HEIGHT = 12;

  /* ---- trees and lamps ---- */
  const TREE_CROWN = 36;                    // how far a tree's leaves rise above its base (the sprite is 36 tall)
  const TREE_ROAD_CLEARANCE = 26;           // a tree's base keeps this far from the road's centre line
  const TREE_SPACING = 17;
  const TREE_TRIES = 9000;
  const LAMP_SPACING = 16;                  // road points between lamps, about 100px
  const LAMP_HEAD_HEIGHT = 17;              // the bulb sits this far above the lamp's base
  const LAMP_ROAD_CLEARANCE = 17;           // road radius (13) plus a margin: neither base nor bulb may overlap the road
  const LAMP_OFFSETS = { from: 18, to: 46, step: 2 };

  const roadY = row => FIRST_ROAD_Y + row * ROW_GAP;
  const rowDir = row => (row % 2 === 0 ? 1 : -1);       // east on even rows, west on odd

  /* ---------- rows of buildings ---------- */
  function warnAboutLongSigns(places) {
    places.forEach(place => {
      if (place.sign && place.sign.length > MAX_SIGN) console.warn(`Sign "${place.sign}" is longer than ${MAX_SIGN} characters and will be cut off.`);
    });
  }

  /** Spread the places evenly over as few rows as fit them, so the last row is never a lone building. Returns arrays of place indexes. */
  function splitIntoRows(count) {
    const rowCount = Math.max(1, Math.ceil(count / MAX_PER_ROW));
    const rows = [];
    let next = 0;
    for (let r = 0; r < rowCount; r++) {
      const size = Math.floor(count / rowCount) + (r < count % rowCount ? 1 : 0);
      rows.push(Array.from({ length: size }, () => next++));
    }
    return rows;
  }

  /** The gap after each building in each row: mostly narrow, now and then a wider pocket (see scenery.js). Whole pixels keep the world width an integer. */
  function rollGaps(rows, gapRoll) {
    const rollGap = () => (gapRoll() < POCKET_CHANCE ? POCKET_GAP : GAP_MIN + Math.round(gapRoll() * GAP_SPREAD));
    return rows.map(row => row.slice(1).map(rollGap));
  }

  /** The world is as wide as its widest row plus the margins (and the gate's space on row 0). */
  function measureWidth(rows, gaps, looks) {
    const rowWidth = (row, r) => row.reduce((sum, i) => sum + looks[i].w, 0) + gaps[r].reduce((sum, g) => sum + g, 0);
    return Math.max(MIN_WORLD_WIDTH, ...rows.map((row, r) => rowWidth(row, r) + 2 * SIDE_MARGIN + (r === 0 ? GATE_SPACE : 0)));
  }

  /**
   * Where each building stands. East-bound rows grow from the left edge, west-bound from the right.
   * Returns slots (each place's centre x and row), gapSpots (the space between neighbours: { x (centre), w, b (base y), pocket })
   * and yards (the empty stretch beside each row's last building: { x0, x1, b }).
   */
  function placeRows(rows, gaps, looks, W) {
    const slots = [], gapSpots = [], yards = [];
    rows.forEach((row, r) => {
      const east = rowDir(r) > 0, dir = east ? 1 : -1, b = roadY(r) - DOOR_SETBACK;
      let edge = east ? SIDE_MARGIN + (r === 0 ? GATE_SPACE : 0) : W - SIDE_MARGIN;
      row.forEach((placeIndex, i) => {
        const { w } = looks[placeIndex];
        const gap = gaps[r][i] || 0;
        slots[placeIndex] = { x: Math.round(edge + dir * w / 2), row: r };
        edge += dir * (w + gap);
        if (gap) gapSpots.push({ x: Math.round(edge - dir * gap / 2), w: gap, b, pocket: gap === POCKET_GAP });
      });
      if (!row.length) return;
      const x0 = east ? edge + YARD_PAD : SIDE_MARGIN, x1 = east ? W - SIDE_MARGIN : edge - YARD_PAD;
      if (x1 - x0 >= YARD_MIN) yards.push({ x0, x1, b });
    });
    return { slots, gapSpots, yards };
  }

  /* ---------- the road: a list of points the spirit can auto-walk along ---------- */
  function buildRoad(rowCount, W, finalY) {
    const road = [];
    const wiggle = x => 5 * Math.sin(x / 90);
    const pushHorizontal = (x0, x1, y) => {
      const d = x1 > x0 ? 6 : -6;
      for (let x = x0; d > 0 ? x <= x1 : x >= x1; x += d) road.push({ x, y: y + wiggle(x) });
    };
    const pushVertical = (x, y0, y1) => {
      for (let y = y0; y <= y1; y += 6) road.push({ x: x + 5 * Math.sin(y / 70), y });
    };
    let endX = ROAD_PAD;
    for (let r = 0; r < rowCount; r++) {
      const east = rowDir(r) > 0;
      const startX = east ? ROAD_PAD : W - ROAD_PAD;
      endX = east ? W - ROAD_PAD : ROAD_PAD;
      pushHorizontal(startX, endX, roadY(r));
      pushVertical(endX, roadY(r) + 6, roadY(r + 1));
    }
    pushHorizontal(endX, W / 2, finalY);
    return road;
  }

  /** The two questions the rest of the world asks of the road. */
  function roadTools(road) {
    const nearestRoadIndex = (x, y) => {
      let best = 0, bestD = Infinity;
      road.forEach((p, i) => {
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      });
      return best;
    };
    const roadDistance = (x, y) => {
      let bestD = Infinity;
      for (let i = 0; i < road.length; i += 2) {
        const d = (road[i].x - x) ** 2 + (road[i].y - y) ** 2;
        if (d < bestD) bestD = d;
      }
      return Math.sqrt(bestD);
    };
    return { nearestRoadIndex, roadDistance };
  }

  /* ---------- stops: the gate, one building per place, and the oracle ---------- */
  /* A stop is a merge of three owners' fields, listed here because nothing else does:
       content.js   kind, sign, title, org, when, blurb, points, tags, scrolls (and any override)
       design.js    kind (corrected), w, storeys, style, wallH, roofH, wall, roof, texture,
                    doorColor, awning, shutters, flowers          (buildings only)
       layout.js    id, index, x, b (base y), windows, chimney, rect (collision box), anchor
                    (where the spirit stands at the door), markerY (id, x, b come from assembleStops; the rest from shapeStops); the oracle also gets braziers, orb, sageSpot (shapeOracle)
     buildings.js reads them all, so adding a field means adding it in one of these three places. */
  function assembleStops(data, places, looks, slots, W, finalY) {
    const stops = [Object.assign({}, data.gate, { id: 'gate', kind: 'gate', verb: 'Read the sign', x: GATE_X, b: roadY(0) - 18, w: 30 })];
    const usedIds = new Set(['gate', 'oracle']);
    const makeId = (place, n) => {
      const base = place.id || String(place.sign || place.title || 'place').toLowerCase().replace(/\W+/g, '-');
      const id = usedIds.has(base) ? `${base}-${n}` : base;
      usedIds.add(id);
      return id;
    };
    places.forEach((place, n) => {
      stops.push(Object.assign({}, place, looks[n], { id: makeId(place, n), x: slots[n].x, b: roadY(slots[n].row) - DOOR_SETBACK }));   // id last: a duplicate explicit `place.id` must not win
    });
    stops.push(Object.assign({}, data.oracle, {
      id: 'oracle', kind: 'oracle', sign: 'ORACLE', verb: 'Approach the Oracle',
      title: 'The Oracle', org: 'End of the road',
      x: W / 2, b: finalY - 18, w: 150
    }));
    return stops;
  }

  /** Top-left corners of the 10x10 window panes: ground floor beside the door, then the upper floor. */
  function windowSpots(s) {
    const spots = [];
    const groundY = s.b - Town.design.GROUND_WINDOW_RISE;
    const offset = clamp(s.w / 2 - 14, GROUND_WINDOW_OFFSET[0], GROUND_WINDOW_OFFSET[1]);
    if (s.w >= Town.design.NARROW_WIDTH) [-offset, offset].forEach(dx => spots.push({ x: s.x + dx - 5, y: groundY }));
    const { NARROW_WIDTH, WIDE_WIDTH, FLOOR_RISE } = Town.design;
    /* Towers (narrow walls) get a pair of windows on every upper floor. Any wider two-floor building gets a row
       of three on its upper floor; taller buildings get three only when wide, otherwise two. */
    const spacing = Math.min(UPPER_WINDOW_SPACING, s.w / 2 - UPPER_WINDOW_WALL_MARGIN);
    const row = [-spacing, 0, spacing];
    const pairAt = dx => [-dx, dx];
    const columns = s.w < NARROW_WIDTH ? pairAt(TOWER_WINDOW_OFFSET)
      : s.storeys === 2 || s.w >= WIDE_WIDTH ? row
      : pairAt(offset);
    for (let floor = 1; floor < s.storeys; floor++) {
      columns.forEach(dx => spots.push({ x: s.x + dx - 5, y: groundY - FLOOR_RISE * floor }));
    }
    return spots;
  }

  /** Stands a chimney on the roof slope, alternating sides so a street doesn't look stamped. */
  function chimneyFor(s, n) {
    const side = n % 2 ? 1 : -1;
    const dx = Math.round(side * (s.w / 2) * (0.35 + ((n * 7) % 5) * 0.1));
    const row = Town.roofs.surfaceRow(s.style, s.w, s.roofH, dx);
    const baseY = Town.roofs.rowY(s.b - s.wallH, s.roofH, row) + 2;   // sunk 2px into the slope so it doesn't float
    return { x: s.x + dx, baseY, topY: baseY - CHIMNEY_HEIGHT };
  }

  /** Gives every stop its size, windows, chimney and collision box. Returns the collision boxes and the chimney smoke spots. */
  function shapeStops(stops) {
    const solids = [], chimneys = [];
    stops.forEach((s, i) => {
      s.index = i;
      if (s.kind === 'oracle') { s.wallH = 60; s.roofH = 34; shapeOracle(s); }
      else if (s.kind === 'gate') { s.wallH = 34; s.roofH = 0; }
      else {
        s.windows = windowSpots(s);
        if (s.kind !== 'store' && Town.roofs.hasChimney(s.style)) {
          s.chimney = chimneyFor(s, i);
          chimneys.push({ x: s.chimney.x, y: s.chimney.topY - 4 });
        }
      }
      const halfW = s.w / 2 + (s.kind === 'gate' ? 2 : 5);
      s.rect = { x0: s.x - halfW, x1: s.x + halfW, y0: s.b - s.wallH - s.roofH - (s.kind === 'oracle' ? 10 : 4), y1: s.b };
      s.anchor = { x: s.x, y: s.b + (s.kind === 'oracle' ? 16 : 13) };
      s.markerY = s.rect.y0 - 10;
      solids.push(s.rect);
    });
    return { solids, chimneys };
  }

  /** The oracle's own geometry, set in shapeStops: its braziers, its orb and where the sage stands (people.js reads sageSpot). */
  function shapeOracle(s) {
    const x0 = s.x - s.w / 2;
    s.braziers = [{ x: x0 - 11, y: s.b - 19 }, { x: x0 + s.w + 11, y: s.b - 19 }];
    s.orb = { x: s.x, y: s.b - 108 };
    s.sageSpot = { x: s.x + SAGE_OFFSET.dx, y: s.b + SAGE_OFFSET.dy };
  }

  /** The lights of the stops: the gate, every lit window, and the oracle's orb, braziers and the sage's faint glow. Read-only: needs shapeStops to have run. */
  function lightsFor(stops) {
    const lights = [];
    stops.forEach(s => {
      if (s.kind === 'gate') {
        [s.x - 12, s.x + 14].forEach(lx => lights.push({ x: lx, y: s.b - 36, r: 30, col: '126,231,245', a: 0.4 }));
      } else if (s.kind === 'oracle') {
        lights.push({ x: s.sageSpot.x, y: s.sageSpot.y - 12, r: 44, col: '200,170,255', a: 0.5 });
        lights.push({ x: s.x, y: s.b - 24, r: 60, col: '217,79,140', a: 0.7 });
        lights.push({ x: s.x, y: s.b - 100, r: 90, col: '126,231,245', a: 0.6 });
        s.braziers.forEach(br => lights.push({ x: br.x, y: br.y - 2, r: 40, col: '255,150,60', a: 0.6, flicker: true }));
      } else {
        s.windows.forEach(spot => lights.push({ x: spot.x + 5, y: spot.y + 5, r: 24, col: '255,200,110', a: 0.45 }));
      }
    });
    return lights;
  }

  /* ---------- trees and lamps, fitted in around everything else ---------- */
  /** Is this point near any scenery feature? Pads are how far past the feature's rect to look, to the sides, above and below. */
  const nearScenery = scenery => (x, y, padX, padTop, padBottom) =>
    scenery.footprints.some(f => x > f.x0 - padX && x < f.x1 + padX && y > f.y0 - padTop && y < f.y1 + padBottom);

  /** Planted trees (from scenery) first, then random ones wherever the road, buildings, water, mountains and scenery leave room. */
  function scatterTrees(env, rnd) {
    const { W, H, roadDistance, solids, lake, cliffs, scenery, near } = env;
    const trees = scenery.trees.map(t => ({ x: Math.round(t.x), y: Math.round(t.y), variant: t.variant }));   // planted on purpose; the scatter fills in around them
    const target = Math.round((W * H) / 6500);
    for (let tries = 0; trees.length < target && tries < TREE_TRIES; tries++) {
      const x = 14 + rnd() * (W - 28), y = 26 + rnd() * (H - 40);
      if (roadDistance(x, y) < TREE_ROAD_CLEARANCE) continue;
      if (solids.some(r => x > r.x0 - 18 && x < r.x1 + 18 && y > r.y0 - 14 && y < r.y1 + 22)) continue;
      if (lake.contains(x, y, Town.lake.PAD.tree) || cliffs.contains(x, y, CLIFF_TREE_PAD)) continue;
      if (near(x, y, 16, 18, TREE_CROWN)) continue;   // a tree's crown rises above its base, so a tree just below a feature would grow over it
      if (trees.some(t => Math.hypot(t.x - x, t.y - y) < TREE_SPACING)) continue;
      const roll = rnd();
      const variant = roll < 0.62 ? 0 : roll < 0.8 ? 1 : roll < 0.92 ? 2 : 3;
      trees.push({ x: Math.round(x), y: Math.round(y), variant });
    }
    return trees.sort((a, b) => a.y - b.y);
  }

  /** The nearest spot along a side of the road where both the lamp's base and its bulb clear the road surface. */
  function lampSpotBeside(point, normal, side, roadDistance) {
    for (let off = LAMP_OFFSETS.from; off <= LAMP_OFFSETS.to; off += LAMP_OFFSETS.step) {
      const x = Math.round(point.x + normal.x * off * side), y = Math.round(point.y + normal.y * off * side);
      const clear = roadDistance(x, y) >= LAMP_ROAD_CLEARANCE && roadDistance(x, y - LAMP_HEAD_HEIGHT) >= LAMP_ROAD_CLEARANCE;
      if (clear) return { x, y };
    }
    return null;
  }

  /** Lamps along the road, alternating sides, wherever there is room beside it. Adds each lamp's light to `lights`. */
  function placeLamps(env, trees, lights) {
    const { road, roadDistance, solids, lake, near } = env;
    const fits = ({ x, y }) =>
      !solids.some(r => x > r.x0 - 6 && x < r.x1 + 6 && y > r.y0 && y < r.y1 + 8) &&
      !trees.some(t => Math.hypot(t.x - x, t.y - y) < 10) &&
      !near(x, y, 4, 22, 4) &&
      !lake.contains(x, y, Town.lake.PAD.lamp);
    const lamps = [];
    for (let i = 14; i < road.length - 8; i += LAMP_SPACING) {
      const a = road[i - 1], b = road[i + 1];
      const len = Math.hypot(b.y - a.y, b.x - a.x) || 1;
      const normal = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
      const preferred = lamps.length % 2 ? 1 : -1;
      const spot = [preferred, -preferred].map(side => lampSpotBeside(road[i], normal, side, roadDistance)).find(s => s && fits(s));
      if (!spot) continue;
      lamps.push(spot);
      lights.push({ x: spot.x, y: spot.y - LAMP_HEAD_HEIGHT + 1, r: 46, col: '255,176,70', a: 0.55, flicker: true });
    }
    return lamps;
  }

  /* ---------- collision and the two questions about doors ---------- */
  function makeCollision(env, trees, stops) {
    const { W, H, solids, lake, cliffs, scenery, ranchGate } = env;
    /* `trees` must be sorted by y (scatterTrees does that): the loop stops at the first tree below the point. */
    const treeBlocks = (x, y) => {
      for (const t of trees) {
        if (Math.abs(t.x - x) < 7 && y > t.y - 3 && y < t.y + 4) return true;
        if (t.y > y + 10) break;
      }
      return false;
    };
    const blocked = (x, y) => {
      if (x < 10 || x > W - 10 || y < 24 || y > H - 10) return true;
      if (cliffs.contains(x, y, 2)) return true;                          // the mountains are a wall
      if (lake.contains(x, y, Town.lake.PAD.walk) && !lake.onDock(x, y)) return true;     // water blocks you, except on the dock
      for (const r of solids) {
        if (x > r.x0 - 3 && x < r.x1 + 3 && y > r.y0 + 8 && y < r.y1 + 2) return true;
      }
      if (scenery.obstacles.some(r => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1)) return true;
      if (ranchGate && !ranchGate.open && x > ranchGate.rect.x0 && x < ranchGate.rect.x1 && y > ranchGate.rect.y0 && y < ranchGate.rect.y1) return true;   // a shut ranch gate
      return treeBlocks(x, y);
    };
    /** The building whose clickable footprint contains this world point. */
    const stopAt = (x, y) => stops.find(s => x > s.rect.x0 - 4 && x < s.rect.x1 + 4 && y > s.rect.y0 - 12 && y < s.rect.y1 + 6);
    /** The stop whose door the player is standing at, if any. */
    const stopNear = p => stops.find(s =>
      Math.abs(p.x - s.x) < (s.kind === 'oracle' ? ORACLE_REACH : DOOR_REACH) && p.y > s.b - 2 && p.y < s.b + 30);
    return { blocked, stopAt, stopNear };
  }

  /* ---------- the pipeline ---------- */
  return function buildWorld(data) {
    const design = Town.design.createDesigner(DESIGN_SEED);
    const places = data.places || [];
    warnAboutLongSigns(places);
    const looks = places.map(place => design(place));

    const rows = splitIntoRows(places.length);
    const gaps = rollGaps(rows, mulberry(GAP_SEED));
    const W = measureWidth(rows, gaps, looks);
    const rowCount = rows.length;
    const finalY = roadY(rowCount);
    const H = finalY + ORACLE_FORECOURT + COUNTRYSIDE_DEPTH;
    const cliffs = Town.cliffs.plan(W, CLIFF_BAND);
    const { slots, gapSpots, yards } = placeRows(rows, gaps, looks, W);

    const road = buildRoad(rowCount, W, finalY);
    const { nearestRoadIndex, roadDistance } = roadTools(road);

    const stops = assembleStops(data, places, looks, slots, W, finalY);
    const { solids, chimneys } = shapeStops(stops);
    const lights = lightsFor(stops);

    const lake = Town.lake.plan(W, H);        // fills the south-east corner
    const farmSigns = ((data.farm && data.farm.clients) || []).map(client => client.sign);
    const scenery = Town.scenery.plan({ W, H, road, roadRadius: ROAD_RADIUS, solids, lake, yards, gaps: gapSpots, farmSigns, topLimit: CLIFF_BAND + SCENERY_BELOW_CLIFF, signpostFrom: SIGNPOST_ROAD_INDEX, oracle: { x: W / 2, y: finalY } });
    /* The ranch gate: `open` and `stopsNeeded` are written only by refreshGate in main.js; collision (below) and farm.js's RanchGate only read them. */
    const ranchGate = scenery.gate && Object.assign({ open: false, stopsNeeded: 0 }, scenery.gate);
    lights.push(...scenery.lights);

    const env = { W, H, road, roadDistance, solids, lake, cliffs, scenery, ranchGate, near: nearScenery(scenery) };
    const trees = scatterTrees(env, mulberry(TREE_SEED));
    const lamps = placeLamps(env, trees, lights);
    const { blocked, stopAt, stopNear } = makeCollision(env, trees, stops);

    return {
      W, H, rows: rowCount, road, stops, ranchGate, lake, cliffs, trees, lamps, lights, chimneys, scenery,
      sceneryText: data.scenery || {},     // what the attractions say, kept with the world so painters and actors read the same copy
      oracle: stops[stops.length - 1], spawn: road[4],
      blocked, nearestRoadIndex, stopAt, stopNear,
      clampToWorld: (x, y) => ({ x: clamp(x, 12, W - 12), y: clamp(y, 26, H - 12) })
    };
  };
})();
