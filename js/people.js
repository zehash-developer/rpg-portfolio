/* The villagers. Some stroll up and down the road; others loiter near a building's door.
   Each has their own face, hair, clothes and (sometimes) hat, a walking animation, and a trade
   (data.townsfolk.roles). Greet one and they say something from data.townsfolk.lines.
   Villagers share the "actor" interface with creatures.js (prompt, canInteract, interact, bodyY),
   so main.js treats the two kinds the same way. */
Town.people = (() => {
  const { ell, spriteFrom, clamp, dist } = Town.gfx;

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
  /** Seen from behind, the face rows (3 to 5) show the back of the head: swap skin and eyes for hair. */
  const HEAD_BACK = Object.fromEntries(Object.entries(HEAD_FRONT).map(([headgear, rows]) =>
    [headgear, rows.map((row, i) => (i >= 3 && i <= 5 ? row.replace(/[se]/g, 'h') : row))]));

  const BODY_FRONT = ['.otttttto.', 'otttttttto', 'osttttttso', 'osttttttso', '.oppppppo.', '.oppppppo.'];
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
  /** Pose sequence while walking. In the front and back views the third frame is mirrored so the other foot leads. */
  const WALK_CYCLE = ['step', 'pass', 'step', 'pass'];
  const MIRRORED_FRAME = 2;

  /** Every view and pose of one villager, as tiny canvases. */
  function buildSprites(outfit) {
    const palette = { o: OUTLINE, h: outfit.hair, H: outfit.hat, s: outfit.skin, e: EYE, t: outfit.shirt, p: outfit.pants, b: BOOTS };
    const headKind = outfit.hat ? 'hat' : 'hair';
    const poses = (head, body, legs) => Object.fromEntries(Object.keys(legs).map(pose => {
      const rows = [...head, ...body, ...legs[pose]];
      // spriteFrom trusts its rows, so a ragged one would just draw crooked: say so loudly instead.
      if (rows.length !== SPRITE_HEIGHT || rows.some(row => row.length !== SPRITE_WIDTH)) console.error(`A villager sprite (${pose}) is not ${SPRITE_WIDTH}x${SPRITE_HEIGHT}.`);
      return [pose, spriteFrom(rows, palette)];
    }));
    return {
      down: poses(HEAD_FRONT[headKind], BODY_FRONT, LEGS_FRONT),
      up: poses(HEAD_BACK[headKind], BODY_FRONT, LEGS_FRONT),
      side: poses(HEAD_SIDE[headKind], BODY_SIDE, LEGS_SIDE)
    };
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
        const tx = this.home.x + (rnd() - 0.5) * 2 * ROAM_X, ty = this.home.y + (rnd() - 0.5) * 2 * ROAM_Y;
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
      const sx = Math.round(this.x - camX), sy = Math.round(this.y - camY);
      const moving = this.state === 'walk';
      const view = this.face === 'left' || this.face === 'right' ? 'side' : this.face;
      const frame = Math.floor(this.clock * WALK_FPS) % WALK_CYCLE.length;
      const pose = moving && !Town.prefs.reduceMotion ? WALK_CYCLE[frame] : 'idle';   // reduced motion: glide, no leg cycle
      const sprite = this.sprites[view][pose];
      const mirror = view === 'side' ? this.face === 'left' : moving && frame === MIRRORED_FRAME;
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

    /** The speech bubble. Drawn in a second pass so no tree or roof ever covers it. */
    drawOverlay(c, camX, camY) {
      if (this.sayTime <= 0) return;
      Town.gfx.speechBubble(c, Math.round(this.x - camX), Math.round(this.y - camY) - BUBBLE_ABOVE_FEET, this.sayLines);
    }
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

  return { spawn };
})();
