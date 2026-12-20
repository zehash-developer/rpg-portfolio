# Agent guide

Static pixel-art portfolio game. Vanilla JS, no build step, no dependencies. Read `README.md` first for the overview.

## Run and check

- Serve: `python3 -m http.server 8765` (or `python` on Windows), open http://localhost:8765. There is no test suite or linter.
- Syntax check every file: `for f in js/*.js; do node --check "$f"; done`.
- Browser check: open the page, press BEGIN THE JOURNEY, then use MAP to travel to a stop and confirm the dialog opens. The browser console must stay clean.
- Layout stress test (run in the browser console after load). It should print sensible sizes and never throw:
  ```js
  const kinds = ['education', 'work', 'project'];   // a store needs `scrolls`, so copy the real one separately if you want it
  for (const n of [0, 1, 3, 4, 7, 10, 17, 24]) {
    const d = { ...Town.data, places: Array.from({ length: n }, (_, i) => ({ ...Town.data.places[2 + (i % 14)], kind: kinds[i % 3], sign: 'P' + i })) };
    const w = Town.buildWorld(d); Town.art.renderWorld(w);
    console.log(n, w.W + 'x' + w.H, w.stops.length, Town.creatures.spawn(w, Town.gfx.mulberry(1)).length,
      Town.people.spawn(w, Town.gfx.mulberry(1), d.townsfolk).length, Town.props.createAttractions(w.scenery, d.scenery, Town.gfx.mulberry(1)).length);
  }
  ```
- Check responsive behaviour at roughly 360x740 (phone portrait), 740x360 (landscape), 768x1024 (tablet) and 1920x1080.

## Architecture

- Classic `<script>` tags in dependency order (see the bottom of `index.html`), sharing one `Town` global. No ES modules, so the site also works from `file://`.
- Module shapes: pure helpers are plain objects (`Town.gfx`), stateful subsystems are IIFEs with a small API (`Town.audio`, `Town.ui`), entities are classes (`Town.Player`, `Town.Renderer`, `Town.Particles`).
- Data flow: `content.js` -> `layout.js` (`Town.buildWorld(data)` returns the world: road, stops, trees, lamps, lights, collision) with `design.js` (how each building looks) and `scenery.js` (where the cafe, fountain, fields and so on go) -> `art.js` paints the ground, then `buildings.js` and `props.js` paint the rest, once -> `renderer.js` draws actors, particles and lighting each frame. `main.js` owns state and input; `ui.js` only touches the DOM and reports clicks through callbacks.
- A **stop** (a building, the gate, the oracle) is a merge of three owners' fields, listed in the comment above the stops in `layout.js`: content (`kind`, `sign`, `title`...), design (`w`, `storeys`, `style`, `wall`, `roof`, `texture`, trim) and layout (`x`, `b`, `windows`, `chimney`, `rect`, `anchor`). Add a field in whichever of those three owns it.
- **The player** is whichever traveller was chosen (`characters.js`); `Player` only moves, and the character draws itself. State in `main.js` is `title -> select -> play`, and `select` can also be entered from `play` (the CHARACTER button).
- **Actors** are everything you can interact with: creatures (`creatures.js`), villagers and the sage (`people.js`) and attractions (`props.js`). They share one interface, documented in `core.js`, so `main.js` and `renderer.js` treat them alike.
- Geometry that two files must agree on lives in one place: `roofs.js` (roof rows), `design.js` (floor heights, window rise, tallest building, which `layout.js` uses for row spacing). Don't copy such a number into a second file.
- `art.js` is read-only with respect to the world. Anything the renderer needs (lights, chimneys, the oracle's orb and braziers, the campfire's light and spark spot) is computed in `layout.js` or `scenery.js`.
- Script order matters for files that read each other at load time: `gfx.js` before `roofs`, `design`, `buildings` and `props`; `people.js` and `creatures.js` before `characters.js` (which builds sprites as it loads); `content.js` before `main.js`. `layout`, `art`, `scenery` and `props` only call each other at run time.

## How to add things

- **A place**: one entry in `places` in `content.js`. Keep `sign` to 9 characters and any `wall`/`roof` override to `#rrggbb`.
- **A kind of building**: add it to `KNOWN_KINDS` and the look rules in `design.js`; `buildings.js` paints it, and `ui.js` shows its dialog (see how `store` does it). An unknown kind is warned about and drawn as `work`.
- **A roof style**: one case in `Town.roofs.halfWidth`, plus its height in `design.js`'s `ROOF_HEIGHT`.
- **A creature species**: one row in `SPECIES` in `creatures.js`. A flying one needs an `L` colour for its wings.
- **A playable character**: one row in `list` in `characters.js`, drawn by one of its four renderers (a person from an outfit, a creature species, a spirit palette, or a single sprite). The select screen lays out any number of cards; keep names short and the tagline under about 50 characters. A new person look needs a head (and maybe a body) in `people.js`, named by the outfit's `head`.
- **The sage** (Hashim Raza by the Oracle): his words and links are `data.sage` in `content.js`; his look is `SAGE_OUTFIT` in `people.js`. Contact links are defined once (`CONTACT_LINKS`) and shared with the Oracle.
- **A yard or meadow feature** (something like the cafe or the campfire): list it in `scenery.js`, give it a builder there, paint it in `props.js`, and put what it says in `data.scenery`. If you can use it, make it an attraction in `props.js`.
- State machine in `main.js`: `title -> select -> play <-> dialog`, plus `plain` for the text view. `select` (the character screen) can also be entered from `play`.

## Conventions

- Keep modules small and single-purpose; give magic numbers names; comment why, not what.
- All visitor-facing text belongs in `js/content.js`. Do not hard-code names or copy in HTML or other JS.
- Pixel art is drawn with `Town.gfx` helpers (`px`, `disc`, `ell`, `spriteFrom`). Keep it crisp: no anti-aliased shapes, no fractional coordinates. The renderer picks a whole number of device pixels per game pixel.
- Escape any text put into `innerHTML` (`escapeHtml` in `ui.js`) and validate link targets (`safeHref`).
- Respect `Town.prefs.reduceMotion`, for actors, lights and particles as well as the HUD. Storage goes through `Town.storage` (never raw `localStorage`).
- Dialogs and the plain view make the background `inert` and restore focus on close. Keep that when changing `ui.js`.

## Gotchas

- Audio only starts from a user gesture (`Town.audio.start()` is called from the start button). Effects are no-ops until then.
- Building plaques use the Press Start 2P font on the canvas, so `main.js` waits for the font before calling `Town.art.renderWorld`. Changing plaque text after that needs a re-render.
- A sign longer than 9 characters is cut off and logged as a warning. (The gate's sign is cut at 5 characters, with no warning.)
- An unknown `kind`, a `store` with no `scrolls`, or a `wall`/`roof` that isn't `#rrggbb` is warned about in the console when the town builds. A scenery feature with no room is warned about too and left out.
- Saved progress is keyed by stop id (derived from the sign) and filtered against current stops on load, so editing content never corrupts the counter.
- The key `town-*` entries in localStorage hold progress and the mute choice.
- On Windows, `git push` over HTTPS can fail with an OpenSSL certificate error. `git -c http.sslBackend=schannel push` fixes it without turning verification off.

## Privacy

This site is public once deployed. Do not put phone numbers, home addresses or anything private in `content.js`; the Oracle should list only contacts the owner wants public.

## Deploy

GitHub Pages from the `main` branch root (`.nojekyll` is present). Custom domain: add a `CNAME` file, create DNS records, enable HTTPS. Details are in `README.md`.
