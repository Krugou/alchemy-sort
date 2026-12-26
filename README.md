# Krugou's Alchemy Sort

A cosy potion-sorting puzzle for the browser. Pour the layered liquids until every bottle holds a single colour.

**Play: https://krugou.github.io/alchemy-sort/**

- Tap a bottle to pick it up, then tap another to pour. Liquid only goes into an empty bottle or onto the same colour.
- Tap the level label to switch between eight modes. Each keeps its own progress.
- Classic runs from 3 to 12 colours. Every level in every mode is checked by a solver, so it can always be finished without help.
- While you hold a bottle, a small drop hovers over every bottle it can be poured into.
- Undo is unlimited, and you can add one extra empty bottle per level.
- The mode menu shows how long you have played today and in total. The clock stops when the game is hidden or left alone for two minutes.
- Progress is saved in your browser. Symbols can be shown on the liquids to tell colours apart.
- When only a few obvious pours are left, the game makes them for you. The button with two arrows turns this off.
- Finished bottles can be hidden, which leaves more room for the rest. They return when the level is won.
- Quiet background music with a different tune for each mode, and its own button. The speaker button mutes everything.
- Play statistics go to Google Analytics only if you allow it. The mode menu asks once, and you can change your answer there.
- "Reset all data" at the bottom of the mode menu erases your levels, time played and settings, after asking first.
- In English and Finnish. The game follows your browser's language, and you can switch in the mode menu.
- The shelf has a few inhabitants. Mind how fast you wave the mouse past the candle, let the books rest, don't tease the bottles, and don't keep them waiting.
- Something different happens on every Finnish public holiday. Add `?date=2027-05-01` to the address to see another day.
- [All the gags](docs/gags.md), with pictures. Or [watch them in a row](https://krugou.github.io/alchemy-sort/?showgags=true) in the game, at `?showgags=true`. Both are spoilers.
- Keyboard: Tab and Enter to play, U to undo, Esc to put a bottle down.

## Modes

- **Classic:** sort the liquids until every bottle holds one colour.
- **Transmutation:** ruby, gold and sky fuse into violet, orange and emerald. Make the bottles on the recipe.
- **Mirror shelf:** every pour also happens in the reflection, wherever it can. Sort both sides.
- **Candlelight:** lower layers are dark until uncovered. You can light up two bottles per level.
- **Volatile:** numbered layers change to the colour of their seal after that many pours.
- **Siphon:** bottles with a glass tube pour their bottom layer instead of the top one.
- **Layered elixirs:** build the bottles on the cards, layer by layer. A new colour goes on top only where a card asks for it, and a pour stops at the card's line.
- **Frost:** frozen layers do not pour. Finishing a bottle thaws the ones beside it along the copper pipe.

## Development

```sh
npm install
npm run dev
npm test
npm run build
```

Pushes to `main` deploy to GitHub Pages. [semantic-release](https://semantic-release.gitbook.io/) works out the version from the commit messages and publishes a [GitHub release](https://github.com/Krugou/alchemy-sort/releases); the mode menu shows it at the bottom.
