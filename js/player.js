/* The player: a hovering spirit. Handles movement against the world and drawing. */
Town.Player = class Player {
  static SPEED = 78;
  static BODY = ['...ccccc...', '..cwwwwwc..', '.cwwwwwwwc.', '.cwwwwwwwc.', '.cwwwwwwwc.', '.cwwwwwwwc.', '.cwwwwwwwc.', '..cwwwwwc..'];
  static TAIL = [7, 5, 3, 1];

  constructor(x, y) {
    this.x = x; this.y = y;
    this.face = 'down';
    this.moving = false;
  }

  /** Move by a direction vector (unit length or zero) for dt seconds, sliding along obstacles. */
  move(dirX, dirY, dt, world) {
    const before = { x: this.x, y: this.y };
    const dx = dirX * Player.SPEED * dt, dy = dirY * Player.SPEED * dt;
    if (dx && !world.blocked(this.x + dx, this.y)) this.x += dx;
    if (dy && !world.blocked(this.x, this.y + dy)) this.y += dy;
    const moved = Math.hypot(this.x - before.x, this.y - before.y);
    this.moving = moved > 0.01;
    if (dirX || dirY) {
      this.face = Math.abs(dirX) > Math.abs(dirY) ? (dirX < 0 ? 'left' : 'right') : (dirY < 0 ? 'up' : 'down');
    }
    return moved;
  }

  stop() { this.moving = false; }

  draw(c, camX, camY, t) {
    const { px, ell } = Town.gfx;
    const hover = Math.round(Math.sin(t * 3.2) * 1.5) - 4;
    const ox = Math.round(this.x - camX) - 5, oy = Math.round(this.y - camY) - 14 + hover;
    ell(c, Math.round(this.x - camX), Math.round(this.y - camY), hover < -5 ? 4 : 5, 2, 'rgba(0,0,0,.32)');

    const tailOffset = k => Math.round(Math.sin(t * 7 - k * 1.2) * (k + 1) * 0.6);
    const paintBody = (dx, dy, edge, fill) => {
      Player.BODY.forEach((row, ry) => {
        for (let rx = 0; rx < 11; rx++) {
          const ch = row[rx];
          if (ch !== '.') px(c, ox + rx + dx, oy + ry + dy, 1, 1, fill || (ch === 'c' ? edge : '#effcff'));
        }
      });
    };
    // outline pass, then the fill
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => paintBody(dx, dy, null, '#27567f'));
    Player.TAIL.forEach((w, k) => px(c, ox + 5 - (w >> 1) + tailOffset(k) - 1, oy + 8 + k, w + 2, 1, '#27567f'));
    paintBody(0, 0, '#8be8f7');
    Player.TAIL.forEach((w, k) => {
      c.globalAlpha = 1 - k * 0.18;
      px(c, ox + 5 - (w >> 1) + tailOffset(k), oy + 8 + k, w, 1, k < 1 ? '#effcff' : '#8be8f7');
    });
    c.globalAlpha = 1;

    const shift = this.face === 'left' ? -1 : this.face === 'right' ? 1 : 0;
    if (this.face === 'up') {
      px(c, ox + 3, oy + 3, 5, 1, '#8be8f7');
    } else {
      px(c, ox + 3 + shift, oy + 3, 1, 2, '#1b1440'); px(c, ox + 7 + shift, oy + 3, 1, 2, '#1b1440');
      if (this.face === 'down') px(c, ox + 4, oy + 6, 3, 1, '#f3a0c0');
    }
    if (Math.floor(t * 6) % 2 === 0) px(c, ox + 5, oy - 2, 1, 2, '#ffb83d');
    else px(c, ox + 5, oy - 3, 1, 3, '#ffd88a');
  }
};
