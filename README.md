# Raised on Letters

A free browser game about how language models work. You raise a creature that learns to read by eating lost mail.

**[Play it in your browser](https://emre6001.github.io/raised-on-letters/)**

![Night 2: tying a rope between two words at the harbour](docs/pictures/night2.webp)

| Night 1: tear words into pieces                                   | Night 3: which word belongs here?                                |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| ![Night 1: choosing a piece of a word](docs/pictures/night1.webp) | ![Night 3: putting a word on a shelf](docs/pictures/night3.webp) |
| **Night 4: real scams and real mail**                             | **The stamp you take home**                                      |
| ![Night 4: sorting an email](docs/pictures/night4.webp)           | ![A stamp with a two-headed creature](docs/pictures/stamp.webp)  |

## What you play, and what you learn

|                                 | You do                                                                                         | The real idea behind it                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **Night 1**, the post office    | Tear words into pieces the creature can remember, so it can read a letter it has never seen    | Tokenization: why models read in pieces of words            |
| **Night 2**, the harbour        | Tie ropes between words, then set how far back it looks and how daring it is                   | An n-gram language model: counting, context and temperature |
| **Night 3**, the market         | Find out what an unknown word means from the words around it, and why its shelves are unfair   | Word neighbours, and bias that comes from the text          |
| **Night 4**, the customs office | Sort real emails, choose what the creature learns from, and find out why its score is too good | Text classification (Naive Bayes) and data leakage          |
| **The customs desk**            | Tear endings off Turkish words, set how strict it is, and let it sort a message of your own    | Stemming, false positives and false negatives, bag of words |

The models are real and learn in your browser while you play, so the postcards, answers and scores are not scripted. Nothing you write leaves your device. After each night, the clerk's notebook shows the real term, a few lines of Python and one paper.

Three more nights are planned, up to a transformer: see the [roadmap](docs/ROADMAP.md).

**The mail sorter is for learning, not for protection.** It counts words in 78 emails, knows only English mail, and gets about one email in five wrong. Do not use it to decide about real mail.

## Run it

You need [Node.js](https://nodejs.org) 24.

```
npm install
npm run dev
```

`npm run check` runs the fast tests. `npm run e2e` plays the game in a browser with a mouse, by touch and with only the keyboard.

## How it is built

TypeScript, Vite and PixiJS. The engraved look is a small shader written for this game, and the music and sounds are made in code. The narrator is an AI voice. The models in `src/nlp/` know nothing about the game, so you can read them on their own.

- [Design](docs/SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Decisions](docs/DECISIONS.md)
- [Credits](CREDITS.md)

## Licence

The code is under the [MIT licence](LICENSE). The emails in [`data/`](data/LICENSE), and everything learned from them, are under CC BY-NC 4.0: no commercial use. Fonts and voices have their own licences, listed in the [credits](CREDITS.md).
