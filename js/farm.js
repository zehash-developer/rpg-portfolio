/* Bodacious Bulls: the bulls standing in the barn, one per client, and the farmer in the yard.
   scenery.js decides where the barn, its stalls and the yard are (world.scenery.farm: { bulls, farmer }) and props.js paints the
   buildings; this file brings the animals to life. A bull is an actor (see core.js): walk up to it and press E, and
   its client's story opens in a dialog (main.js owns dialogs, so it hands us `onTalk`). */
Town.farm = (() => {
  const { px, ell, spriteFrom, dist } = Town.gfx;

  /* A bull seen from the front: horns, a pink nose, a wide body and four legs. 14x10. */
  const BULL_ROWS = [
    'hh..oooooo..hh', '.hoBBBBBBBBoh.', '.oBBBeBBeBBBo.', 'oBBBBBBBBBBBBo', 'oBBBBBnnBBBBBo',
    '.oBBBBnnBBBBo.', '..oBBBBBBBBo..', '..oBBBBBBBBo..', '..oBo.oo.oBo..', '..ooo.oo.ooo..'
  ];
  const BULL_COATS = ['#8a5a35', '#3a3a44', '#c9873a', '#e8d8b0', '#a8432f'];   // one coat per client, in order: brown, black, tan, cream, red
  const OUTLINE = '#2a160e';
  const TAIL_SWISH_SECONDS = 0.6;
  const GATE_WOOD = '#a8723a', GATE_WOOD_DARK = '#4a2f2a';
  const GATE_PLAQUE_CHARS = 5, PLAQUE_HALF_CHAR = 4;    // the beam fits five 8px letters
  const GATE_SPEECH_SECONDS = 3.2, GATE_SPEECH_WRAP = 18, GATE_BUBBLE_HEIGHT = 40;
  const BREATH = 0.5;                       // pixels the bull rises and falls as it breathes

  const bullSprite = coat => spriteFrom(BULL_ROWS, { o: OUTLINE, B: coat, h: '#f4e8c8', e: '#12082a', n: '#f2a0c0' });

  class Bull {
    /** `spot` is { x, y } (its feet), `client` an entry of data.farm.clients, `onTalk(client)` opens the dialog. */
    constructor(spot, client, coat, onTalk, rnd) {
      this.x = spot.x; this.y = spot.y;
      this.client = client;
      this.onTalk = onTalk;
      this.sprite = bullSprite(coat);
      this.clock = rnd() * 10;
      this.hitW = 14; this.hitH = 12;       // main.js's tap test
    }

    get name() { return this.client.name; }
    get bodyY() { return this.y - 6; }
    get prompt() { return `Talk to ${this.client.name}  [E]`; }

    canInteract(player) { return dist(this, player) < Town.INTERACT_RANGE; }

    update(dt) { this.clock += dt; }

    interact(audio) {
      audio.chirp(200);                     // a low moo
      this.onTalk(this.client);
    }

    draw(c, camX, camY) {
      const sx = Math.round(this.x - camX), sy = Math.round(this.y - camY);
      const still = Town.prefs.reduceMotion;
      const rise = still ? 0 : Math.round(Math.sin(this.clock * 2) * BREATH);
      ell(c, sx, sy, 7, 2, 'rgba(0,0,0,.3)');
      c.drawImage(this.sprite, Math.round(sx - this.sprite.width / 2), sy - this.sprite.height - rise);
      const swish = !still && Math.floor(this.clock / TAIL_SWISH_SECONDS) % 2;
      px(c, sx + 7 + swish, sy - 6, 1, 4, OUTLINE);                          // the tail, flicking
    }
  }

  /**
   * The ranch gate: shut until the visitor has seen enough stops. Whether it is open, and how many stops are still needed, live on
   * `world.ranchGate` (written only by refreshGate in main.js; layout's collision reads them too), so this actor only draws it and
   * answers a knock. `gateData` is data.farm.gate.
   */
  class RanchGate {
    constructor(gate, gateData) {
      this.gate = gate;
      this.data = gateData;
      this.plaque = gateData.plaque.slice(0, GATE_PLAQUE_CHARS);
      this.x = gate.x; this.y = gate.y + 2;           // y is its depth; you stand just south of it
      this.hitW = gate.w / 2 + 4; this.hitH = 14;     // main.js's tap test
      this.sayTime = 0; this.sayLines = [];
    }

    get name() { return 'ranch gate'; }
    get bodyY() { return this.gate.y - 8; }
    get prompt() { return `${this.gate.open ? 'Walk through the gate' : this.data.prompt}  [E]`; }

    canInteract(player) { return dist(this.gate.standAt, player) < Town.INTERACT_RANGE; }

    update(dt) { this.sayTime = Math.max(0, this.sayTime - dt); }

    interact(audio) {
      const line = this.gate.open ? this.data.welcome : this.data.locked.replace('{need}', this.gate.stopsNeeded);
      this.sayTime = GATE_SPEECH_SECONDS;
      this.sayLines = Town.gfx.wrapText(line, GATE_SPEECH_WRAP);
      audio.blip();
      return line;
    }

    draw(c, camX, camY) {
      const { x, w, y } = this.gate, sx = Math.round(x - camX), sy = Math.round(y - camY), half = w / 2;
      px(c, sx - half - 1, sy - 22, 4, 22, GATE_WOOD_DARK); px(c, sx + half - 3, sy - 22, 4, 22, GATE_WOOD_DARK);     // the two gateposts
      if (this.gate.open) {                                                                                         // leaves swung back against the posts
        px(c, sx - half + 3, sy - 14, 3, 14, GATE_WOOD); px(c, sx + half - 6, sy - 14, 3, 14, GATE_WOOD);
      } else {
        px(c, sx - half + 3, sy - 14, w - 6, 3, GATE_WOOD); px(c, sx - half + 3, sy - 7, w - 6, 3, GATE_WOOD);
        for (let k = 0; k < w - 6; k++) px(c, sx - half + 3 + k, sy - 5 - Math.round(k * 9 / (w - 6)), 1, 2, GATE_WOOD_DARK);   // the brace
      }
      px(c, sx - half - 3, sy - 34, w + 6, 12, '#12082a'); px(c, sx - half - 1, sy - 32, w + 2, 8, '#2a1d3a');       // the plaque beam
      c.font = '8px "Press Start 2P", monospace'; c.textBaseline = 'top'; c.fillStyle = this.gate.open ? '#7ccf6a' : '#ffb83d';
      c.fillText(this.plaque, Math.round(sx - this.plaque.length * PLAQUE_HALF_CHAR), sy - 32);
    }

    drawOverlay(c, camX, camY) {
      if (this.sayTime <= 0) return;
      Town.gfx.speechBubble(c, Math.round(this.gate.x - camX), Math.round(this.gate.y - camY) - GATE_BUBBLE_HEIGHT, this.sayLines);
    }
  }

  /** Everything the gate needs from content.js, and what each must look like. */
  const GATE_TEXT_KEYS = ['plaque', 'prompt', 'locked', 'opened', 'welcome', 'mapNote'];

  /**
   * Is the ranch gate's content complete? If the world has a gate but the content is wrong, say so and leave the gate open for good
   * (`disabled`), so a typo in content.js never walls the ranch off. Returns whether the gate should be used.
   */
  function checkRanchGate(world, farmData) {
    const gate = world.ranchGate;
    if (!gate) return false;
    const text = farmData.gate || {};
    const missing = GATE_TEXT_KEYS.filter(key => typeof text[key] !== 'string' || !text[key]);
    const countOk = Number.isInteger(farmData.unlockAfter) && farmData.unlockAfter >= 0;
    if (!missing.length && countOk) return true;
    if (!countOk) console.warn('data.farm.unlockAfter must be a whole number of stops (0 or more); the ranch gate is left open.');
    if (missing.length) console.warn(`data.farm.gate needs text for: ${missing.join(', ')}; the ranch gate is left open.`);
    gate.open = true;
    gate.disabled = true;
    return false;
  }

  /**
   * The farm's animals: a bull in each stall (world.scenery.farm.bulls) and the farmer, plus the ranch gate.
   * farmData is data.farm. The ranch gate is only made if its content is complete (see checkRanchGate). Returns [] when the town has no farm or no clients.
   */
  function create(world, farmData, onTalk, rnd) {
    const farm = world.scenery.farm;
    if (!farm || !farmData) return [];
    const gate = checkRanchGate(world, farmData) ? [new RanchGate(world.ranchGate, farmData.gate)] : [];
    const bulls = farm.bulls.map(spot => new Bull(spot, farmData.clients[spot.index], BULL_COATS[spot.index % BULL_COATS.length], onTalk, rnd));
    if (!farmData.farmer) {
      console.warn('data.farm.farmer (a name and some lines) is missing; the farm has no farmer.');
      return [...gate, ...bulls];
    }
    return [...gate, ...bulls, Town.people.createFarmer(farmData.farmer, farm.farmer, rnd)];
  }

  return { create };
})();
