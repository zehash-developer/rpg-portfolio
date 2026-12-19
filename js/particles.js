/* Short-lived effects: footstep sparkles, chimney smoke, campfire sparks, oracle motes and fireflies. */
Town.Particles = class Particles {
  static SPARK_INTERVAL = 0.12;   // seconds between campfire sparks

  constructor(world, rnd) {
    this.world = world;
    this.list = [];
    this.smokeTimer = 0;
    this.sparkTimer = 0;
    this.trailTimer = 0;
    this.flies = Array.from({ length: Math.round((world.W * world.H) / 12000) }, () => ({
      x: rnd() * world.W, y: rnd() * world.H, angle: rnd() * 6.28, speed: 6 + rnd() * 8, phase: rnd() * 6
    }));
  }

  emit(kind, x, y, vx, vy, life) { this.list.push({ kind, x, y, vx, vy, life, max: life }); }

  update(dt, t, player) {
    this.trailTimer -= dt;
    if (player.moving && this.trailTimer <= 0) {
      this.trailTimer = 0.05;
      this.emit('trail', player.x + (Math.random() - 0.5) * 4, player.y - 5, 0, -6, 0.55);
    }
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      this.sparkTimer = Particles.SPARK_INTERVAL;
      if (!Town.prefs.reduceMotion) this.world.scenery.fires.forEach(f => this.emit('spark', f.x + (Math.random() - 0.5) * 6, f.y, (Math.random() - 0.5) * 8, -16 - Math.random() * 8, 1 + Math.random() * 0.8));
    }
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.7;
      this.world.chimneys.forEach(c => this.emit('smoke', c.x, c.y, 5 + Math.random() * 3, -9, 2.4));
      const { oracle } = this.world;
      if (oracle.orb) this.emit('mote', oracle.orb.x + (Math.random() - 0.5) * 60, oracle.orb.y + 40, 0, -14, 2.2);
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) this.list.splice(i, 1);
    }
    const { W, H } = this.world;
    this.flies.forEach(f => {
      f.angle += Math.sin(t * 0.7 + f.phase) * 1.5 * dt;
      f.x = (f.x + Math.cos(f.angle) * f.speed * dt + W) % W;
      f.y = (f.y + Math.sin(f.angle) * f.speed * dt + H) % H;
    });
  }

  draw(c, cx, cy, t, isVisible) {
    const { px } = Town.gfx;
    this.list.forEach(p => {
      const a = Math.max(0, p.life / p.max), x = Math.round(p.x - cx), y = Math.round(p.y - cy);
      c.globalAlpha = p.kind === 'trail' ? a * 0.7 : p.kind === 'smoke' ? a * 0.4 : a;
      if (p.kind === 'trail') px(c, x, y, 2, 2, '#8be8f7');
      else if (p.kind === 'smoke') { const s = 2 + Math.round((1 - a) * 3); px(c, x, y, s, s, '#cfc6e4'); }
      else if (p.kind === 'spark') px(c, x, y, 1, 1, a > 0.5 ? '#ffe28a' : '#ff9a3c');
      else px(c, x, y, 1, 2, '#f6e6ff');
    });
    c.globalAlpha = 1;
    this.flies.forEach(f => {
      if (!isVisible(f.x, f.y, 8)) return;
      c.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(t * 3 + f.phase * 3));
      px(c, Math.round(f.x - cx), Math.round(f.y - cy), 2, 2, '#ffe98a');
    });
    c.globalAlpha = 1;
  }
};
