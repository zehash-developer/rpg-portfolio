/* The little creatures that wander the town. Each species has a sprite, a way of
   moving (hopping, trotting, flying) and a voice pitch for its chirp.
   Add a species by adding a row to SPECIES and a body to BODIES. A flying species (gait 'fly') must
   give its palette an `L` colour: the wings are drawn in it. Gait must be 'hop', 'trot' or 'fly'. */
Town.creatures = (() => {
  const { px, ell, spriteFrom, clamp, dist } = Town.gfx;

  const BODIES = {
    blob: [
      '....oooo....', '..ooBBBBoo..', '.oBLLBBBBBo.', '.oBLBBBBBBo.', 'oBBBEBBEBBBo',
      'oBBBBBBBBBBo', 'oBBBBPPBBBBo', '.oBBBBBBBBo.', '..oooooooo..'
    ],
    critter: [
      'o..........o', 'oo........oo', 'oBooooooooBo', 'oBBBBBBBBBBo', 'oBBEBBBBEBBo',
      'oBBBBPPBBBBo', '.oBBBBBBBBo.', '.oBBBBBBBBo.', '.oBoBBBBoBo.'
    ],
    bird: [
      '...oooo...', '..oBBBBo..', '.oBBEBBBo.', '.oBBBBBBPP', '..oBLLBo..', '...oooo...'
    ]
  };

  const SPECIES = [
    { name: 'Blobbit', body: 'blob', gait: 'hop', speed: 15, pitch: 520,
      palette: { o: '#1d3b6b', B: '#4a8fe0', L: '#a9d4ff', E: '#12082a', P: '#f2a0c0' } },
    { name: 'Mossling', body: 'blob', gait: 'hop', speed: 13, pitch: 440,
      palette: { o: '#1f4d2b', B: '#5cc16a', L: '#b5f0b8', E: '#12082a', P: '#f2a0c0' } },
    { name: 'Emberpup', body: 'critter', gait: 'trot', speed: 24, pitch: 660,
      palette: { o: '#5a2a1a', B: '#e8863a', E: '#12082a', P: '#fff0c8' } },
    { name: 'Leafkit', body: 'critter', gait: 'trot', speed: 21, pitch: 600,
      palette: { o: '#1f4d2b', B: '#7ccf6a', E: '#12082a', P: '#fff0c8' } },
    { name: 'Wispbird', body: 'bird', gait: 'fly', speed: 30, pitch: 880,
      palette: { o: '#27567f', B: '#8be8f7', L: '#effcff', E: '#12082a', P: '#ffb83d' } },
    { name: 'Rosebird', body: 'bird', gait: 'fly', speed: 28, pitch: 980,
      palette: { o: '#7a2c5e', B: '#f0a0c8', L: '#fff0f8', E: '#12082a', P: '#ffb83d' } },
    { name: 'Frostling', body: 'blob', gait: 'hop', speed: 14, pitch: 560,
      palette: { o: '#3b4f7a', B: '#dff1ff', L: '#ffffff', E: '#12082a', P: '#9ad0f0' } },
    { name: 'Plumblob', body: 'blob', gait: 'hop', speed: 12, pitch: 400,
      palette: { o: '#3d1f5a', B: '#9a6ad0', L: '#d9bcf5', E: '#12082a', P: '#f2a0c0' } },
    { name: 'Sunpup', body: 'critter', gait: 'trot', speed: 26, pitch: 700,
      palette: { o: '#6a4a10', B: '#f2d04a', E: '#12082a', P: '#fff0c8' } },
    { name: 'Duskbird', body: 'bird', gait: 'fly', speed: 32, pitch: 820,
      palette: { o: '#2c2060', B: '#8a7ae0', L: '#d8d0ff', E: '#12082a', P: '#ffb83d' } }
  ];
  SPECIES.forEach(s => { s.sprite = spriteFrom(BODIES[s.body], s.palette); });

  const HEART = spriteFrom(
    ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: '#ff6b9a' });

  const FOLLOW_RANGE = 110;
  /* The town is lively by design: five times the sparse 4 + 2-per-row the first version had, so every screen
     of road has several creatures in view. */
  const POPULATION_MULTIPLIER = 5;
  const BASE_CREATURES = 4;
  const CREATURES_PER_ROW = 2;
  const MIN_SPACING = 22;            // pixels between creatures at spawn
  const SPAWN_TRIES_PER_CREATURE = 60;

  /**
   * Draw one creature standing at screen (sx, sy): its shadow, its body hopping, trotting or flying, and flapping
   * wings. Shared with the playable characters, so a chosen creature moves exactly like a wild one.
   * Returns the y of the top of the sprite, so callers can float things above it.
   */
  function drawBody(c, species, sx, sy, clock, moving) {
    const sprite = species.sprite, flying = species.gait === 'fly';
    const still = Town.prefs.reduceMotion;   // no hopping, bobbing or wing-flapping; they still wander
    let lift = 0;
    if (still) lift = flying ? 11 : 0;
    else if (species.gait === 'hop') lift = moving ? Math.abs(Math.sin(clock * 9)) * 3 : Math.sin(clock * 2) * 0.6;
    else if (species.gait === 'trot') lift = moving ? Math.abs(Math.sin(clock * 12)) * 1.5 : 0;
    else lift = 11 + Math.sin(clock * 3) * 2;
    ell(c, sx, sy, flying ? 4 : 6, 2, `rgba(0,0,0,${flying ? 0.2 : 0.3})`);
    const top = Math.round(sy - sprite.height - lift);
    c.drawImage(sprite, Math.round(sx - sprite.width / 2), top);
    if (flying) {
      const flap = still ? 0 : Math.floor(clock * 14) % 2 ? -3 : 1;
      px(c, sx - 6, top + 2 + flap, 3, 2, species.palette.L);
      px(c, sx + 3, top + 2 + flap, 3, 2, species.palette.L);
    }
    return top;
  }

  class Creature {
    constructor(species, x, y, rnd) {
      this.species = species;
      this.rnd = rnd;
      this.x = x; this.y = y;
      this.home = { x, y };
      this.flying = species.gait === 'fly';
      this.state = 'idle';
      this.wait = rnd() * 2;
      this.target = null;
      this.walkTime = 0;
      this.clock = rnd() * 10;
      this.heartTime = 0;
    }

    get name() { return this.species.name; }
    get pitch() { return this.species.pitch; }
    /** Where the body is drawn on screen, used for tap hit-testing. */
    get bodyY() { return this.y - (this.flying ? 12 : 4); }

    update(dt, world, player) {
      this.clock += dt;
      this.heartTime = Math.max(0, this.heartTime - dt);
      if (this.state === 'idle') {
        this.wait -= dt;
        if (this.wait <= 0) this.pickTarget(world, player);
      } else {
        this.walk(dt, world);
      }
    }

    pickTarget(world, player) {
      const { rnd } = this;
      let tx, ty;
      if (this.flying && dist(this, player) < FOLLOW_RANGE && rnd() < 0.45) {
        tx = player.x + (rnd() - 0.5) * 50; ty = player.y + (rnd() - 0.5) * 30;
      } else {
        const angle = rnd() * Math.PI * 2, reach = 18 + rnd() * 46;
        tx = this.home.x + Math.cos(angle) * reach; ty = this.home.y + Math.sin(angle) * reach;
      }
      ({ x: tx, y: ty } = world.clampToWorld(tx, ty));
      if (!this.flying && world.blocked(tx, ty)) { this.wait = 0.4; return; }
      this.target = { x: tx, y: ty };
      this.state = 'walk';
      this.walkTime = 6;
    }

    walk(dt, world) {
      const d = dist(this, this.target);
      this.walkTime -= dt;
      if (d < 2 || this.walkTime <= 0) { this.rest(); return; }
      const step = this.species.speed * dt;
      const nx = this.x + ((this.target.x - this.x) / d) * step;
      const ny = this.y + ((this.target.y - this.y) / d) * step;
      if (!this.flying && world.blocked(nx, ny)) { this.rest(); return; }
      this.x = nx; this.y = ny;
    }

    rest() { this.state = 'idle'; this.wait = 1 + this.rnd() * 2.5; }

    /* The actor interface shared with villagers (people.js): main.js treats both the same way. */
    get prompt() { return `\u2665 Pet the ${this.name}  [E]`; }

    canInteract(player) { return dist(this, player) < Town.INTERACT_RANGE; }

    interact(audio) {
      this.heartTime = 1.4; this.rest(); this.wait = 1.6;
      audio.chirp(this.pitch);
    }

    draw(c, camX, camY) {
      const sx = Math.round(this.x - camX), sy = Math.round(this.y - camY);
      const top = drawBody(c, this.species, sx, sy, this.clock, this.state === 'walk');
      if (this.heartTime > 0) {
        const rise = (1.4 - this.heartTime) * 6;
        c.globalAlpha = clamp(this.heartTime * 2, 0, 1);
        c.drawImage(HEART, sx - 3, Math.round(top - 9 - rise));
        c.globalAlpha = 1;
      }
    }
  }

  /** Scatter creatures over free ground, several per row of houses. */
  function spawn(world, rnd) {
    const count = POPULATION_MULTIPLIER * (BASE_CREATURES + world.rows * CREATURES_PER_ROW);
    const list = [];
    for (let tries = 0; list.length < count && tries < count * SPAWN_TRIES_PER_CREATURE; tries++) {
      const x = 30 + rnd() * (world.W - 60), y = 40 + rnd() * (world.H - 70);
      if (world.blocked(x, y) || list.some(o => dist(o, { x, y }) < MIN_SPACING)) continue;
      // Guarantee variety: cycle through species in order.
      list.push(new Creature(SPECIES[list.length % SPECIES.length], x, y, rnd));
    }
    return list;
  }

  const speciesByName = name => {
    const species = SPECIES.find(s => s.name === name);
    if (!species) throw new Error(`No creature species called "${name}". Use one of: ${SPECIES.map(s => s.name).join(', ')}.`);
    return species;
  };

  return { spawn, speciesByName, drawBody };
})();
