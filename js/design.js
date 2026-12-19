/* The look of each building: size, storeys, roof, colours and trim.
   layout.js decides where buildings go; this file decides what each one looks like.
   Looks are rolled from a fixed seed, so the same entries in the same order always give the same
   town. (Inserting or removing an entry shifts the colours and rolls of every entry after it.)
   Any field a content entry sets itself (wall, roof, style, w) wins over the roll; wall and roof
   must be #rrggbb because gfx.shade() only understands that form. */
Town.design = (() => {
  const { clamp, mulberry } = Town.gfx;

  const SIGN_CHAR_WIDTH = 8;        // the plaque font is 8px per character
  const SIGN_MARGIN = 16;           // wall left free either side of the plaque
  const MIN_WIDTH = 64;
  const MAX_WIDTH = 108;
  const WIDTH_SPREAD = 26;          // random extra width on top of what the plaque needs
  /** Walls narrower than this become towers: no room for ground-floor windows beside the door. */
  const NARROW_WIDTH = 72;
  /** Wall height is the ground floor plus FLOOR_RISE for every floor above it. Three floors is the most. */
  const GROUND_FLOOR_HEIGHT = 46;
  const FLOOR_RISE = 20;
  const MAX_STOREYS = 3;
  /** How far the top of a ground-floor window sits above the building's base. Layout places windows, buildings paints them. */
  const GROUND_WINDOW_RISE = 25;
  /** Chimney or spire standing above the tallest roof. */
  const ROOF_TOP_ALLOWANCE = 14;
  const KNOWN_KINDS = ['work', 'education', 'project', 'store'];
  const HEX_COLOR = /^#[0-9a-f]{6}$/i;
  /** Walls at least this wide get three windows per upper floor instead of two. */
  const WIDE_WIDTH = 84;
  /* Cumulative chance of one floor, then two; the remainder gets three. Towers and schools never have one. */
  const HOUSE_STOREY_ODDS = [0.4, 0.8];
  const TALL_STOREY_ODDS = [0, 0.6];
  const AWNING_CHANCE = 0.35;
  const SHUTTER_CHANCE = 0.4;
  const FLOWER_CHANCE = 0.45;
  const ROLLS_PER_PLACE = 8;

  /* [wall, roof]. Stepping through the list by 5 (coprime with its length) keeps neighbours different. */
  const HOUSE_PALETTES = [
    ['#c98a5b', '#a63d4a'], ['#7e9bb8', '#3d4f88'], ['#b9a56a', '#4f8a5e'], ['#a77ab5', '#e0813f'],
    ['#d9b8a0', '#6b4a3a'], ['#8fb59a', '#8a3d3d'], ['#e0c872', '#3d6a8a'], ['#b0b8c8', '#7a3d66'],
    ['#c9926b', '#2f6a63'], ['#9ab07a', '#a0523c'], ['#d6a5a5', '#44507a'], ['#8b9fae', '#c9873a']
  ];
  const PALETTE_STEP = 5;
  const PALETTE_OFFSET = 2;

  const SCHOOL_LOOKS = [
    { wall: '#8a6fa8', roof: '#5a3f7d', style: 'cone' },
    { wall: '#9a7fb8', roof: '#3f4f8a', style: 'stepped' }
  ];
  const STORE_LOOK = { wall: '#8a5a35', roof: '#2f7d7a', style: 'gable', texture: 'timber', awning: ['#a82e2e', '#f4e8c8'] };
  const WORKSHOP_LOOK = { wall: '#d8c7a0', roof: '#2f7d7a', style: 'flat' };

  const DOOR_COLORS = ['#6a3f26', '#2f5a7a', '#7a2c3e', '#3f6a4a', '#8a5a1f'];
  const AWNINGS = [['#c8453f', '#f4e8c8'], ['#3f78c8', '#f4e8c8'], ['#3fa06a', '#f4e8c8'], ['#e0a02f', '#f4e8c8']];
  const SHUTTER_COLORS = ['#2f6a4a', '#2f3f7a', '#7a2c3e'];

  /** [minimum, random extra] roof height in pixels for each style. */
  const ROOF_HEIGHT = { gable: [22, 10], hip: [20, 8], cone: [26, 10], stepped: [22, 6], flat: [10, 0] };

  /** The tallest a building can be, base to chimney top. Layout spaces its rows by this, so raising a floor or roof can't make a house overlap the road above. */
  const MAX_FACADE_HEIGHT = GROUND_FLOOR_HEIGHT + FLOOR_RISE * (MAX_STOREYS - 1) +
    Math.max(...Object.values(ROOF_HEIGHT).map(([min, extra]) => min + extra)) + ROOF_TOP_ALLOWANCE;

  /** Roof style for an ordinary house. Towers always get a spire. */
  function rollStyle(roll, tower) {
    if (tower) return 'cone';
    if (roll < 0.34) return 'gable';
    if (roll < 0.54) return 'hip';
    if (roll < 0.74) return 'stepped';
    if (roll < 0.86) return 'cone';
    return 'flat';
  }

  const rollTexture = roll => (roll < 0.5 ? 'boards' : roll < 0.75 ? 'brick' : 'timber');

  /** Floors (1 to 3) for a roll in [0, 1), given the cumulative odds of one floor then two. */
  const rollStoreys = (roll, odds) => odds.filter(limit => roll >= limit).length + 1;

  /** Returns design(place), to be called once per place in travel order. */
  function createDesigner(seed) {
    const nextRoll = mulberry(seed);
    let houses = 0, schools = 0, built = 0;

    return function design(place) {
      const [rWidth, rStyle, rRoof, rStoreys, rTexture, rAwning, rShutters, rFlowers] =
        Array.from({ length: ROLLS_PER_PLACE }, nextRoll);
      const known = KNOWN_KINDS.includes(place.kind);
      if (!known) console.warn(`Unknown kind "${place.kind}" on "${place.title}". Use one of: ${KNOWN_KINDS.join(', ')}. Drawing it as 'work'.`);
      const kind = known ? place.kind : 'work';
      if (kind === 'store' && !(place.scrolls && place.scrolls.length)) console.warn(`The store "${place.title}" has no scrolls to show.`);
      ['wall', 'roof'].forEach(field => {
        if (place[field] && !HEX_COLOR.test(place[field])) console.warn(`"${field}" on "${place.title}" must be a #rrggbb colour.`);
      });
      const sign = String(place.sign || '');
      let look;
      if (kind === 'education') look = SCHOOL_LOOKS[schools++ % SCHOOL_LOOKS.length];
      else if (kind === 'store') look = STORE_LOOK;
      else if (kind === 'project') look = WORKSHOP_LOOK;
      else {
        const [wall, roof] = HOUSE_PALETTES[(houses * PALETTE_STEP + PALETTE_OFFSET) % HOUSE_PALETTES.length];
        look = { wall, roof };
      }

      const w = place.w || Math.round(clamp(sign.length * SIGN_CHAR_WIDTH + SIGN_MARGIN + rWidth * WIDTH_SPREAD, MIN_WIDTH, MAX_WIDTH));
      const roomForGroundWindows = w >= NARROW_WIDTH;
      const tower = !roomForGroundWindows;
      const style = place.style || look.style || rollStyle(rStyle, tower);
      const lowRise = kind === 'store' || kind === 'project';
      const storeys = lowRise ? 1 : rollStoreys(rStoreys, tower || kind === 'education' ? TALL_STOREY_ODDS : HOUSE_STOREY_ODDS);
      const [minRoof, extraRoof] = ROOF_HEIGHT[style] || ROOF_HEIGHT.gable;
      const isHouse = kind === 'work';
      const awning = look.awning || (isHouse && rAwning < AWNING_CHANCE ? AWNINGS[houses % AWNINGS.length] : null);

      const designed = {
        kind,   // the corrected kind, so an unknown one really is drawn as a work building
        w, storeys, style,
        wallH: GROUND_FLOOR_HEIGHT + FLOOR_RISE * (storeys - 1),
        roofH: Math.round(minRoof + rRoof * extraRoof),
        wall: place.wall || look.wall,
        roof: place.roof || look.roof,
        texture: look.texture || (kind === 'education' ? 'brick' : rollTexture(rTexture)),
        doorColor: DOOR_COLORS[built % DOOR_COLORS.length],
        awning,
        shutters: roomForGroundWindows && rShutters < SHUTTER_CHANCE ? SHUTTER_COLORS[built % SHUTTER_COLORS.length] : null,
        flowers: roomForGroundWindows && rFlowers < FLOWER_CHANCE
      };
      if (isHouse) houses++;
      built++;
      return designed;
    };
  }

  return { createDesigner, NARROW_WIDTH, WIDE_WIDTH, FLOOR_RISE, GROUND_WINDOW_RISE, MAX_FACADE_HEIGHT };
})();
