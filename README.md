# Day 3 · Snow globe

A cartoon snow globe of the Bielsko-Biała region, for [Advent of AI Slop](https://advent-of-slop.quesma.com).

**Live: https://p.migdal.pl/advent-of-slop-03-snow-globe/** — drag to rotate, shake to snow.

A three.js diorama: a map disc carved from real height data with contour lines and hypsometric colours,
Lake Żywiec, crossed-X paper cutouts of the town hall, Bielsko castle, the Szyndzielnia cable car, a Szczyrk
chairlift, the Skrzyczne hut and an Omega sailboat, on a wooden lathe-turned base with a brass plate.

## Sources

- **Terrain**: [Mapzen/Nextzen Global Terrain](https://github.com/tilezen/global-terrain-tiles) terrarium-encoded
  tiles from AWS S3 (`elevation-tiles-prod`, zoom 12), stitched into `public/heightmap.png` by
  [`scripts/bake.py`](scripts/bake.py). Public domain.
- **Lake outline**: the `Jezioro Żywieckie` way from [OpenStreetMap](https://www.openstreetmap.org) via the
  [Overpass API](https://overpass-api.de), baked into `src/data/lake-zywiec.json`. © OpenStreetMap contributors (ODbL).
- **Landmark coordinates** (town hall, castle, peaks, hut, marina): hand-picked from OpenStreetMap.
- **Libraries**: [three.js](https://threejs.org), [Vite](https://vite.dev), TypeScript.

## Built with

Made by a coding agent, not by hand:

- **Model**: Qwen3.8-Flash-Next IQ3_S, served through **Strata**.
- **Harness**: OpenCode — file edits, shell, and headless Chromium (Playwright) screenshots of the running page,
  which is how the scene was iterated: screenshot, spot the broken normals or washed-out colours, fix, repeat.
- **Tokens** (this session): ~116k input, ~51k output, ~85k reasoning, plus ~7.5M cache reads, over 144 turns.

## Development

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck + build to dist/
uv run --with pillow scripts/bake.py   # re-bake the terrain and lake data
```

Every push to `main` publishes via GitHub Actions (Settings > Pages > Source: GitHub Actions).
Details for agents: [AGENTS.md](AGENTS.md).
