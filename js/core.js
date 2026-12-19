/* The shared `Town` namespace, loaded first. Every other file adds one module to it.
   Conventions: pure helpers are plain objects (Town.gfx), stateful subsystems are
   IIFEs exposing a small API (Town.audio, Town.ui), and entities are classes (Town.Player).
   Needs a browser with class fields (Chrome 72+, Safari 14.1+, Firefox 69+). */
window.Town = window.Town || {};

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
