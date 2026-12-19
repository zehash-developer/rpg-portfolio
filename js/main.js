/* Game orchestration: state machine, input, auto-walk routes, and the main loop.
   Everything else (world, art, creatures, audio, UI) lives in its own module. */
(function () {
  'use strict';
  const { audio, ui } = Town;
  const { dist, mulberry } = Town.gfx;

  const data = Town.data;
  const STEP_SOUND_INTERVAL = 0.3;     // seconds between footstep sounds
  const STUCK_TIMEOUT = 0.4;           // seconds without progress before an auto-walk gives up
  const FANFARE_DELAY_MS = 700;
  const DRAG_THRESHOLD = 12;           // screen px before a press counts as steering
  const JOYSTICK_RADIUS = 60;          // screen px; the steering anchor follows the finger beyond this
  const DIRECT_WALK_RANGE = 40;        // taps this close walk straight there instead of via the road
  const MOVE_KEYS = {
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1]
  };

  const world = Town.buildWorld(data);
  const stops = world.stops;
  const player = new Town.Player(world.spawn.x, world.spawn.y);
  const creatures = Town.creatures.spawn(world, mulberry(23));
  const particles = new Town.Particles(world, mulberry(5));
  const visited = new Set();

  /** 'title' -> 'play' <-> 'dialog'; 'plain' is the text-only view. */
  let state = 'title';
  let started = false;
  let renderer = null;
  let route = null;            // auto-walk: { points, index, stop?, open?, pet? }
  let stuckTime = 0;
  let stepTimer = 0;
  let fanfareTimer = null;
  let nearTarget = null;       // { stop } or { creature } within reach
  const held = new Set();      // KeyboardEvent.code values currently down
  const steer = { x: 0, y: 0 };

  /* ---------- progress ---------- */
  const saveVisited = () => Town.storage.set('visited', [...visited]);
  const refreshProgress = () => ui.updateProgress(stops, visited);
  /** Restore progress, ignoring ids that no longer exist after the content was edited. */
  function restoreVisited(ids) {
    const valid = new Set(stops.map(s => s.id));
    ids.filter(id => valid.has(id)).forEach(id => visited.add(id));
  }

  /* ---------- dialogs ---------- */
  function openStop(stop) {
    state = 'dialog';
    route = null;
    const firstTime = !visited.has(stop.id);
    visited.add(stop.id);
    saveVisited();
    refreshProgress();
    audio.duck(true);
    audio.open();
    if (stop.kind === 'oracle') audio.oracle();
    const allVisited = visited.size === stops.length;
    if (allVisited && firstTime) fanfareTimer = setTimeout(audio.fanfare, FANFARE_DELAY_MS);
    ui.openStop(stop, { index: stop.i + 1, total: stops.length, next: stops[stop.i + 1], allVisited }, {
      close: closeDialog,
      walkNext: () => walkTo(stops[stop.i + 1], true),
      restart: restartJourney,
      blip: audio.blip
    });
  }

  /** Called by the UI whenever the dialog closes, however it was closed. */
  function closeDialog() {
    clearTimeout(fanfareTimer);
    if (state === 'dialog') state = 'play';
    audio.duck(false);
    audio.close();
  }

  function restartJourney() {
    visited.clear();
    saveVisited();
    refreshProgress();
    player.x = world.spawn.x; player.y = world.spawn.y;
    renderer.followCamera(player.x, player.y, 0, true);
  }

  function petCreature(creature) {
    creature.pet();
    audio.chirp(creature.pitch);
  }

  function interact() {
    if (state !== 'play' || !nearTarget) return;
    if (nearTarget.stop) openStop(nearTarget.stop);
    else petCreature(nearTarget.creature);
  }

  /* ---------- auto-walk ---------- */
  /** Waypoints along the road from the player to the road point nearest `target`. */
  function roadPoints(target) {
    const from = world.nearestRoadIndex(player.x, player.y), to = world.nearestRoadIndex(target.x, target.y);
    const points = [];
    if (dist(player, world.road[from]) > 5) points.push(world.road[from]);
    const dir = to >= from ? 1 : -1;
    for (let i = from; dir > 0 ? i < to : i > to; i += dir * 3) points.push(world.road[i]);
    points.push(world.road[to]);
    return points;
  }

  function startRoute(points, extra) {
    route = Object.assign({ points, index: 0 }, extra);
    stuckTime = 0;
  }

  function walkTo(stop, open) {
    startRoute([...roadPoints(stop.anchor), stop.anchor], { stop, open });
  }

  function arrive(finished) {
    route = null;
    if (finished.open && finished.stop) openStop(finished.stop);
    else if (finished.pet && dist(player, finished.pet) < Town.creatures.PET_RANGE + 12) petCreature(finished.pet);
  }

  /* ---------- input ---------- */
  function inputVector() {
    let x = 0, y = 0;
    held.forEach(code => { const m = MOVE_KEYS[code]; if (m) { x += m[0]; y += m[1]; } });
    if (!x && !y) { x = steer.x; y = steer.y; }
    const len = Math.hypot(x, y);
    return len ? { x: x / len, y: y / len } : null;
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') {
      if (ui.isMapOpen()) ui.closeMap();
      else if (state === 'dialog') ui.closePanel();
      else if (state === 'plain') closePlain();
      return;
    }
    if (state === 'play') {
      const onControl = e.target.tagName === 'BUTTON' || e.target.tagName === 'A';
      const wantsInteract = e.code === 'KeyE' || ((e.key === 'Enter' || e.key === ' ') && !onControl);
      if (wantsInteract) { e.preventDefault(); if (!e.repeat) interact(); return; }
      if (MOVE_KEYS[e.code] && !onControl) e.preventDefault();
    }
    held.add(e.code);
  }

  function creatureAt(p) {
    return creatures.find(c => Math.abs(p.x - c.x) < 8 && Math.abs(p.y - c.bodyY) < 8);
  }

  function onTap(clientX, clientY) {
    if (state !== 'play') return;
    ui.closeMap();
    const p = renderer.toWorld(clientX, clientY);
    const creature = creatureAt(p);
    if (creature) { startRoute([{ x: creature.x, y: creature.y + 10 }], { pet: creature }); return; }
    const stop = world.stopAt(p.x, p.y);
    if (stop) { walkTo(stop, true); return; }
    if (world.blocked(p.x, p.y)) return;
    startRoute(dist(player, p) < DIRECT_WALK_RANGE ? [p] : [...roadPoints(p), p], {});
  }

  /** One finger or mouse: a short press walks there, a drag steers like a floating joystick. */
  function bindPointer(canvas) {
    let active = null;   // { id, ox, oy, dragging }
    canvas.addEventListener('pointerdown', e => {
      if (active || (e.pointerType === 'mouse' && e.button !== 0)) return;
      active = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dragging: false };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!active || e.pointerId !== active.id || state !== 'play') return;
      const dx = e.clientX - active.ox, dy = e.clientY - active.oy, len = Math.hypot(dx, dy);
      if (!active.dragging && len > DRAG_THRESHOLD) { active.dragging = true; route = null; ui.closeMap(); }
      if (!active.dragging) return;
      steer.x = dx / len; steer.y = dy / len;
      if (len > JOYSTICK_RADIUS) {            // drag the anchor along so reversing direction stays quick
        active.ox = e.clientX - steer.x * JOYSTICK_RADIUS;
        active.oy = e.clientY - steer.y * JOYSTICK_RADIUS;
      }
    });
    const release = e => {
      if (!active || e.pointerId !== active.id) return;
      if (!active.dragging && e.type === 'pointerup') onTap(e.clientX, e.clientY);
      active = null; steer.x = 0; steer.y = 0;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  /* ---------- per-frame update ---------- */
  function updatePlayer(dt) {
    let dir = inputVector();
    if (dir) route = null;
    else if (route) {
      const target = route.points[route.index], d = dist(player, target);
      if (d < 2.5) {
        if (++route.index >= route.points.length) arrive(route);
      } else {
        dir = { x: (target.x - player.x) / d, y: (target.y - player.y) / d };
      }
    }
    let moved = 0;
    if (dir) moved = player.move(dir.x, dir.y, dt, world);
    else player.stop();

    if (route) {
      stuckTime = moved < Town.Player.SPEED * dt * 0.2 ? stuckTime + dt : 0;
      if (stuckTime > STUCK_TIMEOUT) route = null;
    }
    stepTimer -= dt;
    if (player.moving && stepTimer <= 0) { stepTimer = STEP_SOUND_INTERVAL; audio.step(); }
  }

  function findNearTarget() {
    const stop = world.stopNear(player);
    if (stop) return { stop };
    const creature = creatures.find(c => c.canBePetBy(player));
    return creature ? { creature } : null;
  }

  function promptText(target) {
    if (!target || route) return null;
    if (target.stop) return `▶ ${target.stop.verb || 'Enter ' + target.stop.sign}  [E]`;
    return `♥ Pet the ${target.creature.name}  [E]`;
  }

  function update(dt, t) {
    if (state === 'play') updatePlayer(dt); else player.stop();
    creatures.forEach(c => c.update(dt, world, player));
    particles.update(dt, t, player);
    nearTarget = state === 'play' ? findNearTarget() : null;
    ui.showPrompt(promptText(nearTarget));
    renderer.followCamera(player.x, player.y, dt, false);
  }

  let lastTime = 0;
  function loop(ms) {
    const t = ms / 1000, dt = Math.min(0.05, t - lastTime || 0);
    lastTime = t;
    update(dt, t);
    if (state !== 'plain') renderer.frame({ t, player, creatures, visited });
    requestAnimationFrame(loop);
  }

  /* ---------- screens ---------- */
  function startGame() {
    started = true;
    audio.start();
    ui.hideTitle();
    state = 'play';
    ui.fadeHint(9000);
  }

  function openPlain() {
    audio.click();
    ui.closeMap();
    if (ui.isPanelOpen()) ui.closePanel();
    ui.hideTitle();
    state = 'plain';
    ui.openPlain(data, closePlain);
  }

  function closePlain() {
    ui.closePlain();
    if (started) state = 'play'; else startGame();
  }

  function toggleSound() {
    audio.start();
    audio.setMuted(!audio.isMuted());
    ui.setSoundLabel(audio.isMuted());
    audio.click();
  }

  /* ---------- boot ---------- */
  async function boot() {
    ui.setIdentity(data);
    ui.setSoundLabel(audio.isMuted());
    ui.init(stops, {
      start: startGame, plain: openPlain, sound: toggleSound, prompt: interact, click: audio.click,
      travel: stop => { if (state === 'play') walkTo(stop, true); }
    });
    ui.focusStart();

    // The building plaques use a pixel font, so wait for it before painting them.
    try { await Promise.race([document.fonts.load('8px "Press Start 2P"'), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* use fallback font */ }
    const canvas = document.getElementById('game');
    renderer = new Town.Renderer(canvas, world, Town.art.renderWorld(world), particles);

    let resizePending = false;
    addEventListener('resize', () => {
      if (resizePending) return;
      resizePending = true;
      requestAnimationFrame(() => { resizePending = false; renderer.resize(); });
    });

    restoreVisited(Town.storage.get('visited', []));
    refreshProgress();
    renderer.followCamera(player.x, player.y, 0, true);

    addEventListener('keydown', onKeyDown);
    addEventListener('keyup', e => held.delete(e.code));
    addEventListener('blur', () => held.clear());
    bindPointer(canvas);

    requestAnimationFrame(loop);
  }

  boot();
})();
