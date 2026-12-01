# AGENTS.md

Vanilla HTML5 Canvas Asteroids clone. No dependencies, no build step, no tests.

## Running and verifying

- No `package.json`, no npm scripts, no linter, no test suite. Do not guess toolchain commands — there are none.
- Verify changes manually: open `index.html` directly in a browser (works via `file://`), or run `npx serve .` and open http://localhost:3000.
- A meaningful check means playing briefly: shoot, split asteroids, die, clear a level.

## Architecture and constraints

- All logic is in `game.js`, a single classic (non-module) script; `index.html` only hosts the canvas and inline styles.
- Do not add `import`/`export` to `game.js` or split it into files without updating the `<script>` tag in `index.html` — there is no `type="module"` and no bundler.
- **Canvas size is duplicated**: `width="800" height="600"` in `index.html` and `const W = 800; const H = 600;` in `game.js`. Change both together; wrapping, spawning, and the HUD all depend on `W`/`H`.
- Power-ups: destroyed asteroids roll a 12% drop chance (`DROP_CHANCE`, max 1 on screen, despawns after 10 s); the type is drawn 1/3 each. Types: "velocidad" — doubles ship thrust for 5 s via `Ship.speedTimer` (cyan ship + HUD countdown); "triple" — 3 bullets in a straight line for 5 s via `Ship.tripleTimer` (`TRIPLE_TIME`, magenta ship + HUD countdown); "escudo" — green bubble around the ship for 6 s via `Ship.shieldTimer` (`SHIELD_TIME`, `SHIELD_RADIUS`); asteroids/fugaces touching it explode without splitting or scoring. All effects are lost on death and preserved across level change. New types extend `PowerUp` via its `type` field.
- Skins: `SKINS` array (name, color, polygon silhouette) cycled with the `S` key (`cycleSkin`, allowed in any state) and persisted in localStorage under `asteroids-skin` (`SKIN_KEY`, `cargarSkin`). The ship's stroke color falls back to the active skin's color when no power-up is active; life icons (`drawLifeIcon`) reuse the same skin. New skins are appended to `SKINS` — keep their silhouettes in the classic size range so the collision radius stays coherent.

## Code conventions

- Comments and user-facing strings (HUD, overlays) are in **Spanish**. Keep new ones in Spanish.
- Entities set `.dead = true`; the update loop re-filters arrays every frame (`.filter(x => !x.dead)`). Follow this pattern for new entity types.
- `explode(x, y, count, color)` — particle bursts accept an optional `'r,g,b'` color string (white by default, cyan for power-up pickups).
- Space is toroidal: positions are updated through `wrap(value, W/H)` — any new moving entity must wrap too, or it will fly off-screen.
- `pressed(code)` consumes a one-shot flag: returns true only on the first call in a frame. Wire new keys through the existing keydown listener (Space/Arrows are already `preventDefault()`ed).
- Per-size asteroid constants live in the parallel arrays `RADII` / `SPEEDS` / `POINTS`, indexed by size 1–3.
