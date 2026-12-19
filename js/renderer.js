/* Per-frame drawing: the pre-rendered world, y-sorted actors, particles and dusk lighting.
   The Renderer also owns the canvas size, picking a pixel scale that suits the screen. */
Town.Renderer = (() => {
  const { px, disc, ell, clamp } = Town.gfx;

class Renderer {
  static VIEW_HEIGHT = 240;      // preferred logical height; the pixel scale is derived from it
  static MIN_VIEW_WIDTH = 160;   // narrowest view we allow, so phones in portrait still get a big spirit
  static DUSK = 'rgba(18,12,58,.36)';

  constructor(canvas, world, worldCanvas, particles) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lightCanvas = document.createElement('canvas');
    this.light = this.lightCanvas.getContext('2d');
    this.world = world;
    this.worldCanvas = worldCanvas;
    this.particles = particles;
    this.scale = 1; this.width = 0; this.height = 0;
    this.resize();
    this.camX = 0; this.camY = 0;
  }

  /** Choose a whole number of *device* pixels per game pixel so art stays crisp at any zoom or DPR. */
  resize() {
    const { VIEW_HEIGHT, MIN_VIEW_WIDTH } = Renderer;
    const dpr = window.devicePixelRatio || 1;
    const byHeight = Math.floor((innerHeight * dpr) / VIEW_HEIGHT);
    const byWidth = Math.floor((innerWidth * dpr) / MIN_VIEW_WIDTH);
    const deviceScale = Math.max(1, Math.min(byHeight, byWidth));
    this.scale = deviceScale / dpr;                       // CSS pixels per game pixel
    this.width = Math.ceil(innerWidth / this.scale);
    this.height = Math.ceil(innerHeight / this.scale);
    [this.canvas, this.lightCanvas].forEach(c => { c.width = this.width; c.height = this.height; });
    this.canvas.style.width = this.width * this.scale + 'px';
    this.canvas.style.height = this.height * this.scale + 'px';
    this.ctx.imageSmoothingEnabled = false;
  }

  /** Camera position that centres the target, clamped to the world (or centred if the world is smaller). */
  cameraTarget(x, y) {
    const { W, H } = this.world;
    return {
      x: this.width >= W ? (W - this.width) / 2 : clamp(x - this.width / 2, 0, W - this.width),
      y: this.height >= H ? (H - this.height) / 2 : clamp(y - this.height / 2 + 8, 0, H - this.height)
    };
  }

  followCamera(x, y, dt, snap) {
    const target = this.cameraTarget(x, y);
    const k = snap ? 1 : Math.min(1, dt * 5);
    this.camX += (target.x - this.camX) * k;
    this.camY += (target.y - this.camY) * k;
  }

  /** Screen (client) coordinates to world coordinates. */
  toWorld(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - r.left) / this.scale + Math.round(this.camX),
      y: (clientY - r.top) / this.scale + Math.round(this.camY)
    };
  }

  isVisible(x, y, margin = 40) {
    return x > this.camX - margin && x < this.camX + this.width + margin &&
           y > this.camY - margin - 40 && y < this.camY + this.height + margin + 40;
  }

  /** `actors` are the creatures, villagers and attractions: anything with x, y, draw() and optionally drawOverlay(). */
  frame({ t, player, actors, visited }) {
    const c = this.ctx, { world } = this;
    const cx = Math.round(this.camX), cy = Math.round(this.camY);
    const visible = (x, y, m) => this.isVisible(x, y, m);
    const { oracle } = world;

    c.fillStyle = '#150f38'; c.fillRect(0, 0, this.width, this.height);
    c.drawImage(this.worldCanvas, -cx, -cy);
    this.drawPondSparkle(c, cx, cy, t);

    // Everything that stands in the scene is drawn back to front by its feet (y), so things overlap correctly.
    const drawList = [];
    world.trees.forEach(tr => { if (visible(tr.x, tr.y)) drawList.push([tr.y, () => this.drawTree(c, tr, cx, cy)]); });
    world.lamps.forEach(l => { if (visible(l.x, l.y)) drawList.push([l.y, () => this.drawLamp(c, l, cx, cy)]); });
    oracle.braziers.forEach(b => drawList.push([b.y, () => this.drawBrazier(c, b, cx, cy, t)]));
    actors.forEach(a => { if (visible(a.x, a.y)) drawList.push([a.y, () => a.draw(c, cx, cy)]); });
    drawList.push([player.y, () => player.draw(c, cx, cy, t)]);
    drawList.sort((a, b) => a[0] - b[0]).forEach(item => item[1]());
    actors.forEach(a => { if (a.drawOverlay && visible(a.x, a.y)) a.drawOverlay(c, cx, cy); });

    this.particles.draw(c, cx, cy, t, visible);
    this.drawOrb(c, oracle.orb, cx, cy, t);
    this.drawMarkers(c, visited, cx, cy, t);
    this.applyLighting(c, cx, cy, t, player);
  }

  drawPondSparkle(c, cx, cy, t) {
    const { pond } = this.world;
    for (let i = 0; i < 5; i++) {
      if (Math.sin(t * 2 + i * 2) > 0.5) px(c, Math.round(pond.x - 36 + i * 18 - cx), Math.round(pond.y - 8 + (i % 3) * 7 - cy), 3, 1, '#d8f6ff');
    }
  }

  drawTree(c, tree, cx, cy) {
    const x = Math.round(tree.x - cx) - 15, y = Math.round(tree.y - cy) - 35;
    ell(c, x + 15, y + 35, 8, 2, 'rgba(0,0,0,.25)');
    c.drawImage(Town.art.treeSprites[tree.variant], x, y);
  }

  drawLamp(c, lamp, cx, cy) {
    const x = Math.round(lamp.x - cx), y = Math.round(lamp.y - cy);
    px(c, x - 3, y, 6, 2, 'rgba(0,0,0,.25)'); px(c, x - 1, y - 16, 2, 16, '#2a2236');
    px(c, x - 3, y - 20, 6, 5, '#2a2236'); px(c, x - 2, y - 19, 4, 3, '#ffd27a');
  }

  drawBrazier(c, b, cx, cy, t) {
    const x = Math.round(b.x - cx), y = Math.round(b.y - cy);
    const h = 2 + Math.round(Math.sin(t * 14 + b.x));
    px(c, x - 2, y - 4 - h, 4, 4 + h, '#ff9a3c'); px(c, x - 1, y - 6 - h, 2, 3 + h, '#ffe28a');
  }

  drawOrb(c, orb, cx, cy, t) {
    if (!this.isVisible(orb.x, orb.y, 60)) return;
    const x = Math.round(orb.x - cx), y = Math.round(orb.y - cy + Math.sin(t * 2) * 4);
    for (let i = 0; i < 3; i++) {
      const r = 8 + ((t * 14 + i * 9) % 27);
      c.globalAlpha = Math.max(0, 1 - (r - 8) / 27) * 0.5;
      c.strokeStyle = '#d94f8c'; c.lineWidth = 1;
      c.beginPath(); c.ellipse(x, y + 3, r, r * 0.38, 0, 0, 6.283); c.stroke();
    }
    c.globalAlpha = 1;
    disc(c, x, y, 7, '#7a2c6e'); disc(c, x, y, 6, '#d94f8c'); disc(c, x - 1, y - 1, 4, '#f6a8cc'); disc(c, x - 2, y - 2, 2, '#ffffff');
  }

  /** A bobbing "!" over unvisited buildings, a tick over visited ones. */
  drawMarkers(c, visited, cx, cy, t) {
    this.world.stops.forEach(s => {
      if (!this.isVisible(s.x, s.markerY)) return;
      const x = Math.round(s.x - cx), y = Math.round(s.markerY - cy + (Town.prefs.reduceMotion ? 0 : Math.sin(t * 3 + s.index) * 2));
      if (visited.has(s.id)) {
        [[-4, 2], [-2, 4], [0, 2], [2, 0], [4, -2]].forEach(([dx, dy]) => px(c, x + dx, y + dy, 2, 2, '#7ee7f5'));
      } else {
        const col = s.kind === 'oracle' ? '#d94f8c' : '#ffb83d';
        px(c, x - 1, y - 6, 4, 8, '#12082a'); px(c, x, y - 5, 2, 6, col);
        px(c, x - 1, y + 2, 4, 4, '#12082a'); px(c, x, y + 3, 2, 2, col);
      }
    });
  }

  /** Darken the scene, punch soft holes where lights are, then add a warm glow on top. */
  applyLighting(c, cx, cy, t, player) {
    const l = this.light;
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, this.width, this.height);
    l.fillStyle = Renderer.DUSK; l.fillRect(0, 0, this.width, this.height);
    l.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const g = l.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = g; l.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const lit = [];
    this.world.lights.forEach(light => {
      if (!this.isVisible(light.x, light.y, light.r)) return;
      const flicker = light.flicker && !Town.prefs.reduceMotion ? 0.88 + 0.12 * Math.sin(t * 9 + light.x) : 1;
      const x = light.x - cx, y = light.y - cy, r = light.r * flicker;
      hole(x, y, r, Math.min(1, light.a * 1.3));
      lit.push({ x, y, r, light });
    });
    const px0 = player.x - cx, py0 = player.y - cy - 8;
    hole(px0, py0, 38, 0.85);
    c.drawImage(this.lightCanvas, 0, 0);

    c.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, rgb, a) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    lit.forEach(({ x, y, r, light }) => glow(x, y, r, light.col, light.a * 0.22));
    glow(px0, py0, 34, '126,231,245', 0.28);
    c.globalCompositeOperation = 'source-over';
  }
}

  return Renderer;
})();
