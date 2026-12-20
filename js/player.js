/* The player: whichever traveller was chosen (see characters.js). Handles movement against the world;
   the character knows how to draw itself. */
Town.Player = class Player {
  static SPEED = 78;

  constructor(x, y) {
    this.x = x; this.y = y;
    this.face = 'down';
    this.moving = false;
    this.character = Town.characters.byId(Town.characters.DEFAULT_ID);
  }

  setCharacter(character) { this.character = character; }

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
    this.character.draw(c, Math.round(this.x - camX), Math.round(this.y - camY), { t, face: this.face, moving: this.moving });
  }
};
