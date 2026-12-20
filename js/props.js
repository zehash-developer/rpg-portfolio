/* Paints and animates the scenery that scenery.js placed.
   - paintGround() and paintItems() draw everything that never moves into the world canvas: paving and farm
     fields first (under the buildings), then the benches, stalls, haystacks, ranch fences, the signpost and other items (sorted by y so
     they overlap correctly) over them.
   - createAttractions(scenery, text) makes the things you can use. They are actors (see core.js): the fountain,
     campfire and swing animate and draw themselves; the cafe, market and scarecrow are interaction points on
     scenery that is already painted. What they say comes from data.scenery in content.js. */
Town.props = (() => {
  const { px, disc, ell, shade, dist, wrapText, speechBubble } = Town.gfx;

  const WOOD = '#7a4a22', WOOD_LIGHT = '#a8723a', WOOD_DARK = '#4a2f2a';
  const STONE = '#9c90b8', STONE_LIGHT = '#bfb4d8', STONE_DARK = '#6a5f88';
  const HAY = '#d9b848', HAY_DARK = '#b8962c';
  const SOIL = '#6a4a2c', SOIL_DARK = '#4a3320';
  const WATER = '#4aa6c4', WATER_LIGHT = '#9fe3f5';
  const FLOWERS = ['#f2a0c0', '#ffe27a', '#f4f0ff', '#8fd0ff'];
  const CANOPIES = [['#c8453f', '#f4e8c8'], ['#3f78c8', '#f4e8c8'], ['#3fa06a', '#f4e8c8'], ['#a45bd0', '#f4e8c8'], ['#e0a02f', '#f4e8c8']];
  /** Four sets of wares to put on a stall's counter: fruit, books, pottery, cloth. */
  const WARES = [['#d94f4f', '#e0a02f', '#7ccf6a', '#e0803a'], ['#3f78c8', '#d94f4f', '#f4e8c8', '#3fa06a'], ['#c0603a', '#d9784a', '#8a5a30', '#e8c08a'], ['#d94f8c', '#e0a02f', '#3f78c8', '#f4f0ff']];
  const RUGS = [['#a82e2e', '#e0a02f'], ['#2f5a7a', '#f4e8c8']];
  const UMBRELLAS = [['#e0a02f', '#f4e8c8'], ['#d94f8c', '#f4e8c8']];
  const FENCE_POST_SPACING = 14;
  const WAYPOST_ARM_HEIGHT = 7, WAYPOST_ARM_GAP = 1, WAYPOST_TOP_MARGIN = 3, WAYPOST_PAD = 2;   // an arm fits a line of tiny text; the post is as tall as its arms need

  /* ---------- ground: paving and fields ---------- */
  const PAVING = {
    plaza(g, p) {
      ell(g, p.x, p.y, p.rx + 2, p.ry + 2, STONE_DARK); ell(g, p.x, p.y, p.rx, p.ry, '#a89cc4');
      ell(g, p.x, p.y, p.rx - 8, p.ry - 4, '#b9aed2');
      for (let i = 0; i < 14; i++) px(g, p.x - p.rx + 4 + i * 5, p.y + ((i * 7) % 11) - 5, 2, 1, STONE_DARK);
    },
    cobble(g, p) {
      ell(g, p.x, p.y, p.rx + 2, p.ry + 2, '#5a4a38'); ell(g, p.x, p.y, p.rx, p.ry, '#a8956e'); ell(g, p.x, p.y, p.rx - 8, p.ry - 5, '#b8a47e');
      for (let i = 0; i < 40; i++) {                                    // scattered paving stones
        const angle = i * 2.4, ring = ((i * 7) % 10) / 10;
        px(g, Math.round(p.x + Math.cos(angle) * (p.rx - 4) * ring), Math.round(p.y + Math.sin(angle) * (p.ry - 3) * ring), 3, 2, '#8a7656');
      }
    },
    sand(g, p) {
      ell(g, p.x, p.y, p.rx + 1, p.ry + 1, '#a8905a'); ell(g, p.x, p.y, p.rx, p.ry, '#dcc994');
      for (let i = 0; i < 8; i++) px(g, p.x - p.rx + 5 + i * 4, p.y + ((i * 5) % 7) - 3, 1, 1, '#b8a070');
    },
    dirt(g, p) {
      ell(g, p.x, p.y, p.rx + 2, p.ry + 2, SOIL_DARK); ell(g, p.x, p.y, p.rx, p.ry, SOIL);
      for (let i = 0; i < 10; i++) px(g, p.x - p.rx + 5 + i * 4, p.y + ((i * 3) % 9) - 4, 2, 1, SOIL_DARK);
    }
  };

  /** A tilled field: soil with furrows, then rows of one crop. `crop` is 0 wheat, 1 cabbages, 2 pumpkins. */
  function paintField(g, f) {
    const w = f.x1 - f.x0, h = f.y1 - f.y0;
    px(g, f.x0 - 1, f.y0 - 1, w + 2, h + 2, SOIL_DARK); px(g, f.x0, f.y0, w, h, SOIL);
    for (let y = f.y0 + 4; y < f.y1 - 2; y += 6) {
      px(g, f.x0 + 1, y + 3, w - 2, 1, SOIL_DARK);
      for (let x = f.x0 + 4; x < f.x1 - 3; x += 5) {
        if (f.crop === 0) { px(g, x, y - 2, 1, 5, '#e0c24a'); px(g, x - 1, y - 3, 3, 2, '#f0d66a'); }
        else if (f.crop === 1) { disc(g, x, y, 2, '#4f9a5a'); px(g, x - 1, y - 1, 2, 1, '#9ad49a'); }
        else { disc(g, x, y, 2, '#e0803a'); px(g, x, y - 3, 2, 2, '#3f7d4f'); }
      }
    }
  }

  /* ---------- static items, drawn at their feet (x, y) ---------- */
  const barrel = (g, x, y) => { px(g, x - 3, y - 8, 7, 8, '#6a4426'); px(g, x - 3, y - 8, 7, 2, '#8a5a30'); px(g, x - 3, y - 6, 7, 1, WOOD_DARK); px(g, x - 3, y - 3, 7, 1, WOOD_DARK); };
  const crate = (g, x, y, w) => { px(g, x - w / 2, y - w, w, w, WOOD_LIGHT); px(g, x - w / 2, y - w, w, 1, WOOD); px(g, x - w / 2, y - 1, w, 1, WOOD_DARK); px(g, x - 1, y - w, 1, w, WOOD_DARK); };

  const ITEMS = {
    bench(g, it) {
      const { x, y } = it;
      px(g, x - 9, y - 3, 18, 3, WOOD_LIGHT); px(g, x - 8, y + 1, 2, 3, WOOD_DARK); px(g, x + 6, y + 1, 2, 3, WOOD_DARK);
      if (it.facing === 'north') { px(g, x - 9, y - 2, 18, 5, WOOD); px(g, x - 9, y - 2, 18, 1, WOOD_LIGHT); }
      else { px(g, x - 9, y - 9, 18, 3, WOOD); px(g, x - 8, y - 9, 1, 6, WOOD_DARK); px(g, x + 7, y - 9, 1, 6, WOOD_DARK); }
    },
    barrels(g, it) { barrel(g, it.x, it.y); px(g, it.x - 2, it.y - 13, 5, 5, '#8a5a30'); px(g, it.x - 2, it.y - 11, 5, 1, WOOD_DARK); },
    crates(g, it) { crate(g, it.x, it.y, 8); crate(g, it.x - 1, it.y - 8, 6); },
    flowerpots(g, it) {
      [[-3, 5, 0], [3, 6, 1]].forEach(([dx, h, i]) => {
        px(g, it.x + dx - 2, it.y - h, 4, h, '#c0603a'); px(g, it.x + dx - 2, it.y - h, 4, 1, '#d9784a');
        px(g, it.x + dx - 1, it.y - h - 3, 1, 3, '#3f7d4f'); px(g, it.x + dx - 2, it.y - h - 4, 3, 2, FLOWERS[i]);
      });
    },
    woodpile(g, it) {
      [[-4, 0, 8], [-3, 3, 6], [-2, 6, 4]].forEach(([dx, up, w]) => px(g, it.x + dx, it.y - 3 - up, w, 3, '#8a5a30'));
      [-2, 2].forEach(dx => px(g, it.x + dx, it.y - 2, 1, 1, '#d9b080'));
    },
    mailbox(g, it) { px(g, it.x - 1, it.y - 10, 2, 10, WOOD_DARK); px(g, it.x - 3, it.y - 14, 7, 4, '#a82e2e'); px(g, it.x + 3, it.y - 16, 1, 3, '#ffb83d'); },
    haybale(g, it) { px(g, it.x - 4, it.y - 7, 8, 7, HAY); px(g, it.x - 4, it.y - 4, 8, 1, HAY_DARK); px(g, it.x - 1, it.y - 7, 1, 7, HAY_DARK); },
    laundry(g, it) {
      const left = it.x - it.w / 2, line = it.y - 36;
      px(g, left, line, it.w, 1, WOOD_DARK);
      [['#d94f4f', 1], ['#f4e8c8', 5]].forEach(([colour, dx]) => { if (dx + 3 <= it.w) px(g, left + dx, line + 1, 3, 6, colour); });
    },
    well(g, it) {
      const { x, y } = it;
      px(g, x - 9, y - 8, 18, 8, STONE); px(g, x - 9, y - 8, 18, 2, STONE_LIGHT); px(g, x - 9, y - 1, 18, 1, STONE_DARK);
      px(g, x - 6, y - 9, 12, 3, '#2a5a7a');
      px(g, x - 9, y - 19, 2, 11, WOOD); px(g, x + 7, y - 19, 2, 11, WOOD);
      px(g, x - 11, y - 22, 22, 4, '#8a3d3d'); px(g, x - 11, y - 19, 22, 1, shade('#8a3d3d', -40));
      px(g, x, y - 18, 1, 7, WOOD_DARK); px(g, x - 2, y - 12, 5, 3, WOOD_LIGHT);
    },
    cart(g, it) {
      const { x, y } = it;
      px(g, x - 9, y - 8, 18, 4, WOOD); px(g, x - 8, y - 12, 16, 5, HAY); px(g, x - 8, y - 10, 16, 1, HAY_DARK);
      px(g, x + 9, y - 8, 6, 2, WOOD_DARK);
      [-5, 5].forEach(dx => { disc(g, x + dx, y - 3, 3, WOOD_DARK); disc(g, x + dx, y - 3, 1, WOOD_LIGHT); });
    },
    garden(g, it) {
      const { x, y } = it;
      px(g, x - 10, y - 5, 20, 5, '#5a3a28');
      disc(g, x - 6, y - 8, 4, '#3f7d4f'); disc(g, x + 6, y - 8, 3, '#4a9a5a');
      for (let i = 0; i < 6; i++) px(g, x - 9 + i * 4, y - 6 - (i % 2), 2, 2, FLOWERS[i % FLOWERS.length]);
    },
    signpost(g, it) {
      const { x, y } = it;
      px(g, x - 1, y - 22, 2, 22, WOOD_DARK);
      px(g, x - 10, y - 21, 11, 5, WOOD_LIGHT); px(g, x - 10, y - 21, 11, 1, WOOD);
      px(g, x, y - 14, 11, 5, WOOD_LIGHT); px(g, x, y - 14, 11, 1, WOOD);
      px(g, x - 8, y - 19, 6, 1, WOOD_DARK); px(g, x + 2, y - 12, 6, 1, WOOD_DARK);
    },
    /** A stretch of rail fence: `w` wide and `h` tall as seen from above, standing on y. Wide ones run east-west, tall ones north-south. */
    fence(g, it) {
      const { x, y, w, h } = it, left = Math.round(x - w / 2), top = y - h;
      if (w >= h) {
        px(g, left, y - 9, w, 2, WOOD_LIGHT); px(g, left, y - 5, w, 2, WOOD);
        for (let post = left; post < left + w; post += FENCE_POST_SPACING) px(g, post, y - 11, 3, 11, WOOD_DARK);
        px(g, left + w - 3, y - 11, 3, 11, WOOD_DARK);
      } else {
        px(g, left + 1, top - 4, 2, h + 4, WOOD);
        for (let post = y; post > top; post -= FENCE_POST_SPACING) px(g, left, post - 11, 4, 11, WOOD_DARK);
        px(g, left, top - 11, 4, 11, WOOD_DARK);
      }
    },
    /** A signpost with an arm for each place it points to: its label in the tiny font on a board, and an arrowhead (or a triangle for straight ahead). */
    waypost(g, it, text) {
      const { x, y, arms } = it, labels = (text.waypost && text.waypost.labels) || {};
      const height = arms.length * (WAYPOST_ARM_HEIGHT + WAYPOST_ARM_GAP) + WAYPOST_TOP_MARGIN;
      px(g, x - 1, y - height, 2, height, WOOD_DARK);
      arms.forEach((arm, i) => {
        const label = labels[arm.to] || '', w = Town.gfx.tinyWidth(label) + 2 * WAYPOST_PAD, top = y - height + WAYPOST_TOP_MARGIN - 1 + i * (WAYPOST_ARM_HEIGHT + WAYPOST_ARM_GAP);
        if (!label) console.warn(`data.scenery.waypost.labels.${arm.to} is missing; that signpost arm is blank.`);
        const left = arm.dir === 'w' ? x - w : arm.dir === 'e' ? x : x - Math.round(w / 2);
        px(g, left - 1, top - 1, w + 2, WAYPOST_ARM_HEIGHT + 2, WOOD_DARK); px(g, left, top, w, WAYPOST_ARM_HEIGHT, WOOD_LIGHT);
        Town.gfx.tinyText(g, left + WAYPOST_PAD, top + 1, label, '#2a1d3a');
        const tipX = arm.dir === 'w' ? left - 1 : left + w + 1, tipDir = arm.dir === 'w' ? -1 : 1;
        for (let k = 0; k < 3; k++) px(g, tipX + tipDir * k, top + k, 1, WAYPOST_ARM_HEIGHT - 2 * k, WOOD_LIGHT);
        if (arm.dir === 'n' || arm.dir === 's') {      // straight on: a small triangle at the end of the board
          const cy = top + WAYPOST_ARM_HEIGHT / 2, down = arm.dir === 's';
          for (let k = 0; k < 3; k++) px(g, left + w - 6 + (down ? k : 2 - k), Math.round(cy) - 1 + k, 5 - 2 * (down ? k : 2 - k), 1, '#2a1d3a');
        }
      });
    },
    haystack(g, it) {
      const { x, y } = it;
      for (let r = 0; r < 14; r++) { const half = 3 + Math.round(r * 0.45); px(g, x - half, y - 14 + r, half * 2, 1, r % 4 === 3 ? HAY_DARK : HAY); }
      px(g, x - 1, y - 16, 2, 3, HAY_DARK);
    },
    scarecrow(g, it) {
      const { x, y } = it;
      px(g, x - 1, y - 18, 2, 18, WOOD); px(g, x - 8, y - 14, 16, 2, WOOD);
      px(g, x - 3, y - 14, 6, 7, '#4f8ad9'); px(g, x - 3, y - 14, 6, 1, shade('#4f8ad9', 24));
      disc(g, x, y - 20, 3, '#e8d08a'); px(g, x - 5, y - 23, 10, 2, '#5a3a28'); px(g, x - 3, y - 27, 6, 4, '#5a3a28');
      px(g, x - 9, y - 13, 2, 3, HAY); px(g, x + 7, y - 13, 2, 3, HAY);
    },
    flowerbed(g, it) {
      const left = it.x - it.w / 2;
      px(g, left, it.y - 9, it.w, 9, '#5a3a28'); px(g, left, it.y - 9, it.w, 1, WOOD_LIGHT);
      for (let i = 0; i < it.w / 4; i++) { px(g, left + 2 + i * 4, it.y - 7 - (i % 3), 2, 2, FLOWERS[i % FLOWERS.length]); px(g, left + 2 + i * 4, it.y - 5, 1, 3, '#3f7d4f'); }
    },
    slide(g, it) {
      const { x, y } = it;
      px(g, x - 12, y - 4, 4, 22, WOOD_LIGHT); px(g, x - 12, y - 4, 4, 1, WOOD);   // the ladder tower
      for (let i = 0; i < 14; i++) px(g, x - 8 + i, y - 2 + Math.round(i * 1.1), 2, 3, '#e0a02f');
      px(g, x - 8, y - 4, 2, 4, WOOD);
    },
    seesaw(g, it) {
      const { x, y } = it;
      for (let i = 0; i < 22; i++) px(g, x - 11 + i, y - 10 + Math.round(i * 0.3), 1, 2, WOOD_LIGHT);
      px(g, x - 2, y - 6, 4, 6, WOOD_DARK);
      px(g, x - 13, y - 13, 3, 3, '#d94f4f'); px(g, x + 10, y - 5, 3, 3, '#3f78c8');
    },
    log(g, it) { px(g, it.x - 8, it.y - 4, 16, 5, '#6a4426'); px(g, it.x - 8, it.y - 4, 16, 1, '#8a5a30'); px(g, it.flip ? it.x + 6 : it.x - 8, it.y - 3, 2, 3, '#c9a070'); },
    tent(g, it) {
      const { x, y } = it;
      for (let r = 0; r < 20; r++) { const half = Math.round(r * 0.7); px(g, x - half, y - 20 + r, half * 2 + 1, 1, r % 5 === 4 ? '#a8692a' : '#c9873a'); }
      for (let r = 0; r < 12; r++) { const half = Math.round(r * 0.3); px(g, x - half, y - 12 + r, half * 2 + 1, 1, '#2a160e'); }
      px(g, x, y - 23, 1, 4, WOOD_DARK); px(g, x + 1, y - 23, 4, 2, '#d94f4f');
    },
    cafe(g, it, text) {
      // The cafe is a house in everything but its sign, so it goes through the ordinary building painter.
      const sign = (text.cafe && text.cafe.sign) || '';          // the sign's wording is content: data.scenery.cafe.sign
      Town.buildings.draw(g, {
        kind: 'work', index: 0, x: it.x, b: it.y, w: it.w, wallH: 46, roofH: 24, storeys: 1, style: 'hip',
        wall: '#e8d3a5', roof: '#a0523c', texture: 'timber', doorColor: '#2f5a7a', awning: CANOPIES[0], shutters: '#2f6a4a',
        flowers: true, sign, windows: [{ x: it.x - 27, y: it.y - Town.design.GROUND_WINDOW_RISE }, { x: it.x + 17, y: it.y - Town.design.GROUND_WINDOW_RISE }]
      });
    },
    table(g, it) {
      const { x, y } = it, [a, b] = UMBRELLAS[it.umbrella % UMBRELLAS.length];
      px(g, x - 1, y - 14, 2, 14, WOOD_DARK);                                              // pole
      ell(g, x, y - 5, 6, 2, '#f4e8c8'); ell(g, x, y - 5, 5, 1, '#fff7e0');                // tabletop
      px(g, x - 8, y - 4, 2, 4, WOOD_DARK); px(g, x + 6, y - 4, 2, 4, WOOD_DARK);          // chairs
      ell(g, x, y - 16, 11, 4, a); for (let i = -10; i <= 10; i += 4) px(g, x + i, y - 17, 2, 3, b);
    },
    /* The open barn. You see into it from the front: a straw floor, the back wall with a plate over each stall, the
       partitions between stalls, and the roof above. Its sizes come from scenery.js so the two can't drift apart. */
    barn(g, it, text) {
      const { wall, floorDepth, wallH, roofH, stall } = Town.scenery.FARM;
      const { x, y: b, w } = it, half = w / 2, left = x - half, backTop = b - floorDepth - wallH, roofTop = backTop - roofH;
      px(g, left, b - floorDepth, w, floorDepth, '#c9a860');                                 // straw floor
      for (let i = 0; i < 46; i++) px(g, left + wall + ((i * 37) % (w - 2 * wall - 4)), b - floorDepth + 3 + ((i * 11) % (floorDepth - 8)), 2, 1, '#e0c27a');
      px(g, left, b - 2, w, 2, '#8a6a3a');
      px(g, left, backTop, w, wallH, '#a8432f');                                              // back wall, with plank lines
      for (let yy = backTop + 4; yy < backTop + wallH; yy += 4) px(g, left, yy, w, 1, '#8a3422');
      px(g, left, b - floorDepth - 2, w, 2, '#5a2a1c');
      px(g, left, backTop, wall, floorDepth + wallH, '#7a2f20'); px(g, x + half - wall, backTop, wall, floorDepth + wallH, '#7a2f20');   // side walls
      for (let i = 1; i < Math.round((w - 2 * wall) / stall); i++) {                          // partitions between the stalls
        const post = left + wall + stall * i;
        px(g, post - 1, b - floorDepth + 2, 3, Town.scenery.FARM.partitionH, WOOD); px(g, post - 1, b - floorDepth + 2, 3, 2, WOOD_LIGHT);
      }
      for (let r = 0; r < roofH; r++) {                                                       // a gambrel roof: steep low, shallow high
        const t = r / roofH, share = t < 0.5 ? 0.3 + 0.45 * (t / 0.5) : 0.75 + 0.25 * ((t - 0.5) / 0.5);
        const hw = Math.round((half + 5) * share);
        px(g, x - hw, roofTop + r, hw * 2, 1, r % 4 === 3 ? '#3a2c28' : '#5a4a3a');
      }
      px(g, left - 5, backTop - 2, w + 10, 3, '#2a1c18');
      Town.buildings.drawLabel(g, x, backTop + 3, (text.farm && text.farm.sign) || '', '#ffb83d');
    },
    /** The little plate over a stall: the client's short name. 8px per letter, so five letters just fit a stall. */
    stallsign(g, it) {
      const width = it.label.length * 8 + 2, py = it.y - Town.scenery.FARM.plateRise;
      px(g, it.x - width / 2, py - 1, width, 11, '#12082a');
      g.font = '8px "Press Start 2P", monospace'; g.textBaseline = 'top'; g.fillStyle = '#7ee7f5';
      g.fillText(it.label, Math.round(it.x - width / 2 + 1), py + 1);
    },
    silo(g, it) {
      const { siloW, siloH } = Town.scenery.FARM, half = siloW / 2, { x, y } = it;
      const body = siloH - 12;                                       // the rest of siloH is the dome and the vent on top
      px(g, x - half, y - body, siloW, body, '#b0b8c8'); px(g, x - half, y - body, 6, body, '#c9d0dc'); px(g, x + half - 6, y - body, 6, body, '#8a92a6');
      for (let yy = y - body + 10; yy < y; yy += 14) px(g, x - half, yy, siloW, 1, '#6a7288');
      ell(g, x, y - body, half, 7, '#8a92a6'); ell(g, x, y - body - 2, half, 8, '#cfd6e2'); px(g, x - 1, y - siloH, 2, 5, '#6a7288');
      px(g, x - half - 1, y - 2, siloW + 2, 3, STONE_DARK);
    },
    farmsign(g, it, text) {
      const { signW, signH } = Town.scenery.FARM, half = signW / 2, { x, y } = it, lines = (text.farm && text.farm.board) || [];
      px(g, x - half + 3, y - signH, 3, signH, WOOD_DARK); px(g, x + half - 6, y - signH, 3, signH, WOOD_DARK);        // posts
      px(g, x - half, y - signH + 2, signW, 26, '#12082a'); px(g, x - half + 2, y - signH + 4, signW - 4, 22, '#6a4426');   // board
      g.font = '8px "Press Start 2P", monospace'; g.textBaseline = 'top'; g.fillStyle = '#ffb83d';
      lines.slice(0, 2).forEach((line, i) => g.fillText(line, Math.round(x - line.length * 4), y - 26 + i * 10));
    },
    trough(g, it) {
      const w = Town.scenery.FARM.troughW, half = w / 2;
      px(g, it.x - half, it.y - 6, w, 6, WOOD); px(g, it.x - half, it.y - 6, w, 1, WOOD_LIGHT); px(g, it.x - half + 2, it.y - 5, w - 4, 2, WATER);
      px(g, it.x - half + 1, it.y, 2, 2, WOOD_DARK); px(g, it.x + half - 3, it.y, 2, 2, WOOD_DARK);
    },
    rug(g, it) {
      const [base, trim] = RUGS[it.colour % RUGS.length];
      px(g, it.x - 9, it.y - 5, 18, 6, base); px(g, it.x - 9, it.y - 5, 18, 1, trim); px(g, it.x - 9, it.y, 18, 1, trim);
      [[-5, '#ffd24a'], [0, '#c9c0d8'], [5, '#d94f4f']].forEach(([dx, colour]) => px(g, it.x + dx - 1, it.y - 4, 3, 3, colour));   // trinkets laid out for sale
    },
    stall(g, it) {
      const { x, y } = it, [a, b] = CANOPIES[it.canopy % CANOPIES.length];
      px(g, x - 13, y - 8, 26, 8, WOOD); px(g, x - 13, y - 8, 26, 2, WOOD_LIGHT);
      WARES[(it.goods || 0) % WARES.length].forEach((colour, i) => disc(g, x - 9 + i * 5, y - 10, 2, colour));
      px(g, x - 14, y - 22, 2, 14, WOOD_DARK); px(g, x + 12, y - 22, 2, 14, WOOD_DARK);
      for (let i = 0; i < 7; i++) { const col = i % 2 ? b : a; px(g, x - 14 + i * 4, y - 27, 4, 6, col); px(g, x - 13 + i * 4, y - 21, 2, 1, col); }
    }
  };

  /** Paint the flat ground cover (paving and fields) into the world canvas `g`. Do this before the buildings. */
  function paintGround(g, scenery) {
    scenery.paving.forEach(p => {
      if (PAVING[p.kind]) PAVING[p.kind](g, p);
      else console.error(`props.js has no paving called "${p.kind}"; it was skipped.`);
    });
    scenery.fields.forEach(f => paintField(g, f));
  }

  /** Paint the standing items into `g`, back to front. Do this after the buildings. `text` is data.scenery (for the cafe's sign). */
  function paintItems(g, scenery, text) {
    [...scenery.items].sort((a, b) => a.y - b.y).forEach(it => {
      if (ITEMS[it.type]) ITEMS[it.type](g, it, text);
      else console.error(`props.js has no painter for the item "${it.type}"; it was skipped.`);
    });
  }

  /* ---------- attractions: things you can use ---------- */
  const SPEECH_WRAP = 14;
  const SPEECH_SECONDS = 3.2;
  const COIN_SECONDS = 0.9;
  const FLARE_SECONDS = 1.4;
  const PUSH_SECONDS = 4;
  const SWING_CHAIN = 18;

  const flame = (c, x, y, h, w, colour) => {
    for (let i = 0; i < h; i++) {
      const half = Math.round((w / 2) * (1 - i / h) ** 0.7);
      px(c, x - half, y - i, half * 2 + 1, 1, colour);
    }
  };

  const BONFIRE_SCALE = 1.7;   // the flea market's bonfire is this much bigger than the camp's campfire

  /** Logs, a ring of stones and layered flames at `scale` times the campfire's size; a flare (from using it) makes it surge. */
  function drawFire(c, sx, sy, a, scale) {
    const calm = Town.prefs.reduceMotion;
    const surge = 1 + a.flare * 0.9;
    const r = n => Math.round(n * scale);
    px(c, sx - r(9), sy + 1, r(18), r(3), WOOD_DARK); px(c, sx - r(7), sy - r(1), r(14), r(3), '#6a4426');            // crossed logs
    const stones = Math.round(8 * scale);
    for (let i = 0; i < stones; i++) {                                                                                // ring of stones
      const angle = (i / stones) * 2 * Math.PI;
      px(c, Math.round(sx + Math.cos(angle) * r(11)), Math.round(sy + 4 + Math.sin(angle) * r(4)), 2, 2, STONE_DARK);
    }
    const wobble = k => (calm ? 0 : Math.sin(a.clock * 13 + k * 2));
    [[-4, 8, 6], [0, 13, 8], [4, 9, 6]].forEach(([dx, h, w], k) => flame(c, sx + r(dx), sy, Math.round((h + 3 * wobble(k)) * scale * surge), r(w), '#e0502f'));
    [[-2, 6, 4], [2, 9, 5]].forEach(([dx, h, w], k) => flame(c, sx + r(dx), sy, Math.round((h + 2 * wobble(k + 3)) * scale * surge), r(w), '#ff9a3c'));
    flame(c, sx, sy, Math.round((5 + 2 * wobble(7)) * scale * surge), r(3), '#ffe28a');
  }

  /** How each attraction draws itself each frame: (canvas, screenX, screenY, attraction). */
  const DRAWERS = {
    fountain(c, sx, sy, a) {
      const calm = Town.prefs.reduceMotion;
      ell(c, sx, sy + 2, 21, 10, STONE_DARK); ell(c, sx, sy, 20, 9, STONE_LIGHT); ell(c, sx, sy + 1, 17, 7, WATER);
      ell(c, sx - 4, sy, 9, 3, shade('#4aa6c4', 30));
      px(c, sx - 3, sy - 14, 6, 14, STONE); px(c, sx - 3, sy - 14, 2, 14, STONE_LIGHT);
      ell(c, sx, sy - 14, 8, 3, STONE_LIGHT); ell(c, sx, sy - 14, 6, 2, WATER);
      px(c, sx - 1, sy - 22, 2, 8, WATER_LIGHT);
      for (let k = 0; k < 8; k++) {
        const phase = calm ? (k / 8) : (a.clock * 0.9 + k / 8) % 1;
        const angle = k * 0.785, reach = 4 + phase * 13;
        px(c, Math.round(sx + Math.cos(angle) * reach), Math.round(sy - 22 + 32 * phase * phase - 18 * phase), 1, 2, WATER_LIGHT);
      }
      if (!calm) {
        c.globalAlpha = 0.5 + 0.3 * Math.sin(a.clock * 4);
        c.strokeStyle = '#d8f6ff'; c.lineWidth = 1;
        c.beginPath(); c.ellipse(sx, sy + 1, 9 + Math.sin(a.clock * 3) * 2, 3, 0, 0, 6.283); c.stroke();
        c.globalAlpha = 1;
      }
      if (a.coin > 0) {                                           // the coin you tossed, in a little arc
        const t = 1 - a.coin / COIN_SECONDS;
        px(c, Math.round(sx + 16 * (1 - t)), Math.round(sy + 14 * (1 - t) - Math.sin(t * Math.PI) * 18), 3, 3, '#ffd24a');
      }
    },
    campfire(c, sx, sy, a) { drawFire(c, sx, sy, a, 1); },
    bonfire(c, sx, sy, a) { drawFire(c, sx, sy, a, BONFIRE_SCALE); },
    swing(c, sx, sy, a) {
      const angle = Town.prefs.reduceMotion ? 0 : (0.1 + 0.4 * Math.min(1, a.push / PUSH_SECONDS)) * Math.sin(a.clock * 3.4);
      const top = sy - 26, seatX = sx + SWING_CHAIN * Math.sin(angle), seatY = top + SWING_CHAIN * Math.cos(angle);
      px(c, sx - 14, top, 2, 26, WOOD); px(c, sx + 12, top, 2, 26, WOOD); px(c, sx - 15, top - 1, 30, 2, WOOD_DARK);
      [-4, 4].forEach(dx => {
        for (let i = 0; i <= SWING_CHAIN; i += 2) px(c, Math.round(sx + dx + (seatX - sx) * i / SWING_CHAIN), Math.round(top + (seatY - top) * i / SWING_CHAIN), 1, 2, '#c9c0d8');
      });
      px(c, Math.round(seatX) - 6, Math.round(seatY), 12, 2, '#d94f4f');
    }
  };

  /* Per-type tables. The sizes mirror what scenery.js claims as obstacles and footprints, so if you resize a
     painter here, change the matching numbers there. */
  /** How high above its anchor each attraction's speech bubble floats. */
  const BUBBLE_HEIGHT = { fountain: 38, campfire: 34, bonfire: 50, swing: 40, cafe: 66, market: 44, scarecrow: 34, farm: 44 };
  const DEFAULT_BUBBLE_HEIGHT = 34;
  /** The area a tap counts as touching (half-width, half-height), used by main.js's actorAt. */
  const TAP_AREA = { fountain: [24, 16], campfire: [14, 14], bonfire: [20, 22], swing: [18, 18], cafe: [36, 20], market: [16, 16], scarecrow: [8, 14], farm: [40, 18] };
  const DEFAULT_TAP_AREA = [8, 8];

  class Attraction {
    /** `text` is data.scenery[type], or null when content.js has none: the thing is still drawn, but can't be used. */
    constructor(spec, text, rnd, opener) {
      this.opener = opener || null;                   // some attractions open a dialog instead of speaking a line (the farm sign)
      this.type = spec.type;
      this.x = spec.x; this.y = spec.y;               // where you stand to use it (and its depth)
      this.cx = spec.cx; this.cy = spec.cy;           // the middle of what is drawn
      this.text = text;
      this.rnd = rnd;
      this.clock = rnd() * 10;
      this.sayTime = 0; this.sayLines = [];
      this.coin = 0; this.flare = 0; this.push = 0;
      [this.hitW, this.hitH] = TAP_AREA[spec.type] || DEFAULT_TAP_AREA;
    }

    get name() { return this.type; }
    get bodyY() { return this.cy - 8; }
    get prompt() { return `${this.text.prompt}  [E]`; }

    canInteract(player) { return !!this.text && dist(this, player) < Town.INTERACT_RANGE; }

    update(dt) {
      this.clock += dt;
      this.sayTime = Math.max(0, this.sayTime - dt);
      this.coin = Math.max(0, this.coin - dt);
      this.flare = Math.max(0, this.flare - dt / FLARE_SECONDS);
      this.push = Math.max(0, this.push - dt);
    }

    /** Returns the line spoken, so it can also be announced to screen readers. */
    interact(audio) {
      if (!this.text) return undefined;
      if (this.opener) { audio.blip(); this.opener(); return undefined; }
      const lines = this.text.lines, line = lines[Math.floor(this.rnd() * lines.length)];
      this.sayTime = SPEECH_SECONDS;
      this.sayLines = wrapText(line, SPEECH_WRAP);
      if (this.type === 'fountain') this.coin = COIN_SECONDS;
      else if (this.type === 'campfire' || this.type === 'bonfire') this.flare = 1;
      else if (this.type === 'swing') this.push = PUSH_SECONDS;
      audio.blip();
      return line;
    }

    draw(c, camX, camY) {
      const draw = DRAWERS[this.type];
      if (draw) draw(c, Math.round(this.cx - camX), Math.round(this.cy - camY), this);
    }

    drawOverlay(c, camX, camY) {
      if (this.sayTime <= 0) return;
      speechBubble(c, Math.round(this.cx - camX), Math.round(this.cy - camY) - (BUBBLE_HEIGHT[this.type] || DEFAULT_BUBBLE_HEIGHT), this.sayLines);
    }
  }

  /**
   * One actor per attraction in the plan; `text` is data.scenery. An attraction whose text is missing or has
   * no lines is still drawn (the fountain, campfire and swing are painted by their actor) but can't be used, and
   * the console says which key to add.
   */
  function createAttractions(scenery, text, rnd, openers = {}) {
    return scenery.attractions.map(spec => {
      const own = text[spec.type], opener = openers[spec.type];
      const usable = own && own.prompt && (opener || (own.lines && own.lines.length));
      if (!usable) console.warn(`data.scenery.${spec.type} needs a prompt and at least one line; the ${spec.type} can't be used.`);
      return new Attraction(spec, usable ? own : null, rnd, opener);
    });
  }

  return { paintGround, paintItems, createAttractions };
})();
