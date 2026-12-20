# Agent guide

Static pixel-art portfolio game. Vanilla JS, no build step, no dependencies. Read `README.md` first for the overview.

## Run and check

- Serve: `python3 -m http.server 8765` (or `python` on Windows), open http://localhost:8765. There is no test suite or linter.
- Safety net for refactors: `node tools/fingerprint.js > before.json`, change code, then `node tools/fingerprint.js | diff before.json -`.
- Syntax check every file: `for f in js/*.js; do node --check "$f"; done`.
- Browser check: open the page, press BEGIN THE JOURNEY, then use MAP to travel to a stop and confirm the dialog opens. The browser console must stay clean.
- Layout stress test (run in the browser console after load). It should print sensible sizes and never throw:
  ```js
  const kinds = ['education', 'work', 'project'];   // a store needs `scrolls`, so copy the real one separately if you want it
  for (const n of [0, 1, 3, 4, 7, 10, 17, 24]) {
    const d = { ...Town.data, places: Array.from({ length: n }, (_, i) => ({ ...Town.data.places[2 + (i % (Town.data.places.length - 2))], kind: kinds[i % 3], sign: 'P' + i })) };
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
- Script order matters for files that read each other at load time: `gfx.js` before `roofs`, `design`, `buildings` and `props`; `people.js` and `creatures.js` before `characters.js` (which builds sprites as it loads); `scenery.js` before `props.js` runs (the barn painter reads its `FARM` sizes); `content.js` before `main.js`. `layout.js` and `scenery.js` read `Town.gfx` (and `layout.js` reads `Town.design`) as they load, so they come after `gfx.js` and `design.js`. Beyond that, `layout`, `art`, `scenery`, `props`, `lake` and `cliffs` only call each other at run time (when `buildWorld` runs from `main.js`), so their order does not matter.
- The lake, the farm and the mountains are built by name: `layout.js` calls `Town.lake.plan` and `Town.cliffs.plan`, and `main.js` assembles the actor list from `creatures`, `people`, `attractions`, `sage`, `farm` and `lake`. A new world feature of that kind is a small edit in both files today.

## How to add things

- **A place**: one entry in `places` in `content.js`. Keep `sign` to 9 characters and any `wall`/`roof` override to `#rrggbb`.
- **A kind of building**: four files today. `design.js` (add it to `KNOWN_KINDS` and the look rules), `layout.js` (`shapeStops`, where the chimney rule special-cases `store`), `buildings.js` (any trim, see `drawHouse`) and `ui.js` (its dialog class and body, see how `store` does it). An unknown kind is warned about and drawn as `work`. (A single `kinds` record per kind would make this one file; see the structural review notes below.)
- **A roof style**: one case in `Town.roofs.halfWidth`, plus its height in `design.js`'s `ROOF_HEIGHT`.
- **A creature species**: one row in `SPECIES` in `creatures.js`. A flying one needs an `L` colour for its wings.
- **A playable character**: one row in `list` in `characters.js`, drawn by one of its four renderers (a person from an outfit, a creature species, a spirit palette, or a single sprite). The select screen lays out any number of cards; keep names short and the tagline under about 50 characters. A new person look needs a head (and maybe a body) in `people.js`, named by the outfit's `head`.
- **A farm client** (a bull in the barn): one entry in `data.farm.clients` in `content.js` (`sign` is the 5-character plate over its stall, no dates). The barn grows by one stall per client. Bulls are made by `farm.js` from `world.scenery.farm.bulls`; the farm's own wording (barn plaque, yard signboard of two short lines) is `data.scenery.farm`. About ten clients is the most the barn can hold before it is wider than the world; the console says so if the farm can't be placed.
- **The ranch gate** (not the town-gate stop): the ranch is fenced (`fenceRanch` in `scenery.js`) with one gap, closed by a gate that opens once `data.farm.unlockAfter` stops are visited. The gate's words are `data.farm.gate` (`locked` and `mapNote` may use `{need}`, the stops still to visit; `farm.js` `checkRanchGate` warns and leaves the gate open for good if any text or the count is missing). State is `world.ranchGate` (`open`, `stopsNeeded`): created in `layout.js` because collision needs it, written **only** by `refreshGate` in `main.js`, read by collision and drawn by `RanchGate` in `farm.js`. The signboard stands outside the fence (`FARM.signRoom`) so it can be read while the gate is shut.
- **Map destinations that aren't stops**: pass `{ id, label, anchor }` entries as the third argument of `ui.init` (and handle them in `handlers.travelTo`); their buttons are `map-place-<id>`. Show why one is out of reach with `ui.setDestinationNote`. The ranch is one; the anchor is the gate's `standAt`.
- **The signpost near the start** (`placeWaypost` in `scenery.js`): arms are `WAYPOST_TARGETS`, labels `data.scenery.waypost.labels` (six letters at most). It takes the first clear spot beside the road, after the farm is placed (it points at the ranch gate), and warns if there is none. It is painted only; the map is the screen-reader equivalent.
- **The lake** (`lake.js`): its shape is a union of rectangles (`SHAPE`) measured from the world's south-east corner, so it follows the world's size and has straight shores with square corners. Everything that must stay off the water asks `lake.contains(x, y, pad)` or `lake.hitsRect(rect, pad)`, using the named distances in `Town.lake.PAD` (tree, lamp, walk, feature); the dock is the only walkable water (`lake.onDock`). The world's `lake` provides `rects, bounds, contains, hitsRect, depthAt, dock, onDock, boats, fisher, bobber` to layout, scenery, art and the renderer. The fisher's lines are `data.lake.fisher`. `lake.js` warns if the dock never meets the water or a boat isn't in open water.
- **The mountains** (`cliffs.js`): a strip along the top of the world (`CLIFF_BAND` in `layout.js`, which also shifts the whole town down by that much). `cliffs.plan(W, band)` gives `contains(x, y, pad)` for collision (the mountains are a wall) and `paint` draws it from small functions: sky, two ranges, the rock face, boulders and a cave mouth. Scenery stays below `topLimit`; trees stay below the cliff's foot.
- **The sage** (Hashim Raza by the Oracle): his words and links are `data.sage` in `content.js`; his look is `SAGE_OUTFIT` in `people.js`. Contact links are defined once (`CONTACT_LINKS`) and shared with the Oracle.
- **A yard or meadow feature** (something like the cafe or the campfire), three files and several parallel tables:
  - `scenery.js`: list it in `YARD_FEATURES` or `MEADOW_FEATURES`, give it a builder in `YARD_BUILDERS` or `MEADOW_BUILDERS`, and add any new item `type` and its extra fields to the item comment at the top.
  - `props.js`: paint each item type in `ITEMS` (and `PAVING` if it lays ground cover). If you can use it, make it an attraction: `DRAWERS` (how it draws itself), `TAP_AREA` and `BUBBLE_HEIGHT`. A missing entry in those tables does not fail: it silently uses a default size or bubble height, so check the feature looks right.
  - `content.js`: what it says goes in `data.scenery`.
- State machine in `main.js`: `title -> select -> play <-> dialog`, plus `plain` for the text view. `select` (the character screen) can also be entered from `play`.

## What is and isn't checked

`node --check` on every file, the layout stress test above, and `node tools/fingerprint.js` are run by hand; all are cheap, so run them before every commit. The fingerprint prints a hash of the whole built world (geometry, collision, lights, trees, scenery) for the real town and several sizes: save its output before a refactor of `layout`, `scenery`, `design`, `lake` or `cliffs` and diff afterwards. Identical means no behaviour change. There are no unit tests yet. `Town.buildWorld` and `scenery.plan` are now pipelines of small functions; the `ITEMS` table in `props.js` is the biggest piece still to split.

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
