# RPG portfolio

A pixel-art RPG portfolio. You play a glowing spirit who walks a small town at dusk. Each building is a chapter of a career or education, creatures wander the streets, chiptune music plays, and the road ends at the Oracle, who holds the contact details.

Plain HTML, CSS and JavaScript. No build step, no dependencies.

## Run it

Serve the folder with any static server and open it in a browser:

```bash
python3 -m http.server 8765      # use `python` on Windows
# then open http://localhost:8765
```

Opening `index.html` straight from disk also works in most browsers, but a server is closer to production.

## Edit the content

Everything visitors read lives in [`js/content.js`](js/content.js). Each entry in `places` becomes one building, in travel order (oldest first, so the road ends at the current role). Add an entry and the town grows; every third entry starts a new row. See the comment at the top of that file for the fields.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk |
| E (or Enter / Space) | Enter a door, pet a creature |
| Tap or click the ground | Walk there; tap a building to walk to its door |
| Drag (touch or mouse) | Steer like a joystick |
| MAP | Fast travel to any stop |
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
| `js/layout.js` | Builds the road, buildings, trees, lights and collision from the content |
| `js/art.js` | Paints the static world once into an offscreen canvas |
| `js/renderer.js`, `js/particles.js` | Per-frame drawing, dusk lighting, effects |
| `js/creatures.js`, `js/player.js` | The actors |
| `js/audio.js` | Synthesised music and sound effects (Web Audio) |
| `js/ui.js` | HUD, dialogs and plain view (HTML only) |
| `js/main.js` | State machine, input, auto-walk, main loop |

See [`AGENTS.md`](AGENTS.md) for architecture notes and conventions.
