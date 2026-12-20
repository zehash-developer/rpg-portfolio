# RPG portfolio

A pixel-art RPG portfolio. You choose one of fifteen travellers (people, creatures, spirits, a muppet, a robot) and walk a small town at dusk. Hashim Raza himself, a sage in a pointed hat, waits by the Oracle with every link. Each building is a chapter of a career or education, villagers and creatures wander the streets, there is a cafe, a flea market round a bonfire, a fountain, a playground, a campfire and farm fields to find, chiptune music plays, and the road ends at the Oracle, who holds the contact details.

Plain HTML, CSS and JavaScript. No build step, no dependencies.

**New here?** The code is small plain JavaScript, split into modules by job (layout, scenery, painters, actors, UI). [`AGENTS.md`](AGENTS.md) explains how it fits together, the order scripts load in, and has a recipe for each common change: adding a building, a creature, a character, a scenery feature or a farm client. The world is built from `js/content.js` by `Town.buildWorld`, painted once into an offscreen canvas, and drawn each frame with the actors on top.

## Run it

Serve the folder with any static server and open it in a browser:

```bash
python3 -m http.server 8765      # use `python` on Windows
# then open http://localhost:8765
```

Opening `index.html` straight from disk also works in most browsers, but a server is closer to production.

## Edit the content

Everything visitors read lives in [`js/content.js`](js/content.js). Each entry in `places` becomes one building, in travel order (oldest first, so the road ends at the current role). Add an entry and the town grows; up to four buildings stand in each row, spread evenly. Entries can be `work`, `education`, `project` or `store` (the scroll shop, which shows its `scrolls` as old scrolls you unroll). The same file holds the villagers' trades and lines (`townsfolk`), what the cafe, fountain, campfire and other attractions say (`scenery`), and the cattle farm (`farm`): Bodacious Bulls, est. 2018, a barn you can walk into with one bull per contract client (`farm.clients`, which carry no dates) and a farmer with a pitchfork. See the comment at the top of that file for the fields.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk |
| E (or Enter / Space) | Enter a door, pet a creature, greet a villager, use an attraction (toss a coin, warm your hands, push the swing) |
| Tap or click the ground | Walk there; tap a building to walk to its door |
| Drag (touch or mouse) | Steer like a joystick |
| MAP | Fast travel to any stop |
| CHARACTER | Choose a different traveller (your choice is remembered) |
| PLAIN VIEW | Text-only version of the content |
| SOUND | Mute or unmute music and effects |

## Deploy

GitHub Pages, from the `main` branch, root folder. `.nojekyll` is included. For a custom domain add a `CNAME` file with the domain, then create the DNS records GitHub documents (four `A` records for an apex domain, or one `CNAME` for a subdomain) and enable HTTPS in the repository's Pages settings. Free Pages requires a public repository.

## Layout

| File | Job |
| --- | --- |
| `index.html`, `css/game.css` | Markup and responsive styles |
| `js/core.js` | `Town` namespace, safe storage, user preferences |
| `js/content.js` | All text and contact details |
| `js/gfx.js` | Pixel drawing and math helpers |
| `js/roofs.js` | Roof shapes, shared by the layout (chimneys) and the painter |
| `js/design.js` | What each building looks like: size, floors, roof, colours, trim |
| `js/scenery.js` | Where the cafe, market, fountain, playground, campfire, fields, benches and gap props go |
| `js/layout.js` | Where things go: rows, road, windows, chimneys, lamps, trees and collision |
| `js/buildings.js` | Paints the houses, shops, gate and Oracle |
| `js/props.js` | Paints the scenery, and runs the attractions you can use |
| `js/people.js` | The villagers, the figure sprite builder, and Hashim the sage |
| `js/characters.js` | The fifteen playable travellers and how each is drawn |
| `js/farm.js` | Bodacious Bulls: the bulls in the barn (one per client), the farmer and the ranch gate that opens after 6 stops |
| `js/lake.js` | The lake in the south-east corner: stepped shore, dock, boats, shimmer and the fisher's spot |
| `js/cliffs.js` | The mountains along the north edge: peaks, rock face, boulders and a cave |
| `js/art.js` | Paints the ground, road and pond, then calls the painters above, once, into an offscreen canvas |
| `js/renderer.js`, `js/particles.js` | Per-frame drawing, dusk lighting, effects |
| `js/creatures.js`, `js/player.js` | The actors |
| `js/audio.js` | Synthesised music and sound effects (Web Audio) |
| `js/ui.js` | HUD, dialogs and plain view (HTML only) |
| `js/main.js` | State machine, input, auto-walk, main loop |

See [`AGENTS.md`](AGENTS.md) for architecture notes and conventions.
