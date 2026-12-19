# Hashim Raza's town

A pixel-art RPG portfolio. You are a spirit walking a small town: each building is a chapter of a career, and the road ends at the Oracle, who holds the contact details.

- Edit `js/content.js` to change everything shown on the site. Each entry in `places` becomes a building and the town grows to fit.
- No build step. Serve the folder with any static server, for example `python3 -m http.server 8765`, and open http://localhost:8765.
- Deploy: GitHub Pages from the `main` branch root. A `.nojekyll` file is included. For a custom domain add a `CNAME` file and the DNS records GitHub documents.

## Layout

| File | Job |
| --- | --- |
| `js/core.js` | `Town` namespace, safe storage, user preferences |
| `js/content.js` | All text and contact details |
| `js/layout.js` | Builds the road, buildings, trees and collision from the content |
| `js/art.js` | Paints the static world once |
| `js/renderer.js`, `js/particles.js` | Per-frame drawing, lighting, effects |
| `js/creatures.js`, `js/player.js` | The actors |
| `js/audio.js` | Synthesised music and sound effects |
| `js/ui.js` | HUD, dialogs, plain view (HTML only) |
| `js/main.js` | State machine, input, main loop |
