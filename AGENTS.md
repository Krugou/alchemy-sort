# Instructions for agents

## Shipping changes

- **Always push all completed changes directly to the `main` branch.** Do not open pull requests or leave finished work on other branches.
- **Every change must build cleanly.** Before pushing, run `npm test` and `npm run build`; both must pass.
- **Every push to `main` deploys to GitHub Pages** through `.github/workflows/deploy.yml`. After pushing, confirm that the deployment succeeded (`gh run watch`). If it failed, fix it and push again; the work is not done until the live site is updated.

## The project

Alchemy Sort is a potion-sorting puzzle in TypeScript, Vite and Canvas 2D, with no runtime framework.

| File | Role |
| --- | --- |
| `src/engine.ts` | Rules, solver and level generator. Pure: no DOM access. |
| `src/glass.ts` | Bottle geometry, liquid levels and tilt angles |
| `src/scene.ts` | Canvas layout, animation and drawing |
| `src/audio.ts` | Synthesised Web Audio sound effects |
| `src/storage.ts` | Loading, validating and saving progress |
| `src/main.ts` | Game state, input and page controls |

## Rules to keep

- `generateLevel` may only return a deal the solver has finished, and must give the same deal for the same level number. Changing it alters levels for existing players; saved runs that no longer match are discarded.
- Keep `base: './'` in `vite.config.ts`, or assets will break under the Pages sub-path.
- No external audio, image or font requests. Sounds are synthesised and fonts are bundled.
- Each bottle on the canvas has a transparent `<button>` over it for touch, keyboard and screen readers. Keep them aligned and labelled.
