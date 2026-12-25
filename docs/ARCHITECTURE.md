# Architecture

## The main idea

Three things stay separate: **the language models**, **the game rules** and **what you see**. The models and rules run without a screen, so puzzles can be proved solvable by a script, and the NLP code can be read on its own.

```
 mouse, touch, keys
        |
        v
   [ actions ] ---> [ game rules ] ---> [ events ] ---> drawing, sound, page text
                        |    ^
                        v    |
                   [ NLP models ]        slow training runs in a background worker
```

An action is something like "tear `ing`". The rules work out the result and emit events such as "14 pieces swallowed". Drawing and sound only react to events and never decide results.

## Stack

| Part | Choice | Why | Not chosen |
|---|---|---|---|
| Language | TypeScript | Catches mistakes early, standard for the web, readable by recruiters | Plain JavaScript |
| Build | Vite | Fast, simple static output | Next.js: needs no server here |
| Drawing | PixiJS 8 | Fast 2D, handles touch and layers, and lets us run our own engraving effect over the whole scene | **Three.js:** made for 3D, and our world is flat. **Phaser:** brings physics and scenes we would not use. **Godot:** heavier download, and hides the code from web readers |
| Engraving | Our own shader | It is the game's look. The scene is drawn as light and height, then turned into lines | Ready-made filters |
| Text and menus | Normal HTML over the canvas | Sharp text, works with screen readers and keyboards | React: too little interface to justify it |
| NLP, Nights 1 to 4 and 7 | Written by us in TypeScript | Small, and it is the point of the project | TensorFlow.js |
| Transformer, Nights 5 and 6 | Trained in PyTorch on Colab, run with ONNX Runtime Web | Standard route from training to browser. Decided for good after the Release 3 test | Writing our own runtime |
| Sound | Web Audio | Built into browsers | A sound library |
| Tests | Vitest and Playwright | Fast rule tests, plus real play in a real browser | |
| Style checks | Biome | One tool for formatting and linting | ESLint with Prettier |
| Hosting | GitHub Actions to GitHub Pages | Free, and tests run before each release | |

Checked on npm on 2026-12-23: PixiJS 8.24.0, Vite 8.4.5, TypeScript 7.1.2, Vitest 5.1.2, Playwright 1.66.1, Biome 2.6.12, ONNX Runtime Web 1.31.1. All are MIT or Apache 2.0. How well these versions work together is untested, and exact versions get locked at setup.

## Folders

```
src/
  nlp/        word pieces, n-grams, word neighbours, a classifier; later alignment. No game code
  rules/      one file per night: state, actions, win check. Also the customs desk, the old letter and the quirks. No drawing
  scenes/     one file per night, one per place, and one per drawer of the customs desk. scene.ts is what the nights after the first share
  engraving/  the shader and ink colours
  creature/   drawing pad, outline to body, movement, voice
  ui/         HTML: letters, hints, notebook, settings
  audio/      sounds and the growing tune
  app/        start-up, moving between nights, saving
content/      letters, puzzle settings, hints, as data files
public/voice/ the narrator's recordings
tools/voice/  makes those recordings, not part of the game
data/         prepared datasets with their licences, kept apart from the code
training/     Python and Colab notebooks
tests/        rule tests, NLP checks, browser play-throughs
docs/
```

**Rules that keep it clean**
1. `nlp/` imports nothing from the rest of the project.
2. `rules/` may use `nlp/`, but never PixiJS, the page or the clock.
3. Randomness always comes from a seed, so any play session can be replayed.
4. Puzzle text and limits live in `content/`, not in code.
5. A test fails the build if rules 1 or 2 are broken.

## Saving and privacy

Progress and the creature's drawing are stored in the browser with a version number, so later releases can upgrade old saves. Nothing is sent anywhere. There is no tracking.

## Speed targets

| Target | Limit |
|---|---|
| First night playable | under 3 seconds on ordinary broadband, under 2 MB |
| Whole game | under 15 MB, each night loaded when needed |
| Movement | 60 frames a second on an ordinary laptop, at least 30 on a mid-range phone |
| Response to a tear | within one frame |

## Testing

- **NLP:** results compared with hand-worked examples, and with Python libraries where one exists.
- **Puzzles:** a script plays every night with good, obvious and random strategies. Good must pass, and the trap must fail.
- **Real play:** Playwright finishes each night with mouse, touch and keyboard.
- **People:** first-time players, for the thing no script can measure: whether it is fun.

## Riskiest parts, tested first

1. Tearing feels good (Night 1 playable test).
2. The engraving shader is fast enough on phones.
3. The small transformer is worth using (before Release 3).

## Project documents

| File | Holds |
|---|---|
| `README.md` | What it is, a play link, how to run it |
| `docs/SPEC.md` | What we are building |
| `docs/ARCHITECTURE.md` | How it is built, including the stack |
| `docs/DECISIONS.md` | Each important choice, why, and what was rejected |
| `docs/ROADMAP.md` | Releases and what finishes each one |
| `docs/STATE.md` | Working on now, next tasks, known problems. Read first in every session |
| `CREDITS.md` | Datasets, texts, fonts and sounds with their licences |
| `CLAUDE.md` | Short: where these files are, and the five rules above |
