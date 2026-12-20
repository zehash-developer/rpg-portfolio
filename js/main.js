/* Game orchestration: state machine, input, auto-walk routes, and the main loop.
   Everything else (world, art, creatures, audio, UI) lives in its own module. */
(function () {
  'use strict';
  const { audio, ui } = Town;
  const { dist, mulberry } = Town.gfx;

  const data = Town.data;
  const STEP_SOUND_INTERVAL = 0.3;     // seconds between footstep sounds
  const GATE_INSIDE_PAD = 6;           // a player this close to the gap counts as standing in it, so the gate won't shut on them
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
  const people = Town.people.spawn(world, mulberry(41), data.townsfolk);
  const attractions = Town.props.createAttractions(world.scenery, world.sceneryText, mulberry(61), { farm: () => openFarm() });
  const farmActors = Town.farm.create(world, data.farm, client => openClient(client), mulberry(97));   // the bulls in the barn, the farmer and the ranch gate
  const sage = Town.people.createSage(world, data.sage, () => openSage(), mulberry(83));
  const lakeActors = Town.lake.create(world.lake, data.lake, mulberry(131));                    // the boats and the fisher on the dock
  /** Everything that can be petted, greeted or used (and the boats, drawn in depth order): all share one interface (see core.js). */
  const actors = [...creatures, ...people, ...attractions, sage, ...farmActors, ...lakeActors];
  let character = Town.characters.byId(Town.storage.get('character', Town.characters.DEFAULT_ID));
  player.setCharacter(character);
  const particles = new Town.Particles(world, mulberry(5));
  const visited = new Set();

  /** 'title' -> 'select' -> 'play' <-> 'dialog'; 'plain' is the text-only view. 'select' is the character screen (also reachable from 'play'). */
  let state = 'title';
  let started = false;
  let renderer = null;
  let route = null;            // auto-walk: { points, index, stop?, open?, touch? }
  let stuckTime = 0;
  let stepTimer = 0;
  let fanfareTimer = null;
  let nearTarget = null;       // { stop } or { actor } within reach
  const held = new Set();      // KeyboardEvent.code values currently down
  const steer = { x: 0, y: 0 };

  /* ---------- progress ---------- */
  const saveVisited = () => Town.storage.set('visited', [...visited]);
  const refreshProgress = () => { ui.updateProgress(stops, visited); refreshGate(true); };
  /**
   * The only writer of the ranch gate's state (`open`, `stopsNeeded`): open once enough stops are seen. `announce` says so aloud when it
   * has just opened (not when progress is restored at load). A gate with bad content is left open for good (see farm.js checkRanchGate).
   * It does not shut while the player stands in the gap: restarting the journey moves the player to the spawn first, and the guard covers any other caller.
   */
  function refreshGate(announce) {
    const gate = world.ranchGate;
    if (!gate || gate.disabled) return;
    gate.stopsNeeded = Math.max(0, data.farm.unlockAfter - visited.size);
    const inside = player.x > gate.rect.x0 - GATE_INSIDE_PAD && player.x < gate.rect.x1 + GATE_INSIDE_PAD && player.y > gate.rect.y0 - GATE_INSIDE_PAD && player.y < gate.rect.y1 + GATE_INSIDE_PAD;
    const open = gate.stopsNeeded === 0 || (gate.open && inside);
    if (open && !gate.open && announce) ui.announce(data.farm.gate.opened);
    gate.open = open;
    ui.setDestinationNote('ranch', open ? '' : data.farm.gate.mapNote.replace('{need}', gate.stopsNeeded));
  }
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
    ui.openStop(stop, { index: stop.index + 1, total: stops.length, next: stops[stop.index + 1], allVisited }, {
      close: closeDialog,
      walkNext: () => walkTo(stops[stop.index + 1], true),
      restart: restartJourney,
      blip: audio.blip
    });
  }

  /** Hashim Raza's dialog: he is not a stop (nothing to tick off), just a person with every link. */
  /** What every dialog that isn't a stop does first: stop the game, quieten the music, play the opening sound. */
  function beginDialog() {
    state = 'dialog';
    route = null;
    audio.duck(true);
    audio.open();
  }

  function openSage() {
    if (state !== 'play') return;        // a tap-walk can arrive while something else is open
    beginDialog();
    ui.openStop(Object.assign({ kind: 'sage' }, data.sage), { index: 0, total: 0, next: null, allVisited: false },
      { close: closeDialog, walkNext() {}, restart() {}, blip: audio.blip });
  }

  /** A dialog that isn't a stop (nothing to tick off): the farm's history, or one client's story, told by its bull. */
  function openInfo(spec) {
    if (state !== 'play') return;
    beginDialog();
    ui.openStop(spec, { index: 0, total: 0, next: null, allVisited: false, heading: data.farm.title.toUpperCase() },
      { close: closeDialog, walkNext() {}, restart() {}, blip: audio.blip });
  }
  const openFarm = () => openInfo(Object.assign({ kind: 'farm' }, data.farm, { sign: 'HISTORY' }));
  const openClient = client => openInfo(Object.assign({ kind: 'client' }, client, { sign: client.name }));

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

  function interact() {
    if (state !== 'play' || !nearTarget) return;
    if (nearTarget.stop) openStop(nearTarget.stop);
    else {
      const said = nearTarget.actor.interact(audio, player);
      if (said) ui.announce(said);
    }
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
    else if (finished.touch && dist(player, finished.touch) < Town.INTERACT_RANGE + 12) finished.touch.interact(audio, player);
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
    if (state === 'select') {                 // the roster handles its own keys; here we only catch Escape, wherever focus is
      if (e.code === 'Escape') ui.cancelSelect();
      return;                                 // and keep arrow keys out of `held`, so the player can't drift afterwards
    }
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

  /** The actor under a tap. Small ones are a 8px box round their body; big ones (the cafe, the fountain) declare a bigger hitW/hitH. */
  function actorAt(p) {
    return actors.find(a => Math.abs(p.x - (a.cx === undefined ? a.x : a.cx)) < (a.hitW || 8) && Math.abs(p.y - a.bodyY) < (a.hitH || 8));
  }

  function onTap(clientX, clientY) {
    if (state !== 'play') return;
    ui.closeMap();
    const p = renderer.toWorld(clientX, clientY);
    const actor = actorAt(p);
    if (actor) { startRoute([{ x: actor.x, y: actor.y + 10 }], { touch: actor }); return; }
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
    const actor = actors.filter(a => a.canInteract(player)).sort((a, b) => dist(a, player) - dist(b, player))[0];
    // A villager standing in a doorway must stay greetable, so whichever is closer wins.
    if (stop && actor) return dist(actor, player) < dist(stop.anchor, player) ? { actor } : { stop };
    if (stop) return { stop };
    return actor ? { actor } : null;
  }

  function promptText(target) {
    if (!target || route) return null;
    if (target.stop) return `▶ ${target.stop.verb || 'Enter ' + target.stop.sign}  [E]`;
    return target.actor.prompt;
  }

  function update(dt, t) {
    if (state === 'play') updatePlayer(dt); else player.stop();
    actors.forEach(a => a.update(dt, world, player));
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
    if (state !== 'plain') renderer.frame({ t, player, actors, visited });
    requestAnimationFrame(loop);
  }

  /* ---------- screens ---------- */
  /** Show the roster of travellers. `then` runs once one is chosen; going back returns to where we were. */
  function chooseCharacter(then) {
    const before = state;
    state = 'select';
    route = null;
    held.clear();
    player.stop();
    ui.closeMap();
    ui.openSelect(Town.characters.list, character.id, {
      choose(picked) {
        character = picked;
        player.setCharacter(picked);
        Town.storage.set('character', picked.id);
        ui.closeSelect();
        then();
      },
      cancel() { ui.closeSelect(); state = before; }
    });
  }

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
    /* Places on the fast-travel map that aren't stops. The ranch is reached at its gate, which opens once enough stops are seen. */
    const destinations = world.ranchGate ? [{ id: 'ranch', label: data.farm.title, anchor: world.ranchGate.standAt }] : [];
    ui.setSoundLabel(audio.isMuted());
    ui.init(stops, {
      start: () => chooseCharacter(startGame), plain: openPlain, sound: toggleSound, prompt: interact, click: audio.click,
      character: () => { if (state === 'play') chooseCharacter(() => { state = 'play'; }); },
      travel: stop => { if (state === 'play') walkTo(stop, true); },
      travelTo: place => { if (state === 'play') walkTo({ anchor: place.anchor }, false); }
    }, destinations);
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
    ui.updateProgress(stops, visited);
    refreshGate(false);        // a returning visitor's gate is already open, with no announcement
    renderer.followCamera(player.x, player.y, 0, true);

    addEventListener('keydown', onKeyDown);
    addEventListener('keyup', e => held.delete(e.code));
    addEventListener('blur', () => held.clear());
    bindPointer(canvas);

    requestAnimationFrame(loop);
  }

  boot();
})();
