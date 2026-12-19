# Agent guide

Static pixel-art portfolio game. Vanilla JS, no build step, no dependencies. Read `README.md` first for the overview.

## Run and check

- Serve: `python3 -m http.server 8765` (or `python` on Windows), open http://localhost:8765. There is no test suite or linter.
- Syntax check every file: `for f in js/*.js; do node --check "$f"; done`.
- Browser check: open the page, press BEGIN THE JOURNEY, then use MAP to travel to a stop and confirm the dialog opens. The browser console must stay clean.
- Layout stress test (run in the browser console after load). It should print sensible sizes and never throw:
  ```js
  for (const n of [0, 1, 3, 4, 7, 10]) {
    const d = { ...Town.data, places: Array.from({ length: n }, (_, i) => ({ ...Town.data.places[0], sign: 'P' + i })) };
    const w = Town.buildWorld(d); Town.art.renderWorld(w);
    console.log(n, w.W + 'x' + w.H, w.stops.length, Town.creatures.spawn(w, Town.gfx.mulberry(1)).length);
  }
  ```
- Check responsive behaviour at roughly 360x740 (phone portrait), 740x360 (landscape), 768x1024 (tablet) and 1920x1080.

## Architecture

- Classic `<script>` tags in dependency order (see the bottom of `index.html`), sharing one `Town` global. No ES modules, so the site also works from `file://`.
- Module shapes: pure helpers are plain objects (`Town.gfx`), stateful subsystems are IIFEs with a small API (`Town.audio`, `Town.ui`), entities are classes (`Town.Player`, `Town.Renderer`, `Town.Particles`).
- Data flow: `content.js` -> `layout.js` (`Town.buildWorld(data)` returns the world: road, stops, trees, lamps, lights, collision) -> `art.js` paints the static world once -> `renderer.js` draws actors, particles and lighting each frame. `main.js` owns state and input; `ui.js` only touches the DOM and reports clicks through callbacks.
- `art.js` is read-only with respect to the world. Anything the renderer needs (lights, chimneys, the oracle's orb and braziers) is computed in `layout.js`.
- State machine in `main.js`: `title -> play <-> dialog`, plus `plain` for the text view.

## Conventions

- Keep modules small and single-purpose; give magic numbers names; comment why, not what.
- All visitor-facing text belongs in `js/content.js`. Do not hard-code names or copy in HTML or other JS.
- Pixel art is drawn with `Town.gfx` helpers (`px`, `disc`, `ell`, `spriteFrom`). Keep it crisp: no anti-aliased shapes, no fractional coordinates. The renderer picks a whole number of device pixels per game pixel.
- Escape any text put into `innerHTML` (`escapeHtml` in `ui.js`) and validate link targets (`safeHref`).
- Respect `Town.prefs.reduceMotion`. Storage goes through `Town.storage` (never raw `localStorage`).
- Dialogs and the plain view make the background `inert` and restore focus on close. Keep that when changing `ui.js`.

## Gotchas

- Audio only starts from a user gesture (`Town.audio.start()` is called from the start button). Effects are no-ops until then.
- Building plaques use the Press Start 2P font on the canvas, so `main.js` waits for the font before calling `Town.art.renderWorld`. Changing plaque text after that needs a re-render.
- A sign longer than 9 characters (5 for the gate) is cut off and logged as a warning.
- Saved progress is keyed by stop id (derived from the sign) and filtered against current stops on load, so editing content never corrupts the counter.
- The key `town-*` entries in localStorage hold progress and the mute choice.
- On Windows, `git push` over HTTPS can fail with an OpenSSL certificate error. `git -c http.sslBackend=schannel push` fixes it without turning verification off.

## Privacy

This site is public once deployed. Do not put phone numbers, home addresses or anything private in `content.js`; the Oracle should list only contacts the owner wants public.

## Deploy

GitHub Pages from the `main` branch root (`.nojekyll` is present). Custom domain: add a `CNAME` file, create DNS records, enable HTTPS. Details are in `README.md`.
