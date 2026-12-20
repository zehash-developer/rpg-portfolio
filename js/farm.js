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
   * The farm's animals: a bull in each stall (world.scenery.farm.bulls) and the farmer.
   * farmData is data.farm. Returns [] when the town has no farm or no clients.
   */
  function create(world, farmData, onTalk, rnd) {
    const farm = world.scenery.farm;
    if (!farm || !farmData) return [];
    const bulls = farm.bulls.map(spot => new Bull(spot, farmData.clients[spot.index], BULL_COATS[spot.index % BULL_COATS.length], onTalk, rnd));
    if (!farmData.farmer) {
      console.warn('data.farm.farmer (a name and some lines) is missing; the farm has no farmer.');
      return bulls;
    }
    return [...bulls, Town.people.createFarmer(farmData.farmer, farm.farmer, rnd)];
  }

  return { create };
})();
