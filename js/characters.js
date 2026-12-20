/* The fifteen travellers you can choose from, and how each one is drawn.
   A character is { id, name, tagline, draw(c, sx, sy, state) }. `draw` paints it with its feet at screen
   (sx, sy); `state` is { t (seconds), face: 'down'|'up'|'left'|'right', moving }. The player and the select
   screen both call it, so a character looks the same on the road as on its card.
   Four ways to draw one: a person from the villager sprite set, a creature from the wild ones, a hovering
   spirit, or a one-sprite figure (the muppet and the robot).
   Load order: this file builds sprites at load time with people.js and creatures.js, so it must come after
   both in index.html. Names and taglines live here, beside the sprites they describe, as an exception to
   "all visitor-facing text is in content.js". */
Town.characters = (() => {
  const { px, ell, spriteFrom } = Town.gfx;

  /* ---------- the four renderers ---------- */
  const personRenderer = outfit => {
    const sprites = Town.people.buildSprites(outfit);
    return (c, sx, sy, { t, face, moving }) => Town.people.drawFigure(c, sprites, sx, sy, face, moving, t);
  };

  const creatureRenderer = speciesName => {
    const species = Town.creatures.speciesByName(speciesName);
    return (c, sx, sy, { t, moving }) => Town.creatures.drawBody(c, species, sx, sy, t, moving);
  };

  /** The glowing spirit: a body that hovers, a flickering tail and a flame on its head. */
  const SPIRIT_BODY = ['...ccccc...', '..cwwwwwc..', '.cwwwwwwwc.', '.cwwwwwwwc.', '.cwwwwwwwc.', '.cwwwwwwwc.', '.cwwwwwwwc.', '..cwwwwwc..'];
  const SPIRIT_TAIL = [7, 5, 3, 1];
  const spiritRenderer = p => (c, sx, sy, { t, face }) => {
    const hover = Town.prefs.reduceMotion ? -4 : Math.round(Math.sin(t * 3.2) * 1.5) - 4;
    const ox = sx - 5, oy = sy - 14 + hover;
    ell(c, sx, sy, hover < -5 ? 4 : 5, 2, 'rgba(0,0,0,.32)');
    const tailOffset = k => (Town.prefs.reduceMotion ? 0 : Math.round(Math.sin(t * 7 - k * 1.2) * (k + 1) * 0.6));
    const paintBody = (dx, dy, fill) => SPIRIT_BODY.forEach((row, ry) => {
      for (let rx = 0; rx < 11; rx++) {
        if (row[rx] !== '.') px(c, ox + rx + dx, oy + ry + dy, 1, 1, fill || (row[rx] === 'c' ? p.edge : p.body));
      }
    });
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => paintBody(dx, dy, p.outline));   // outline pass, then the fill
    SPIRIT_TAIL.forEach((w, k) => px(c, ox + 5 - (w >> 1) + tailOffset(k) - 1, oy + 8 + k, w + 2, 1, p.outline));
    paintBody(0, 0);
    SPIRIT_TAIL.forEach((w, k) => {
      c.globalAlpha = 1 - k * 0.18;
      px(c, ox + 5 - (w >> 1) + tailOffset(k), oy + 8 + k, w, 1, k < 1 ? p.body : p.edge);
    });
    c.globalAlpha = 1;
    const shift = face === 'left' ? -1 : face === 'right' ? 1 : 0;
    if (face === 'up') px(c, ox + 3, oy + 3, 5, 1, p.edge);
    else {
      px(c, ox + 3 + shift, oy + 3, 1, 2, '#1b1440'); px(c, ox + 7 + shift, oy + 3, 1, 2, '#1b1440');
      if (face === 'down') px(c, ox + 4, oy + 6, 3, 1, '#f3a0c0');
    }
    if (!Town.prefs.reduceMotion && Math.floor(t * 6) % 2 !== 0) px(c, ox + 5, oy - 3, 1, 3, p.flame2);
    else px(c, ox + 5, oy - 2, 1, 2, p.flame);
  };

  /** A single symmetric sprite that bobs as it walks. */
  const figureRenderer = sprite => (c, sx, sy, { t, moving }) => {
    const bob = Town.prefs.reduceMotion ? 0 : moving ? Math.abs(Math.sin(t * 10)) * 2 : Math.sin(t * 2) * 0.5;
    ell(c, sx, sy, 6, 2, 'rgba(0,0,0,.3)');
    c.drawImage(sprite, Math.round(sx - sprite.width / 2), Math.round(sy - sprite.height - bob));
  };

  /* ---------- the two one-sprite characters ---------- */
  const MUPPET = spriteFrom([
    '..h.h..h.h..', '.offffffffo.', 'offeeffeeffo', 'offeEffEeffo', 'offffnnffffo', 'offmmmmmmffo',
    'ofmmttttmmfo', 'offmmmmmmffo', '.offffffffo.', '.ofFFFFFFfo.', '.offffffffo.', '..offo.offo.', '..oooo.oooo.'
  ], { o: '#1b2a6b', f: '#4a8fe0', F: '#7fb6f0', e: '#ffffff', E: '#12082a', n: '#ff9a3c', m: '#4a1030', t: '#f06a8a', h: '#7fb6f0' });
  const ROBOT = spriteFrom([
    '....ll....', '....oo....', '.oooooooo.', 'oaaaaaaaao', 'oaeeaaeeao', 'oaaaaaaaao', 'oammmmmmao',
    '.oooooooo.', 'oabbbbbbao', 'oabllllbao', 'oabbbbbbao', '.oooooooo.', '.oao..oao.', '.ooo..ooo.'
  ], { o: '#1d2a3a', a: '#9fb0c8', e: '#7ee7f5', m: '#3a4a5a', b: '#6a7a92', l: '#ffd24a' });

  /* ---------- the roster ---------- */
  const SPIRIT_COLD = { edge: '#8be8f7', body: '#effcff', outline: '#27567f', flame: '#ffb83d', flame2: '#ffd88a' };
  const SPIRIT_EMBER = { edge: '#ffb36b', body: '#fff3e0', outline: '#7a3d1f', flame: '#ff6a3d', flame2: '#ffd88a' };

  const list = [
    { id: 'wisp', name: 'Wisp', tagline: 'A glowing little spirit. The original traveller.', draw: spiritRenderer(SPIRIT_COLD) },
    { id: 'ember', name: 'Ember', tagline: 'A spirit that burns warm and orange.', draw: spiritRenderer(SPIRIT_EMBER) },
    { id: 'wanderer', name: 'Wanderer', tagline: 'Boots, a blue tunic and no plan.',
      draw: personRenderer({ skin: '#f2c9a0', hair: '#5a3a1c', shirt: '#4f8ad9', pants: '#5a3a28' }) },
    { id: 'ranger', name: 'Ranger', tagline: 'Long red hair and quick on her feet.',
      draw: personRenderer({ skin: '#e0a878', hair: '#b5472b', shirt: '#3fa06a', pants: '#4a4a58', head: 'long' }) },
    { id: 'mage', name: 'Mage', tagline: 'A pointy blue hat full of ideas.',
      draw: personRenderer({ skin: '#f2c9a0', hair: '#c9a15a', shirt: '#3d4f88', pants: '#2f3a5a', hat: '#3d6a8a', head: 'tall' }) },
    { id: 'witch', name: 'Witch', tagline: 'Purple hat, purple opinions.',
      draw: personRenderer({ skin: '#c68642', hair: '#12082a', shirt: '#5a3f7d', pants: '#2a1d3a', hat: '#5a3f7d', head: 'tall' }) },
    { id: 'skater', name: 'Skater', tagline: 'Cap on, always rolling somewhere.',
      draw: personRenderer({ skin: '#8d5524', hair: '#12082a', shirt: '#e0a02f', pants: '#3a4a7a', hat: '#d94f4f' }) },
    { id: 'dancer', name: 'Dancer', tagline: 'Long dark hair and better moves.',
      draw: personRenderer({ skin: '#5c3a21', hair: '#12082a', shirt: '#d9709a', pants: '#7a2c6e', head: 'long' }) },
    { id: 'blobbit', name: 'Blobbit', tagline: 'A blue blob that hops everywhere.', draw: creatureRenderer('Blobbit') },
    { id: 'mossling', name: 'Mossling', tagline: 'Soft, green and unhurried.', draw: creatureRenderer('Mossling') },
    { id: 'emberpup', name: 'Emberpup', tagline: 'A small orange fox with big plans.', draw: creatureRenderer('Emberpup') },
    { id: 'wispbird', name: 'Wispbird', tagline: 'Flies over everything. Obviously.', draw: creatureRenderer('Wispbird') },
    { id: 'frostling', name: 'Frostling', tagline: 'A cool, pale blob. Never melts.', draw: creatureRenderer('Frostling') },
    { id: 'muppet', name: 'Muppet', tagline: 'Blue, fuzzy and loud about it.', draw: figureRenderer(MUPPET) },
    { id: 'robot', name: 'Robot', tagline: 'Beep. Has opinions about the road.', draw: figureRenderer(ROBOT) }
  ];

  const DEFAULT_ID = 'wisp';
  const byId = id => list.find(character => character.id === id) || list.find(character => character.id === DEFAULT_ID);

  return { list, byId, DEFAULT_ID };
})();
