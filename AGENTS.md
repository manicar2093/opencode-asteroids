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
- The README mentions power-ups and an "estrella fugaz" asteroid type; **neither is implemented**. The code only has ship, bullets, asteroids (sizes 3→1), and explosion particles.

## Code conventions

- Comments and user-facing strings (HUD, overlays) are in **Spanish**. Keep new ones in Spanish.
- Entities set `.dead = true`; the update loop re-filters arrays every frame (`.filter(x => !x.dead)`). Follow this pattern for new entity types.
- Space is toroidal: positions are updated through `wrap(value, W/H)` — any new moving entity must wrap too, or it will fly off-screen.
- `pressed(code)` consumes a one-shot flag: returns true only on the first call in a frame. Wire new keys through the existing keydown listener (Space/Arrows are already `preventDefault()`ed).
- Per-size asteroid constants live in the parallel arrays `RADII` / `SPEEDS` / `POINTS`, indexed by size 1–3.
