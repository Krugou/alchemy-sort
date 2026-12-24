# Alchemy Sort

A cosy potion-sorting puzzle for the browser. Pour the layered liquids until every bottle holds a single colour.

**Play: https://krugou.github.io/alchemy-sort/**

- Tap a bottle to pick it up, then tap another to pour. Liquid only goes into an empty bottle or onto the same colour.
- Levels run from 3 to 12 colours. Each one is checked by a solver, so it can always be finished without help.
- Undo is unlimited, and you can add one extra empty bottle per level.
- Progress is saved in your browser. Symbols can be shown on the liquids to tell colours apart.
- Keyboard: Tab and Enter to play, U to undo, Esc to put a bottle down.

## Development

```sh
npm install
npm run dev
npm test
npm run build
```

Pushes to `main` deploy to GitHub Pages.
