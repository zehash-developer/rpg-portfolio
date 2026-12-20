/* The shared `Town` namespace, loaded first. Every other file adds one module to it.
   Conventions: pure helpers are plain objects (Town.gfx), stateful subsystems are
   IIFEs exposing a small API (Town.audio, Town.ui), and entities are classes (Town.Player).
   Needs class fields and the `inert` attribute: Chrome 102+, Safari 15.5+, Firefox 112+.

   Actors: creatures (creatures.js), villagers (people.js) and attractions (props.js) share one interface,
   so main.js treats them alike. Each has x, y (also its depth), bodyY, update(dt, world, player),
   draw(c, camX, camY), prompt, canInteract(player) and interact(audio, player), which may return a line
   to announce; an actor may also have drawOverlay(c, camX, camY) for things that must sit above the scene.
   Optional fields main.js reads when a player taps: cx (the middle of what is drawn, if different from x),
   and hitW / hitH (the half-size of the tapped area; the default is 8). Scenery that is an actor only so it
   is drawn in depth order (a boat) returns false from canInteract and sets a tiny hitW so it is never tapped. */
window.Town = window.Town || {};

/** How close (game pixels) the spirit must be to pet a creature or greet a villager. */
Town.INTERACT_RANGE = 18;

/** localStorage that never throws (private mode, blocked storage). */
Town.storage = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem('town-' + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('town-' + key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
  }
};

/** User preferences read once and kept current. */
Town.prefs = (() => {
  const query = matchMedia('(prefers-reduced-motion: reduce)');
  const prefs = { reduceMotion: query.matches };
  query.addEventListener('change', e => { prefs.reduceMotion = e.matches; });
  return prefs;
})();
