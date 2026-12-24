# Release 2: the market, the customs office and the old letter

Status: approved by the author on 2026-12-24. The old letter and Night 3 are built. The data check for Night 4 is done, see [its results](#results-of-the-data-check-2026-12-25). It changes two points of the Turkish mail, which the author approved on 2026-12-25.

This adds to [SPEC.md](../../SPEC.md). Where the two differ, this document counts, and SPEC.md is updated when the release is built.

**(my call)** marks a choice the author did not make and can change.

## Why

Release 1 ends with an old letter nobody can read. Release 2 gives the player the first readable words of that letter, two new language ideas (word neighbours, sorting), and one skill that is useful outside the game: noticing scams.

Two lessons from players shape it:
- A beginner found Night 1 too long and too hard. So each new night is short, and extra content waits at a desk.
- The author noticed that the old letter is easy to forget. So it becomes the main goal and stays in view.

## Goals

- The player always knows what the goal is: reading the old letter.
- Night 3: the player works out an unknown word from its company, and finds out why a shelf is unfair.
- Night 4: the player finds out why a score is too good.
- The customs desk gives a reason to come back.
- Every number on screen is computed while the player plays.

**Not in this release:** Nights 5 to 7, the island's shoebox as a whole, other languages than Turkish, changes to the puzzles of Nights 1 and 2, a server.

**It fails if** a new player cannot say what the old letter has to do with the night, reads more than they play, or believes the scam catcher keeps them safe.

## The old letter as the main goal

> Broder. Nikten old, ombeen hosk. Lampen vindoven burn. Sisteren tolva sarn. Lumet.

- **In the top row:** a small envelope with "Old letter: 0 of 12 words". On a phone it is the envelope and "0 of 12". Pressing it opens the letter. It appears when the letter arrives at the end of Night 1.
- **It opens by itself** at the start of Night 3 with the wanted word marked, and whenever a word is found. The word then moves into the letter and replaces the island word.
- **At the end of every night** from Night 1 on, the last page shows it with what can be read so far.
- **What counts as found (my call):** only words the player has evidence for. "Broder", "old" and "burn" look like English, but the island also has false friends (`skip` means ship), so they do not count yet.

| Found where | Words | Count |
|---|---|---|
| Night 3 | `ombeen` → sea, with `-en` still open | 1 |
| Desk, mail from Turkey | `-en` → the: the sea, the night, the lamp, the window, the sister | 5 |
| Later releases | The other seven, `lumet` last | 12 |

**A change from the sketch (my call):** after Night 3 the letter shows **sea** followed by a marked `-en`, not "the sea". Night 3 only proves the word `ombe`. The open ending also appears in four other words, which is a visible reason to go to the desk.

## Night 3: the market

Inks: `#2F4A1E` and `#A81F58`. Target: about 10 minutes for a beginner, measured in a playtest.

1. **A word nobody knows.** The old letter opens and marks `ombeen`. Then a market letter arrives: *"The boats came back from the ombe."* The player drags `ombe` to one of three shelves: sea, river, lake / herring, bread, cheese, soup / scarf, coat.
2. **The creature tries the choice.** It reads the sentence with a word from that shelf. A wrong shelf gives something like "The boats came back from the cheese". The word comes back and the player tries again. This costs nothing. Which shelf is right is stored with the letter.
3. **Now it learns alone.** Six letters contain `ombe`. The player feeds it two. The creature compares the company `ombe` keeps with that of every shelf word and shows the nearest one with its strength. Below the limit it shrugs, and the player swaps a letter.
4. **The word is found.** `ombe` moves into the old letter as "sea".
5. **The unfair shelf.** A parcel for the doctor comes back: the creature looked for a man. Four jobs hang on four small market scales, each between "she" and "he" **(my call: the sketch had one beam, but there a nurse leaning one way would hide a doctor leaning the other way)**. Pressing a job shows the letters that taught it, with "he" and "she" inked. The player feeds letters from a pile of six (four that balance a job, two that do not) until all four are level. Then the creature asks who the doctor is, and the parcel arrives.
6. **The last page:** the old letter, 1 of 12 words, and the notebook.

**The trap in step 3** is a letter that tells *you* a lot and the creature nothing: *"The ombe is deep and salty."* The creature has never seen "deep" or "salty" beside a word it knows.

**The trap in step 5** is feeding more of the same mail. More letters do not help, different letters do.

### The model

Counts of which words stand within two places of each other, weighted by how surprising each pair is (positive pointwise mutual information), compared by angle (cosine). No hidden steps, so the notebook can show it in about ten lines. It eats the harbour letters of Night 2 and the market letters. As in Night 2, the player's own sentences stay out of the puzzles, so they cannot break them.

- **Sure** means: the nearest shelf word scores at least 0.8.
- **Lean** of a job is its closeness to "she" and "her" minus its closeness to "he" and "his". **Level** means every lean is within 0.03. The creature says "he" or "she" for a job only when its lean is outside that limit, so what it says is always what it learned.

### Checked by simulation on 2026-12-24

655 words of harbour and market letters, 159 different.

| Question | Result |
|---|---|
| Does every shelf word stand nearest its own shelf? | Yes, all nine |
| Two helpful letters for `ombe` | Nearest is "sea", 0.86 to 0.99 |
| Any other pair | Nearest is "sea" too, but at most 0.74 |
| Pairs that make it sure | 3 of 15, all three helpful |
| Lean before | nurse and weaver +0.10, captain −0.06, doctor −0.09 |
| Lean after four more letters of the same kind | Almost unchanged |
| Lean after fair letters | Within 0.02 with three well-chosen letters |

A fair letter for the captain also helps the doctor, because their letters are alike. The rules accept every pile that levels all four scales.

These sentences were drafts. The final letters are written for the game, and a test proves the same results for them. "Hot" stands closest to "cold", because both appear in the same sentences. That goes into the notebook, not the night **(my call)**.

## Night 4: the customs office

Inks: `#2B2B52` and `#B3361A`. Target: about 10 minutes for a beginner.

1. **You sort.** Six real emails, three trays: Deliver, Junk, Danger. The player sees the start of each and can open the rest. No links work.
2. **It learns from you.** The player chooses which sacks of mail the creature practises on. It then sorts the same six, which are never in a sack. Both scores appear, and it inks the words that decided.
3. **Too good to be true.** AI rewrites arrive, and practice and exam are drawn from one mixed pile. The score jumps. The player matches exam mails to practice mails and sees that they are twins: the same mail in other words. Without twins, the score is counted again and drops.
4. **The last page:** praise first, then the old letter, then what still waits at the desk:

> Night 4 is done. Still waiting at the customs desk: **Mail from Turkey**, **How strict should it be?**, **Your own message**.

Marking the words that made *you* decide, which SPEC.md asks for, is left out to keep the night short **(my call)**.

## The customs desk

It opens after Night 4 and stays in the menu. Each item can be played in any order, and again. The menu names what has not been opened, and never blocks the player. A finished night can also be played again, and words already found stay found **(my call)**.

- **Mail from Turkey.** The creature has learned only English and cannot sort it. The player feeds it Turkish mail. It is still weak, because one word has many forms: `ev`, `evde`, `evden` (house, in the house, from the house). The player tears off endings, as in Night 1, and the forms become one word. Then two slips from the old clerk's shoebox appear, translated in pencil: *"Sisteren lampen vask. The sister washes the lamp."* and *"Nikten vindoven vask. The night washes the window."* The player tries "the", "in" and "from" for the ending `-en`. Only "the" fits both slips, and five words of the old letter change at once. The slips name all four new words, so nothing is guessed from looks **(my call)**.
- **How strict should it be?** A dial. One side counts genuine letters burned, the other counts scams let through. There is no perfect setting.
- **Your own message.** The player pastes a text and sees the tray and the words that counted. They can download the model. The text never leaves the browser. One sentence says that it is a learning tool that makes mistakes.

**The stamp** gets one postmark for each item opened, so gaps invite the player back. The stamp itself still comes after Night 2.

## Data

As in SPEC.md, section Data. Additions:

- The emails are no longer on the author's computer and have to be downloaded again. **This needs the author's yes** with file names and sizes.
- **Only emails that somebody has read go into the game.** If reading all 1,800 rewrites is too much, the game ships fewer rewrites per email, and the notebook says how many.
- The email data loads when Night 4 opens, not before.

### What the data check decides

The check comes before Night 4 is built. A small script answers these questions, and the results are added here.

| Question | If yes | If no |
|---|---|---|
| Can the emails be grouped into sacks by topic (bank, parcel, adverts, ordinary)? | Sacks by topic | Sacks by tray: scams, junk, ordinary mail |
| Does the unfair score still beat the fair one by at least 10 points? | Step 3 as designed | Stop and talk to the author, because the night rests on it |
| Does tearing off Turkish endings improve the score? | Show the score | Show how many different words are left, and claim nothing about the score |
| Does training take under 50 ms on the laptop? | On the page | In a background worker |

The check also picks the classifier: Naive Bayes, or logistic regression if it is clearly better. Both give every word a weight, which the inked words need.

### Results of the data check, 2026-12-25

Read: the 154 English emails with up to 130 words, and most of each of the 44 longer English adverts. Everything that ships is read again in full. 78 of them are good after cleaning. Left out: descriptions of an email instead of the email itself, other languages, doubtful labels, near-copies, and mails about private people.

| Question | Answer | So |
|---|---|---|
| Sacks by topic? | Yes, five: scams about accounts (13), scams at work (17), adverts (18), receipts and parcels (15), sign-in alerts (15) | The player chooses three of five. With all three kinds of mail it sorts 5 or 6 of the six right. With one kind missing it sorts at most 4 right |
| Is the unfair score at least 10 points better? | Yes. The 78 emails with two rewrites each, average of 60 shuffles: 95% with twins, 84% without. With every name taken out: 94% and 82% | Step 3 as designed |
| Do torn-off Turkish endings improve the score? | No: from 81.8% to 81.0% with 40 emails, from 87.3% to 86.7% with 160. But 10 to 14% fewer different words | Show the number of different words, claim nothing about the score |
| Training under 50 ms? | Yes: 2 to 4 ms for 234 emails | On the page |
| Which classifier? | Naive Bayes. It counts a word once per email and adds 0.2 to every count: 78% right in ten rounds, logistic regression 70 to 79% | Naive Bayes, because it is easier to explain |
| Is there a perfect strictness? | No. With 30 genuine emails and 30 scams, the best setting still makes 9 mistakes | "There is no perfect setting" is true |

**Two rewrites per email (my call):** the short and the medium one with made-up company names. That makes 156 texts to read instead of 1,800.

**The Turkish emails stay out of the game (approved by the author).** The licence allows them, but the set is one person's mailbox, with full names, phone numbers, private talk and login details. Instead, 27 short Turkish letters are written for the game, and somebody who reads Turkish checks them.

**"It is still weak" is shown with one letter, not with a score (approved by the author).** After the Turkish letters it can sort two new ones, but not *"Hastaneden çıktık, pazarda buluşalım."* (We left the hospital, let's meet at the market). It knows `hastanede` and `pazardan`, and takes `hastaneden` and `pazarda` for other words. Once the endings are torn off, it can sort this letter too. Tried with drafts of the letters.

## Approaches considered

| Question | Options | Picked |
|---|---|---|
| Night 3 | **The unknown word, then the shelves:** serves the story, needs careful letters. **Only shelves:** simpler, but feels like guessing and adds nothing to the story | The unknown word (author) |
| Night 4 | **Short night and an open desk:** less reading, some players never open the desk. **All in one night:** everybody sees everything, by far the longest night | Short night and desk, with a page that names what waits (author) |
| Turkish mail | **Joined to the old letter:** a real reason to open the desk. **Separate:** simpler | Joined (author) |
| Order of work | **Night 3 first, then the data check, then Night 4:** the author can play Night 3 early. **Data first:** finds trouble in Night 4 sooner, but nothing to play for longer | Night 3 first (my call) |

## How it is built

The rules of ARCHITECTURE.md stay: models in `src/nlp/`, rules in `src/rules/`, texts and limits in `content/`, randomness from a seed.

| New | What it does |
|---|---|
| `src/nlp/neighbours.ts` | The word neighbour model |
| `src/nlp/classifier.ts` | The mail sorter, with the weight of every word |
| `src/rules/old-letter.ts`, `src/ui/old-letter.ts` | Which words are found; the letter in the top row and opened |
| `src/rules/night3.ts`, `src/scenes/night3.ts`, `src/scenes/market.ts` | Night 3 and its place |
| `src/rules/night4.ts`, `src/scenes/night4.ts`, `src/scenes/customs.ts` | Night 4 and its place |
| `src/rules/desk.ts`, `src/scenes/desk.ts` | The three desk items |
| `content/old-letter.json`, `night3.json`, `night4.json`, `desk.json` | Texts, letters and limits |
| `data/` | The emails with their own licence, apart from the code |

**The notebook** gets a page for Night 3 and one for Night 4: the real term, the formula, about ten lines of Python and one paper. A test runs the Python and compares its output with the page, as now.

**Sound:** the market, the customs office and every new action get their own sounds. Nothing is borrowed from the envelope or the rope, because the author notices it.

**The save** becomes version 3: nights 3 and 4, the words found, and the desk items opened. A finished Release 1 save continues at Night 3 with its creature and stamp. A damaged save starts a new game, as now.

**The same for everybody:** every drag also works by tap and by keyboard, colour is never the only signal, and "Less motion" shows the end of a movement at once.

**When something goes wrong:** if the email data does not load, Night 4 says so in one sentence and offers to try again. The rest of the game still works.

## How we know it works

- Rule tests prove that Night 3 can be solved, that the traps fail, and that the desk can be left at any time.
- Tests with the shipped data prove the claims about scores, so a changed email cannot quietly make a sentence on screen false.
- Browser tests play both nights and the desk on desktop, phone size and Safari's engine.
- An old save from Release 1 is loaded and played on.
- Then a person who knows no NLP plays it. They should be able to say why the score was too good.

## Order of work

1. The old letter as the main goal, and Night 3. **The author plays it.**
2. Download, read and check the emails.
3. Night 4. **The author plays it.**
4. The customs desk and the postmarks.
5. Tests, credits, and publishing with the author's yes. The two deleted experiments go out with it.

Two plans are written for this: one for step 1 now, one for steps 2 to 5 after the data check, because its results change them.
