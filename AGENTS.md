# Instructions for agents

## Shipping changes

- **Always push all completed changes directly to the `main` branch.** Do not open pull requests or leave finished work on other branches.
- **Every change must build cleanly.** Before pushing, run `npm test` and `npm run build`; both must pass.
- **Write commit messages as [Conventional Commits](https://www.conventionalcommits.org/).** semantic-release reads them to number the release: `fix:` (a patch), `feat:` (a minor version), and `BREAKING CHANGE:` in the body (a major one). Other types, such as `chore:` and `docs:`, deploy without a new version, and so does a message without a type. Never create version tags or edit `version` in `package.json` by hand.
- **Every push to `main` deploys to GitHub Pages** through `.github/workflows/deploy.yml`. After pushing, confirm that the deployment succeeded (`gh run watch`). If it failed, fix it and push again; the work is not done until the live site is updated.

## The project

Krugou's Alchemy Sort is a potion-sorting puzzle in TypeScript, Vite and Canvas 2D, with no runtime framework.

| File | Role |
| --- | --- |
| `src/engine.ts` | Classic rules, solver and level generator. Pure: no DOM access. |
| `src/modes.ts` | Rules, solver and levels for all modes, built on the engine. Pure: no DOM access. |
| `src/run.ts` | One attempt at a level: pours, undo, helpers, and restoring by replay |
| `src/glass.ts` | Bottle geometry, liquid levels and tilt angles |
| `src/scene.ts` | Canvas layout, animation and drawing |
| `src/candle.ts` | The candle on wide screens, and the lamplighter who relights it when a fast mouse blows it out |
| `src/lamplighter.ts` | Draws the lamplighter, dressed for the time of year |
| `src/reflection.ts` | What the mirror shows of the candle and the lamplighter |
| `src/errand.ts` | A cork that gets away, and the run for a new one |
| `src/helper.ts`, `src/genie.ts`, `src/troupe.ts` | Visitors: help when stuck, the genie, and the bow every tenth level |
| `src/bedtime.ts`, `src/inspector.ts`, `src/fumes.ts` | More visitors: the lamplighter after an hour or two of play, the health inspector, and side effects of finished potions |
| `src/mouse.ts`, `src/snails.ts` | The mouse who steals the bookmark, and the race while the player thinks |
| `src/calendar.ts`, `src/festival.ts` | The Finnish public holidays, and what happens on each. Use `today()` for anything seasonal, never `new Date()`, so that `?date=` works |
| `src/moods.ts` | Bottles that get impatient or sulk |
| `src/tumble.ts` | The version number that falls in a heap |
| `src/title.ts` | The menu title that sorts its own letters |
| `src/penguin.ts` | The penguin on the copper pipe in Frost |
| `src/books.ts` | The books on wide screens, and the bookworm who lives behind them |
| `src/cat.ts` | The cat that comes to sleep on the shelf when the player is away |
| `src/showcase.ts`, `src/gag-texts.ts` | The tour of every gag at `?showgags=true`, and its text. Loaded only then; it sets up the scene's private state by hand and saves nothing |
| `docs/gags.md`, `docs/gags/` | The guide to the gags, with a short animated WebP of each |
| `src/i18n.ts` | All text of the game itself, in English and Finnish |
| `src/audio.ts` | Synthesised Web Audio sound effects |
| `src/music.ts` | The background music: a written score for each mode and its synthesised instruments |
| `src/playtime.ts` | Counting the time played, today and in total. Pure: no DOM access. |
| `src/storage.ts` | Loading, validating and saving progress |
| `src/analytics.ts` | Google Analytics, loaded only after the player allows it. The ID is in `.env.production`; without one, as in development, all of it is off |
| `src/main.ts` | Game state, input and page controls |

## Rules to keep

- `generateLevel` and `makeLevel` may only return a deal the solver has finished, and must give the same deal for the same mode and level number. Changing it alters levels for existing players; saved runs that can no longer be replayed are discarded.
- Every mode goes through `step` in `src/modes.ts`, for both the player and the solver. Never add a rule to only one of them.
- Add new modes at the end of `MODES`: the position seeds the levels.
- In Frost, neighbours are bottles next to each other in the list. The scene lays the shelves out as a winding line so that they also stand side by side; keep it that way.
- Visitors only appear where they fit: `findRoom` and its neighbours in `src/scene.ts` decide, and on phones they stay away rather than cover the bottles. There is only one lamplighter, so check `occupied` before sending them anywhere.
- A new gag also goes into `GAGS` in `src/gag-texts.ts`, the tour in `src/showcase.ts`, and `docs/gags.md` with a picture. `test/gags.test.ts` checks the text and pictures.
- Keep `base: './'` in `vite.config.ts`, or assets will break under the Pages sub-path.
- All text the player sees or a screen reader speaks lives in `src/i18n.ts` (for the gag tour, `src/gag-texts.ts`), in every language. Never hard-code it elsewhere; fixed text in `index.html` uses `data-text`, `data-label` and `data-title`.
- No external audio, image or font requests. Google Analytics is the only outside service, and nothing may reach it before the player has said yes. Sounds and music are synthesised and fonts are bundled.
- Each bottle on the canvas has a transparent `<button>` over it for touch, keyboard and screen readers. Keep them aligned and labelled.
