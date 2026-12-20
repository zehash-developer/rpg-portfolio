/* The villagers. Some stroll up and down the road; others loiter near a building's door.
   Each has their own face, hair, clothes and (sometimes) hat, a walking animation, and a trade
   (data.townsfolk.roles). Greet one and they say something from data.townsfolk.lines.
   Villagers share the "actor" interface with creatures.js (prompt, canInteract, interact, bodyY),
   so main.js treats the two kinds the same way. */
Town.people = (() => {
  const { px, ell, spriteFrom, clamp, dist } = Town.gfx;

  const WALK_SPEED = [14, 22];            // [min, max] pixels per second
  const WALK_FPS = 6;                     // leg poses per second
  const ROAD_POINT_SPACING = 6;           // pixels between consecutive road points (see layout.js)
  const LANE_WIDTH = 14;                  // walkers keep to a lane this wide across the road
  const ROAM_X = 26, ROAM_Y = 6;          // how far a doorway loiterer drifts from their spot
  const TALK_SECONDS = 3.2;
  const BUBBLE_WRAP = 14;                 // characters per line in a speech bubble
  const PEOPLE_PER_STOP = 1.5;
  const WALKER_CYCLE = 5, WALKER_SHARE = 3;   // of every 5 villagers, 3 stroll and 2 loiter
  const WALK_POINTS = [10, 40];           // a stroll covers this many road points (about 60 to 240px)
  const BUBBLE_ABOVE_FEET = 22;           // a speech bubble's tail sits this far above the villager's feet
  const SPRITE_WIDTH = 10, SPRITE_HEIGHT = 16;
  const HAT_CHANCE = 0.45;

  const SKIN = ['#f2c9a0', '#e0a878', '#c68642', '#8d5524', '#5c3a21'];
  const HAIR = ['#2a1d12', '#5a3a1c', '#c9a15a', '#b5472b', '#d8d8e0', '#12082a'];
  const SHIRT = ['#d94f4f', '#4f8ad9', '#4fb87a', '#e0a02f', '#a45bd0', '#e8e0d0', '#3fa6a6', '#d9709a'];
  const PANTS = ['#3a4a7a', '#5a3a28', '#2f5a4a', '#4a4a58', '#7a4a3a'];
  const HAT = ['#a63d4a', '#3d6a8a', '#5a7a3a', '#c9873a', '#4a3a6a'];
  const OUTLINE = '#1b1440', BOOTS = '#3a2418', EYE = '#12082a';

  /* Sprites are 10 wide and 16 tall: head (7 rows), body (6), legs (3).
     Letters: o outline, h hair, H hat, s skin, e eye, t shirt, p pants, b boots. */
  const HEAD_FRONT = {
    hair: ['...oooo...', '..ohhhho..', '.ohhhhhho.', '.ohssssho.', '.osesseso.', '.osssssso.', '...osso...'],
    hat: ['..oooooo..', '.oHHHHHHo.', 'oHHHHHHHHo', '.ohssssho.', '.osesseso.', '.osssssso.', '...osso...']
  };
  const HEAD_SIDE = {
    hair: ['...oooo...', '..ohhhho..', '.ohhhhhho.', '.ohhhsssso', '.ohhsssseo', '..ohssssso', '....osso..'],
    hat: ['..oooooo..', '.oHHHHHHo.', 'oHHHHHHHHo', '.ohhhsssso', '.ohhsssseo', '..ohssssso', '....osso..']
  };
  /* Extra looks for the playable characters and the sage. Add a head here and name it in an outfit's `head`. */
  HEAD_FRONT.long = ['...oooo...', '..ohhhho..', '.ohhhhhho.', 'ohhsssshho', 'ohhessehho', 'ohhsssshho', 'ohhossohho'];
  HEAD_SIDE.long = ['...oooo...', '..ohhhho..', '.ohhhhhho.', 'ohhhhsssso', 'ohhhsssseo', 'ohhhhssso.', 'ohhh.osso.'];
  HEAD_FRONT.tall = ['...oHHo...', '..oHHHHo..', 'oHHHHHHHHo', '.ohssssho.', '.osesseso.', '.osssssso.', '...osso...'];
  HEAD_SIDE.tall = ['...oHHo...', '..oHHHHo..', 'oHHHHHHHHo', '.ohhhsssso', '.ohhsssseo', '..ohssssso', '....osso..'];
  HEAD_FRONT.sage = ['...oHHo...', '..oHHHHo..', 'oHHHHHHHHo', '.ohssssho.', '.osesseso.', '.owwwwwwo.', '..owwwwo..'];
  HEAD_SIDE.sage = ['...oHHo...', '..oHHHHo..', 'oHHHHHHHHo', '.ohhhsssso', '.ohhsssseo', '..ohswwwwo', '....owwwo.'];

  /** Seen from behind, the face rows (3 to 5) show the back of the head: swap skin, eyes and beard for hair. */
  const HEAD_BACK = Object.fromEntries(Object.entries(HEAD_FRONT).map(([headgear, rows]) =>
    [headgear, rows.map((row, i) => (i >= 3 && i <= 5 ? row.replace(/[sew]/g, 'h') : row.replace(/w/g, 'h')))]));

  const BODY_FRONT = ['.otttttto.', 'otttttttto', 'osttttttso', 'osttttttso', '.oppppppo.', '.oppppppo.'];
  const BODY_FRONT_LONG = ['ohhtttthho', 'ohttttttho', 'osttttttso', 'osttttttso', '.oppppppo.', '.oppppppo.'];
  const BODY_FRONT_SAGE = ['.owwwwwwo.', 'otwwwwwwto', 'osttttttso', 'osttttttso', '.oppppppo.', '.oppppppo.'];
  const BODY_SIDE_SAGE = ['..owwwwwo.', '.otwwwwwo.', '.otttttto.', '.ottttttso', '..oppppo..', '..oppppo..'];
  /* What each head needs and brings with it. `head` in an outfit picks a row of this table:
       head   body (front / side)              outfit keys it needs
       hair   plain                            hair
       hat    plain                            hair, hat
       long   hair falls over the shoulders    hair
       tall   plain                            hat (a pointed hat), hair
       sage   a beard over the chest           hat, beard, hair */
  const BODY_FRONT_FOR = { long: BODY_FRONT_LONG, sage: BODY_FRONT_SAGE };
  const BODY_SIDE_FOR = { sage: BODY_SIDE_SAGE };
  const HEADS_WITH_HAT = ['hat', 'tall', 'sage'];
  const BODY_SIDE = ['..ottttto.', '.otttttto.', '.otttttto.', '.ottttttso', '..oppppo..', '..oppppo..'];
  const LEGS_FRONT = {
    idle: ['..opp.ppo.', '..opp.ppo.', '..obb.bbo.'],
    step: ['..opp.ppo.', '.opp...ppo', '.obb...bbo'],
    pass: ['..opp.ppo.', '...oppo...', '...obbo...']
  };
  const LEGS_SIDE = {
    idle: ['..oppppo..', '..oppppo..', '..obbbbo..'],
    step: ['..oppppo..', '.opp..ppo.', '.obb..bbo.'],
    pass: ['..oppppo..', '...oppo...', '...obbo...']
  };
  /** A long robe hides the legs: the same three rows in every pose, with only the boots showing. */
  const ROBE_FRONT = ['.oppppppo.', '.oppppppo.', '.obbbbbbo.'];
  const ROBE_SIDE = ['..oppppo..', '..oppppo..', '..obbbbo..'];
  const ROBE_LEGS_FRONT = { idle: ROBE_FRONT, step: ROBE_FRONT, pass: ROBE_FRONT };
  const ROBE_LEGS_SIDE = { idle: ROBE_SIDE, step: ROBE_SIDE, pass: ROBE_SIDE };
  /** Pose sequence while walking. In the front and back views the third frame is mirrored so the other foot leads. */
  const WALK_CYCLE = ['step', 'pass', 'step', 'pass'];
  const MIRRORED_FRAME = 2;

  /**
   * Every view and pose of one figure, as tiny canvases.
   * outfit: { skin, hair, shirt, pants, hat?, beard?, head?: 'hair'|'hat'|'long'|'tall'|'sage', robe?: true }.
   * `head` defaults to 'hat' when there is a hat, else 'hair'.
   */
  function buildSprites(outfit) {
    const palette = { o: OUTLINE, h: outfit.hair, H: outfit.hat, s: outfit.skin, e: EYE, t: outfit.shirt, p: outfit.pants, b: BOOTS, w: outfit.beard };
    const headKind = outfit.head || (outfit.hat ? 'hat' : 'hair');
    if (!HEAD_FRONT[headKind]) throw new Error(`Unknown head "${headKind}". Use one of: ${Object.keys(HEAD_FRONT).join(', ')}.`);
    // The sprite palette skips any letter with no colour, so a missing colour doesn't fail: it quietly paints nothing.
    if (HEADS_WITH_HAT.includes(headKind) && !outfit.hat) console.warn(`The "${headKind}" head needs outfit.hat; it would have no hat.`);
    if (headKind === 'sage' && !outfit.beard) console.warn('The "sage" head needs outfit.beard; it would have no beard.');
    const bodyFront = BODY_FRONT_FOR[headKind] || BODY_FRONT;
    const bodyBack = bodyFront.map(row => row.replace(/w/g, 't'));           // a beard only shows from the front
    const bodySide = BODY_SIDE_FOR[headKind] || BODY_SIDE;
    const legsFront = outfit.robe ? ROBE_LEGS_FRONT : LEGS_FRONT, legsSide = outfit.robe ? ROBE_LEGS_SIDE : LEGS_SIDE;
    const poses = (head, body, legs) => Object.fromEntries(Object.keys(legs).map(pose => {
      const rows = [...head, ...body, ...legs[pose]];
      // spriteFrom trusts its rows, so a ragged one would just draw crooked: say so loudly instead.
      if (rows.length !== SPRITE_HEIGHT || rows.some(row => row.length !== SPRITE_WIDTH)) console.error(`A villager sprite (${pose}) is not ${SPRITE_WIDTH}x${SPRITE_HEIGHT}.`);
      return [pose, spriteFrom(rows, palette)];
    }));
    return {
      down: poses(HEAD_FRONT[headKind], bodyFront, legsFront),
      up: poses(HEAD_BACK[headKind], bodyBack, legsFront),
      side: poses(HEAD_SIDE[headKind], bodySide, legsSide)
    };
  }

  /** Draw a figure with its feet at screen (sx, sy): the right view and walk pose, mirrored where needed. */
  function drawFigure(c, sprites, sx, sy, face, moving, clock) {
    const view = face === 'left' || face === 'right' ? 'side' : face;
    const frame = Math.floor(clock * WALK_FPS) % WALK_CYCLE.length;
    const pose = moving && !Town.prefs.reduceMotion ? WALK_CYCLE[frame] : 'idle';   // reduced motion: glide, no leg cycle
    const sprite = sprites[view][pose];
    const mirror = view === 'side' ? face === 'left' : moving && frame === MIRRORED_FRAME;
    const top = sy - sprite.height - (moving && pose === 'pass' ? 1 : 0);
    ell(c, sx, sy, 5, 2, 'rgba(0,0,0,.3)');
    if (mirror) {
      c.save(); c.translate(sx, 0); c.scale(-1, 1);
      c.drawImage(sprite, -Math.round(sprite.width / 2), top);
      c.restore();
    } else {
      c.drawImage(sprite, sx - Math.round(sprite.width / 2), top);
    }
  }

  function randomOutfit(rnd) {
    const pick = list => list[Math.floor(rnd() * list.length)];
    return { skin: pick(SKIN), hair: pick(HAIR), shirt: pick(SHIRT), pants: pick(PANTS), hat: rnd() < HAT_CHANCE ? pick(HAT) : null };
  }

  /** A point on the road at a fractional index, pushed sideways by `lane` pixels. */
  function roadPoint(road, index, lane) {
    const i0 = Math.floor(index), i1 = Math.min(road.length - 1, i0 + 1), f = index - i0;
    const a = road[i0], b = road[i1];
    const before = road[Math.max(0, i0 - 1)], after = road[Math.min(road.length - 1, i0 + 2)];
    const len = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    return {
      x: a.x + (b.x - a.x) * f - ((after.y - before.y) / len) * lane,
      y: a.y + (b.y - a.y) * f + ((after.x - before.x) / len) * lane
    };
  }

  class Person {
    /** `where` is { roadIndex, lane } for a walker, or { x, y } for someone loitering. */
    constructor({ role, outfit, lines, speed, where, rnd }) {
      this.role = role;
      this.sprites = buildSprites(outfit);
      this.lines = lines;
      this.speed = speed;
      this.rnd = rnd;
      this.walker = where.roadIndex !== undefined;
      this.roadIndex = where.roadIndex;
      this.lane = where.lane;
      this.target = null;
      this.state = 'idle';
      this.wait = rnd() * 3;
      this.clock = rnd() * 10;
      this.face = 'down';
      this.sayLines = [];
      this.sayTime = 0;
      this.home = this.walker ? null : { x: where.x, y: where.y };
      this.roam = where.roam || { x: ROAM_X, y: ROAM_Y };     // how far a loiterer drifts from home
      const start = this.walker ? roadPoint(where.road, where.roadIndex, where.lane) : this.home;
      this.x = start.x; this.y = start.y;
    }

    get name() { return this.role; }
    get bodyY() { return this.y - 8; }
    get prompt() { return `Greet the ${this.role}  [E]`; }

    canInteract(player) { return dist(this, player) < Town.INTERACT_RANGE; }

    /** Returns what was said, so the caller can also announce it to screen readers (the bubble is canvas-only). */
    interact(audio, player) {
      const line = this.lines[Math.floor(this.rnd() * this.lines.length)];
      this.faceToward(player);
      this.state = 'talk';
      this.wait = TALK_SECONDS;
      this.sayTime = TALK_SECONDS;
      this.sayLines = Town.gfx.wrapText(line, BUBBLE_WRAP);
      audio.blip();
      return line;
    }

    faceToward(point) {
      const dx = point.x - this.x, dy = point.y - this.y;
      this.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    }

    update(dt, world) {
      this.clock += dt;
      this.sayTime = Math.max(0, this.sayTime - dt);
      if (this.state === 'walk') { this.step(dt, world); return; }
      this.wait -= dt;
      if (this.wait <= 0) this.pickTarget(world);
    }

    pickTarget(world) {
      const { rnd } = this;
      if (this.walker) {
        const distance = (WALK_POINTS[0] + rnd() * (WALK_POINTS[1] - WALK_POINTS[0])) * (rnd() < 0.5 ? -1 : 1);
        this.target = clamp(Math.round(this.roadIndex + distance), 0, world.road.length - 1);
      } else {
        const tx = this.home.x + (rnd() - 0.5) * 2 * this.roam.x, ty = this.home.y + (rnd() - 0.5) * 2 * this.roam.y;
        if (world.blocked(tx, ty)) { this.wait = 0.5; return; }
        this.target = { x: tx, y: ty };
      }
      this.state = 'walk';
    }

    step(dt, world) {
      const before = { x: this.x, y: this.y };
      if (this.walker) {
        const left = this.target - this.roadIndex;
        const move = (this.speed * dt) / ROAD_POINT_SPACING;
        this.roadIndex += Math.abs(left) <= move ? left : Math.sign(left) * move;
        ({ x: this.x, y: this.y } = roadPoint(world.road, this.roadIndex, this.lane));
        if (this.roadIndex === this.target) this.rest();
      } else {
        const d = dist(this, this.target);
        if (d < 1.5) { this.rest(); return; }
        const nx = this.x + ((this.target.x - this.x) / d) * this.speed * dt;
        const ny = this.y + ((this.target.y - this.y) / d) * this.speed * dt;
        if (world.blocked(nx, ny)) { this.rest(); return; }
        this.x = nx; this.y = ny;
      }
      this.faceToward({ x: this.x + (this.x - before.x), y: this.y + (this.y - before.y) });
    }

    rest() { this.state = 'idle'; this.wait = 1.5 + this.rnd() * 4; }

    draw(c, camX, camY) {
      drawFigure(c, this.sprites, Math.round(this.x - camX), Math.round(this.y - camY), this.face, this.state === 'walk', this.clock);
    }

    /** The speech bubble. Drawn in a second pass so no tree or roof ever covers it. */
    drawOverlay(c, camX, camY) {
      if (this.sayTime <= 0) return;
      Town.gfx.speechBubble(c, Math.round(this.x - camX), Math.round(this.y - camY) - BUBBLE_ABOVE_FEET, this.sayLines);
    }
  }

  const SAGE_OUTFIT = { skin: '#e0a878', hair: '#e8e8f0', beard: '#e8e8f0', shirt: '#3a2c7a', pants: '#3a2c7a', hat: '#3a2c7a', head: 'sage', robe: true };

  /** Hashim Raza, the sage by the Oracle. He doesn't wander: he waits, glows faintly, and opens his own dialog. */
  class Sage extends Person {
    constructor(spec, x, y, onTalk, rnd) {
      super({ role: spec.name, outfit: SAGE_OUTFIT, lines: [''], speed: 0, where: { x, y }, rnd });
      this.spec = spec;
      this.onTalk = onTalk;
    }

    get prompt() { return `Talk to ${this.spec.name}  [E]`; }

    update(dt) { this.clock += dt; }

    interact(audio) { audio.blip(); this.onTalk(); }

    draw(c, camX, camY) {
      const sx = Math.round(this.x - camX), sy = Math.round(this.y - camY);
      drawFigure(c, this.sprites, sx, sy, 'down', false, this.clock);
      if (!Town.prefs.reduceMotion && Math.floor(this.clock * 2) % 2 === 0) Town.gfx.px(c, sx + 7, sy - 22, 1, 1, '#ffe98a');   // a twinkle beside his hat
    }
  }

  const FARMER_OUTFIT = { skin: '#e0a878', hair: '#5a3a1c', shirt: '#c0603a', pants: '#3a4a7a', hat: '#e0c24a', head: 'hat' };   // straw hat, red shirt, blue dungarees
  const FORK = { shaft: '#7a4a22', tines: '#c9c0d8', height: 22, reach: 6 };

  /** The farmer: wanders the farmyard with a pitchfork over his shoulder, and speaks when greeted like any villager. */
  class Farmer extends Person {
    draw(c, camX, camY) {
      super.draw(c, camX, camY);
      const sx = Math.round(this.x - camX), sy = Math.round(this.y - camY);
      const x = sx + (this.face === 'left' ? -FORK.reach : FORK.reach);        // held on the side he faces; on his right from the front or back
      px(c, x, sy - FORK.height, 1, FORK.height, FORK.shaft);
      px(c, x - 2, sy - FORK.height, 5, 1, FORK.tines);                          // the crossbar...
      [-2, 0, 2].forEach(dx => px(c, x + dx, sy - FORK.height - 4, 1, 4, FORK.tines));   // ...and three tines pointing up
    }
  }

  /** The farmer for Bodacious Bulls. `spec` is data.farm.farmer; `spot` is scenery's farm.farmer ({ x, y, roam }). */
  function createFarmer(spec, spot, rnd) {
    return new Farmer({ role: spec.name, outfit: FARMER_OUTFIT, lines: spec.lines, speed: 12, where: { x: spot.x, y: spot.y, roam: spot.roam }, rnd });
  }

  const FISHER_OUTFIT = { skin: '#c68642', hair: '#2a1d12', shirt: '#3f6a8a', pants: '#5a4a3a', hat: '#c9873a', head: 'hat' };
  const ROD = { handX: 6, handY: 10, tipX: 18, tipY: 26 };                // offsets from his feet to where the rod is held and where it ends
  const CATCH_SECONDS = 1.3;                                               // how long the fish he hooks takes to leap

  /** The fisher on the dock: faces the water with a rod and a bobber. Greeting him makes a fish leap. */
  class Fisher extends Person {
    /** `spot` is { x, y (his feet), bobber: { x, y } }. */
    constructor(spec, spot, rnd) {
      super({ role: spec.name, outfit: FISHER_OUTFIT, lines: spec.lines, speed: 0, where: { x: spot.x, y: spot.y }, rnd });
      this.face = 'right';
      this.bobber = spot.bobber;
      this.catchTime = 0;
    }

    faceToward() {}                          // he keeps his eyes on the float, whoever speaks to him

    /** Not Person.update: he never walks, so only the timers run. If Person's timers change, change these too. */
    update(dt) {
      this.clock += dt;
      this.sayTime = Math.max(0, this.sayTime - dt);
      this.catchTime = Math.max(0, this.catchTime - dt);
    }

    interact(audio, player) {
      const line = super.interact(audio, player);
      this.catchTime = CATCH_SECONDS;
      return line;
    }

    draw(c, camX, camY) {
      const sx = Math.round(this.x - camX), sy = Math.round(this.y - camY);
      drawFigure(c, this.sprites, sx, sy, 'right', false, this.clock);
      const tipX = sx + ROD.tipX, tipY = sy - ROD.tipY;
      Town.gfx.line(c, sx + ROD.handX, sy - ROD.handY, tipX, tipY, FORK.shaft);                                    // the rod
      const bx = Math.round(this.bobber.x - camX), by = Math.round(this.bobber.y - camY);
      const dip = this.catchTime > 0 ? 2 : (!Town.prefs.reduceMotion && Math.sin(this.clock * 2) > 0.85 ? 1 : 0);
      Town.gfx.line(c, tipX, tipY, bx, by + dip, '#d8f6ff');                                                        // the line
      Town.gfx.bobber(c, bx, by + dip);
      if (this.catchTime > 0) {                                                                                     // the fish leaps, in an arc
        const u = 1 - this.catchTime / CATCH_SECONDS;
        const fx = bx + 4 + Math.round(u * 16), fy = by - Math.round(Math.sin(u * Math.PI) * 14);
        px(c, fx, fy, 4, 2, '#cfd6e2'); px(c, fx - 2, fy, 2, 1, '#9fb0c8');
        if (u < 0.2) px(c, bx + 2, by + 1, 5, 1, '#d8f6ff');
      }
    }
  }

  /** The fisher for the lake. `spec` is data.lake.fisher; `spot` is the lake's { x, y, bobber }. */
  const createFisher = (spec, spot, rnd) => new Fisher(spec, spot, rnd);

  /** Put the sage beside the Oracle. `spec` is data.sage; `onTalk` opens his dialog (main.js owns dialogs). */
  function createSage(world, spec, onTalk, rnd) {
    const { x, y } = world.oracle.sageSpot;       // chosen, and lit, by layout.js
    return new Sage(spec, x, y, onTalk, rnd);
  }

  /** Populate the town: walkers spread along the whole road, loiterers beside the buildings' doors. */
  function spawn(world, rnd, townsfolk) {
    const { roles = [], lines = [] } = townsfolk || {};
    if (!roles.length || !lines.length) {
      console.warn('data.townsfolk needs at least one role and one line; no villagers will appear.');
      return [];
    }
    const count = Math.round(world.stops.length * PEOPLE_PER_STOP);
    const doors = world.stops.filter(s => s.kind !== 'oracle');
    const people = [];
    for (let i = 0; i < count; i++) {
      const walker = i % WALKER_CYCLE < WALKER_SHARE;
      let where;
      if (walker) {
        where = { road: world.road, roadIndex: rnd() * (world.road.length - 1), lane: (rnd() - 0.5) * LANE_WIDTH };
      } else {
        const door = doors[(i * 7) % doors.length].anchor;
        where = { x: door.x + (rnd() - 0.5) * 50, y: door.y + rnd() * 6 };
        if (world.blocked(where.x, where.y)) where = { x: door.x, y: door.y };
      }
      people.push(new Person({
        role: roles[i % roles.length], outfit: randomOutfit(rnd), lines,
        speed: WALK_SPEED[0] + rnd() * (WALK_SPEED[1] - WALK_SPEED[0]), where, rnd
      }));
    }
    return people;
  }

  return { spawn, createSage, createFarmer, createFisher, buildSprites, drawFigure };
})();
