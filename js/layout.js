/* Turns the content data into a town: road, buildings, trees, lamps and collision.
   The town is a switchback. Houses sit in rows of three along the road,
   the road turns at the end of each row, and the Oracle waits at the very end. */
Town.buildWorld = function buildWorld(data) {
  const { clamp, mulberry } = Town.gfx;
  const rnd = mulberry(7);

  const COLS = 3;
  const SPACING = 170;
  const MARGIN = 150;
  const ROW_GAP = 190;
  const ROAD_PAD = 45;
  const FIRST_ROAD_Y = 190;
  const MAX_SIGN = 9;
  const DOOR_REACH = 20;
  const ORACLE_REACH = 30;

  const WORK_STYLES = [
    { wall: '#c98a5b', roof: '#a63d4a', style: 'gable' },
    { wall: '#7e9bb8', roof: '#3d4f88', style: 'gable' },
    { wall: '#b9a56a', roof: '#4f8a5e', style: 'cone' },
    { wall: '#a77ab5', roof: '#e0813f', style: 'gable' }
  ];
  const KIND_STYLES = {
    education: { wall: '#8a6fa8', roof: '#5a3f7d', style: 'cone' },
    project: { wall: '#d8c7a0', roof: '#2f7d7a', style: 'flat' }
  };

  const places = data.places || [];
  const rows = Math.max(1, Math.ceil(places.length / COLS));
  const W = MARGIN * 2 + (COLS - 1) * SPACING;
  const roadY = row => FIRST_ROAD_Y + row * ROW_GAP;
  const finalY = roadY(rows);
  const H = finalY + 90;
  const rowDir = row => (row % 2 === 0 ? 1 : -1);

  /* ---- road: a list of points the spirit can auto-walk along ---- */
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
  for (let r = 0; r < rows; r++) {
    const east = rowDir(r) > 0;
    const startX = east ? ROAD_PAD : W - ROAD_PAD;
    endX = east ? W - ROAD_PAD : ROAD_PAD;
    pushHorizontal(startX, endX, roadY(r));
    pushVertical(endX, roadY(r) + 6, roadY(r + 1));
  }
  pushHorizontal(endX, W / 2, finalY);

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

  /* ---- stops: gate, one building per place, oracle ---- */
  const stops = [];
  stops.push(Object.assign({}, data.gate, {
    id: 'gate', kind: 'gate', verb: 'Read the sign',
    x: 75, b: roadY(0) - 18, w: 30
  }));
  let workCount = 0;
  const usedIds = new Set(['gate', 'oracle']);
  const makeId = (place, n) => {
    const base = place.id || String(place.sign || place.title || 'place').toLowerCase().replace(/\W+/g, '-');
    const id = usedIds.has(base) ? `${base}-${n}` : base;
    usedIds.add(id);
    return id;
  };
  places.forEach((place, n) => {
    if (place.sign && place.sign.length > MAX_SIGN) console.warn(`Sign "${place.sign}" is longer than ${MAX_SIGN} characters and will be cut off.`);
    if (!KIND_STYLES[place.kind] && place.kind !== 'work') console.warn(`Unknown kind "${place.kind}" on "${place.title}"; drawing it as a work building.`);
    const row = Math.floor(n / COLS), col = n % COLS;
    const x = rowDir(row) > 0 ? MARGIN + col * SPACING : W - MARGIN - col * SPACING;
    const defaults = place.kind === 'work'
      ? WORK_STYLES[workCount++ % WORK_STYLES.length]
      : KIND_STYLES[place.kind] || WORK_STYLES[0];
    stops.push(Object.assign({ id: makeId(place, n), w: 84 }, defaults, place, { x, b: roadY(row) - 20 }));
  });
  stops.push(Object.assign({}, data.oracle, {
    id: 'oracle', kind: 'oracle', sign: 'ORACLE', verb: 'Approach the Oracle',
    title: 'The Oracle', org: 'End of the road',
    x: W / 2, b: finalY - 18, w: 150
  }));

  const solids = [];
  stops.forEach((s, i) => {
    s.i = i;
    if (s.kind === 'oracle') { s.wallH = 60; s.roofH = 34; }
    else if (s.kind === 'gate') { s.wallH = 34; s.roofH = 0; }
    else { s.wallH = 46; s.roofH = s.style === 'flat' ? 10 : 24; }
    const halfW = s.w / 2 + (s.kind === 'gate' ? 2 : 5);
    s.rect = { x0: s.x - halfW, x1: s.x + halfW, y0: s.b - s.wallH - s.roofH - (s.kind === 'oracle' ? 10 : 4), y1: s.b };
    s.roadIndex = nearestRoadIndex(s.x, s.b + 14);
    s.anchor = { x: s.x, y: s.b + (s.kind === 'oracle' ? 16 : 13) };
    s.markerY = s.rect.y0 - 10;
    solids.push(s.rect);
  });

  /* ---- lights, chimneys, and the oracle's orb and braziers, as plain data ---- */
  const lights = [];
  const chimneys = [];
  stops.forEach(s => {
    const x0 = s.x - s.w / 2, top = s.b - s.wallH;
    if (s.kind === 'gate') {
      [s.x - 12, s.x + 14].forEach(lx => lights.push({ x: lx, y: s.b - 36, r: 30, col: '126,231,245', a: 0.4 }));
    } else if (s.kind === 'oracle') {
      s.braziers = [{ x: x0 - 11, y: s.b - 19 }, { x: x0 + s.w + 11, y: s.b - 19 }];
      s.orb = { x: s.x, y: s.b - 108 };
      lights.push({ x: s.x, y: s.b - 24, r: 60, col: '217,79,140', a: 0.7 });
      lights.push({ x: s.x, y: s.b - 100, r: 90, col: '126,231,245', a: 0.6 });
      s.braziers.forEach(br => lights.push({ x: br.x, y: br.y - 2, r: 40, col: '255,150,60', a: 0.6, flicker: true }));
    } else {
      if (s.style !== 'flat') chimneys.push({ x: x0 + s.w - 13, y: top - s.roofH - 9 });
      [x0 + 10, x0 + s.w - 20].forEach(wx => lights.push({ x: wx + 5, y: top + 26, r: 26, col: '255,200,110', a: 0.5 }));
    }
  });

  /* ---- pond sits beside the oracle, opposite the last road turn ---- */
  const lastRowEast = rowDir(rows - 1) > 0;
  const pond = { x: lastRowEast ? 110 : W - 110, y: roadY(rows - 1) + 105, rx: 48, ry: 20 };

  /* ---- trees ---- */
  const trees = [];
  const treeTarget = Math.round((W * H) / 6500);
  for (let tries = 0; trees.length < treeTarget && tries < 9000; tries++) {
    const x = 14 + rnd() * (W - 28), y = 26 + rnd() * (H - 40);
    if (roadDistance(x, y) < 26) continue;
    if (solids.some(r => x > r.x0 - 18 && x < r.x1 + 18 && y > r.y0 - 14 && y < r.y1 + 22)) continue;
    if (((x - pond.x) / (pond.rx + 14)) ** 2 + ((y - pond.y) / (pond.ry + 14)) ** 2 < 1) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.y - y) < 17)) continue;
    const roll = rnd();
    const variant = roll < 0.62 ? 0 : roll < 0.8 ? 1 : roll < 0.92 ? 2 : 3;
    trees.push({ x: Math.round(x), y: Math.round(y), variant });
  }
  trees.sort((a, b) => a.y - b.y);

  /* ---- lamps along the road ---- */
  const lamps = [];
  for (let i = 14; i < road.length - 8; i += 22) {
    const a = road[i - 1], b = road[i + 1];
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    const side = lamps.length % 2 ? 1 : -1;
    const x = Math.round(road[i].x + nx * 18 * side), y = Math.round(road[i].y + ny * 18 * side);
    if (solids.some(r => x > r.x0 - 6 && x < r.x1 + 6 && y > r.y0 && y < r.y1 + 8)) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.y - y) < 10)) continue;
    lamps.push({ x, y });
    lights.push({ x, y: y - 16, r: 46, col: '255,176,70', a: 0.55, flicker: true });
  }

  /* ---- collision ---- */
  const treeBlocks = (x, y) => {
    for (const t of trees) {
      if (Math.abs(t.x - x) < 7 && y > t.y - 3 && y < t.y + 4) return true;
      if (t.y > y + 10) break;
    }
    return false;
  };
  const inPond = (x, y) => ((x - pond.x) / (pond.rx + 4)) ** 2 + ((y - pond.y) / (pond.ry + 4)) ** 2 < 1;
  const blocked = (x, y) => {
    if (x < 10 || x > W - 10 || y < 24 || y > H - 10) return true;
    if (inPond(x, y)) return true;
    for (const r of solids) {
      if (x > r.x0 - 3 && x < r.x1 + 3 && y > r.y0 + 8 && y < r.y1 + 2) return true;
    }
    return treeBlocks(x, y);
  };

  /** The building whose clickable footprint contains this world point. */
  const stopAt = (x, y) => stops.find(s => x > s.rect.x0 - 4 && x < s.rect.x1 + 4 && y > s.rect.y0 - 12 && y < s.rect.y1 + 6);
  /** The stop whose door the player is standing at, if any. */
  const stopNear = p => stops.find(s =>
    Math.abs(p.x - s.x) < (s.kind === 'oracle' ? ORACLE_REACH : DOOR_REACH) && p.y > s.b - 2 && p.y < s.b + 30);

  return {
    W, H, rows, road, stops, pond, trees, lamps, lights, chimneys,
    oracle: stops[stops.length - 1], spawn: road[4],
    blocked, nearestRoadIndex, stopAt, stopNear,
    clampToWorld: (x, y) => ({ x: clamp(x, 12, W - 12), y: clamp(y, 26, H - 12) })
  };
};
