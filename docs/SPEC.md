# Raised on Letters: what we are building

Approved by the author on 2026-12-23. How it is built is in `ARCHITECTURE.md`.

Items marked **(my call)** were chosen by Claude, not requested by the author.

## What it is and why

A free browser game where you raise a creature that learns language, and learn NLP by doing it. It starts at zero and ends with the player running their own small NLP experiment.

- **Audience:** the public. It is also a portfolio piece for LinkedIn and GitHub.
- **Success:** a beginner has fun within a minute, finishes knowing how language models work, and leaves with a real notebook. A recruiter or NLP person sees real models, not decoration.

## Story

The game opens with this story: about half a minute, six drawn scenes, a narrator with captions, and a Skip button. Letters nobody could deliver wait in one bag, rain runs the ink together, and the words nobody read become something with an eye. The player arrives as the new clerk and opens the bag. **They create their creature there, before Night 1.** The lines are in `content/intro.json`.

You are the new night clerk at a post office for undeliverable mail. Creatures there eat letters, which is how they learn language. They are the only magical thing in a believable world.

On the first night you find a letter that is 40 years late. It is written in the language of a small island whose people moved away. The only clerk who knew the language has died, and the remaining speakers are hard to find. The clerk left a shoebox of island letters, a few with translations pencilled in the margins. The language, Vennish, is a cousin of English.

**Goal:** raise a creature that can help you read the letter, then deliver it.

The island and its language are invented, so no real community is misrepresented.

## Goals, non-goals, and what would make it fail

**Goals**
- The player's choices visibly change what the creature says or does.
- Every main mechanic is a real NLP method, simplified but not faked.
- About two hours from start to end, in nights of 10 to 20 minutes **(my call)**.
- Text is welcome in letters and speech. Instructions stay to one short sentence at a time.

**Non-goals:** accounts, a server, an AI chatbot, multiplayer, languages other than English in the first version, solving scams or translation in general.

**It fails if** it feels like a quiz with a theme, looks generic, claims abilities the models lack, or explains before the player has tried.

## Creatures

**Draw your own.** Two boxes side by side. The player draws freely in the first with as many strokes as they like. Nothing is converted until they press "I'm finished". The second box shows the finished, moving creature. They can keep it, change the drawing (strokes are preserved) or start over. They can move its eye. Small gaps in outlines close automatically, without joining separate legs. They then name it and write a few sentences about it, which become its first meal and appear in its speech.

**Ready-made.** Four creatures, each with a real model's quirk **(my call)**:

| Creature | Shape | Quirk | Habit that shows it | What it really is |
|---|---|---|---|---|
| Pell | Low, heavy, long drooping snout, stamp-edged back | Steady | Chews slowly and nods | Balanced settings |
| Tib | A tall mailbag on heron legs, one eye | Forgetful | Looks surprised by things it just saw | Short context |
| Quarrel | Two goose necks on one round body | Risk-taker | The heads disagree about the next word | High temperature |
| Old Crate | A wide tortoise built of stacked parcels | Repeater | Recites old letters word for word | Overfitting |

Each must be recognizable as a small black silhouette. Its quirk is written under its name, and explained in one line once it is picked.

**Every creature has feelings, drawn ones too.** Yawning, sleeping, being startled, proud or confused come from what is happening in the game, not from the quirk.

**Drawn creatures and quirks (approved 2026-12-23).** After naming it, the player picks one card:
- one of the four quirks above, shown as a short demonstration by the creature itself
- **No quirk:** balanced, exactly as if nothing was chosen. This is the default
- **Surprise me:** a hidden quirk to discover by watching it

A quirk changes real settings, so Night 2 plays differently. In Nights 1 and 3 it only changes behaviour and voice, because tearing and learning from neighbours use none of these settings. Every night must be winnable with every quirk, and the quirk can be changed between nights.

| Quirk | Night 2 memory dial | Night 2 daring dial (start) |
|---|---|---|
| Steady, No quirk | 1 to 4 words | 0.1 to 2.0 (0.1) |
| Forgetful | 1 to 2 words | 0.1 to 2.0 (0.1) |
| Risk-taker | 1 to 4 words | 0.6 to 2.0 (1.6) |
| Repeater | 2 to 4 words | 0.1 to 1.0 (0.1) |

## The seven nights

Each place is a corpus. Feeding from a place changes the creature's vocabulary and style.

| Night | Place | You play | What really runs | You learn |
|---|---|---|---|---|
| 1 | Sorting counter | Tear words into bites. The creature can only remember a limited number of pieces, so reusable ones matter. Test: read an unseen letter in few bites | Fewest-piece splitting with the pieces the player chose. The notebook shows how BPE chooses them automatically | Tokenization, vocabulary size |
| 2 | Harbour | Lay ropes between words to finish water-damaged letters. Choose how far back it remembers and how daring it is | N-gram model trained live on the fed letters | Probability, context, sampling, sparsity, perplexity as "surprise" |
| 3 | Market | Find out what an unknown island word means from the words around it, then feed the creature letters until it is no longer unfair to some jobs (details below) | Word vectors built from co-occurrence, trained live | Embeddings, similarity, bias |
| 4 | Customs | Sort real mail into Deliver, Junk or Danger beside your creature, choose what to train it on, find what fooled it, set how strict it is (details below) | Classifier trained live on real emails, scored on unseen ones | Labelling, train/test split, data leakage, precision, recall, changing data |
| 5 | Court | Run threads from an unclear word to the words that settle its meaning, then compare with a real model's threads | Attention from a small transformer | Attention, transformers, limits of reading attention as explanation |
| 6 | Folk-tale forest | Choose its diet and rewards. Catch it memorizing, then catch it cheating for rewards | Small-model checkpoints, validation loss, a simple reward signal | Pre-training, overfitting, fine-tuning, alignment, reward hacking |
| 7 | The island letter | Form a hypothesis, change one thing, compare results, then judge the translation | Word alignment on the shoebox letters, with help from the related language | Low-resource NLP, baselines, ablation, evaluation |

### Night 1 in detail

**The one action: tear.** Drag across a word and it rips there.

**The moment that hooks:** tear out `ing` once and every `ing` on the desk rips itself loose, flies up and is swallowed in one rush. Choosing a good piece sets off a chain reaction. A poor one gives a single sad crumb. That is real tokenization: useful pieces are frequent and long.

**Learning by playing, one idea at a time** (changed on 2026-12-23 after the author's playtest: the first version felt like guessing)

| Letter | Pockets | What the player discovers |
|---|---|---|
| 0. `lighthouse` | - | It nibbles l, i, g. Tearing gives it a bigger bite |
| 1. *The king is singing and bringing a ring.* | 1 | One small piece can sit in many words. `king` saves 3 bites, `ing` saves 12 |
| 2. *The boatkeeper keeps the boathouse...* | 4, one holds `ing` | Pieces combine to build words. This is the practice for the sealed letter |
| 3. The sealed letter | same 4 | It must read new words without help. This is the real test |
| 4. The island letter | same 4 | Pieces from one language hardly fit another |

There was a longer practice letter with six pockets between 2 and 3. It was removed on 2026-12-24, because a beginner found the night too long.

The creature waits in its bag until letter 2 is done. Then it climbs out and speaks its first words, taken from the note about it.

**Rules**
- It remembers the pieces in its pockets and swallows each in one bite, anywhere they appear. Everything else costs one bite per letter.
- Finish before dawn, measured in bites. Each piece shows how many bites it saves, also while dragging.
- A piece can be put back: press it, its ×, or its gap in the letter. When every pocket is full and it is still too slow, the message says so and the × pulses, until the player has put one piece back.
- On a sealed letter nothing can be torn. Failing sends the player back to the practice letter to swap pieces. There the bar and the savings now count for the sealed letter, and the creature wakes when its pieces are good enough for it. It does not eat the practice letter twice.
- Failing is gentle: it yawns, falls asleep, and wakes with a jump once the pieces are good enough.
- The word "tokens" appears only after the player has passed the sealed letter.

**It must be clear that this is mail** (the author, 2026-12-23)
- Every letter arrives in an envelope with a stamp, a postmark and the reason it was never delivered. The player drags across the top to cut it open.
- When a letter is finished the creature swallows the paper. That is how it learns.
- The sealed letter has a wax seal, which the cut splits in two. A retry skips the envelope and says it is the same letter.
- Opening takes its time (about five seconds): the strip comes off, the letter rises, the envelope drops, the letter unfolds. Clicking does not speed it up, because that happened by accident. The two ordinary envelopes after the first one open in about half the time.
- What was said about the last letter stays up until the next envelope is cut open, so nobody waits for it and nobody misses it.
- The two letters that cannot be torn must never share a message. One is marked "Do not tear", the other "Unknown language".
- The island letter is stained, postmarked 1986, with its address washed away. The creature chokes and spits it back out, so the letter survives for the rest of the story.

**The trap, checked by simulation**

| Pieces, next to `ing` | Practice letter, limit 36 | Sealed letter, limit 60 |
|---|---|---|
| Long words (`boatkeeper housekeeper houseboat`) | 34 bites, passes | 67 bites, fails |
| Reusable parts (`boat house keep`) | 28 bites, passes | **44 bites**, passes |

No word of the sealed letter longer than three letters is in the practice letter. Simulated players, who only look at what the practice letter shows them, pass the sealed letter on the first try about half the time when they choose carefully, a third of the time when they do not, and almost never when they like whole words. After a failure the game shows which pieces are no use there, and the creature wakes only when its pieces are good enough, so the second try should work.

**Why it is sealed:** in the first version players could swap in words from the letter in front of them and pass by memorizing. The author did exactly that, and then the island letter looked easier than it should.

**The twist:** the island letter arrives. The creature that ate the last letter at 3.4 bites a word (with good pieces) now needs 5.4, because its pieces hardly fit. It chokes on it. This happens to real languages in real models, and it makes the player want to solve the story.

**The two letters**
1. Practice: *The boatkeeper keeps the boathouse. The housekeeper keeps the houseboat.*
2. Sealed: *The beekeeper is keeping a lifeboat in the birdhouse. The bookkeeper is housekeeping.*

**It passes if** new players tear a second letter without being asked, and can say why small pieces beat long words. If not, we change the action before building anything else.

### Night 2 in detail

Checked by simulation on 2026-12-23 with 20 short harbour letters (284 words, `prototypes/night2-check`).

1. **Lay the ropes.** A water-damaged letter has holes, and loose words bob in the harbour. The player drags a rope from the last word before a hole to a loose word. The rope is as thick as the number of times that pair was seen. A pair it has never read slips. A rope can start at either end, by dragging, by a tap at each end, or with the arrow keys.
2. **How far back?** The creature does it alone, and the player sets how many words it looks back at. First it repairs a letter it has already eaten. Nothing depends on this score, it only looks impressive.
3. **The trap: a new letter.** At least 4 of 5 holes must be right.

| Words it looks back at | Letter it has eaten | New letter |
|---|---|---|
| 1 | 1 of 5 | 0 of 5 |
| 2 | 2 of 5 | **5 of 5** |
| 3 or 4 | **5 of 5** | 0 of 5, no rope at all |

The creature only looks at words that can still be read, or that it wrote itself. So the holes in the eaten letter never stand next to each other.

4. **The storm.** The creature writes three postcards, and the player sets how daring it is. Too calm and the postcards are nearly the same. Too wild and the ropes snap into nonsense. They pass when no two cards share 60% of their words and at most 2 word pairs were never seen. With two words of memory, settings from 0.4 to 0.6 pass about 80 to 90% of the time, 0.1 to 0.2 fails often, and 1.3 or more always fails.

The waves and the rain grow with the daring dial, and every pair that was never read is shown with a torn rope. The player keeps one of the three postcards.

Its real output at 0.7: *"the lamp on the harbour all night and the harbour is in"*.

The player's own sentences join the storm and later speech, but not the repair puzzles, so nothing they write can make a puzzle unsolvable.

### Night 3 in detail

All numbers are computed while the player plays, from 19 market letters and the mail of Night 2. `tests/rules/night3.test.ts` proves them.

1. **A word nobody knows.** The old letter opens and marks `ombe` in `ombeen`. The market letter says *"The boats came back from the ombe."* The player carries `ombe` to one of three shelves. The creature reads the sentence with a word from that shelf, so a wrong shelf sounds wrong. A try costs nothing.
2. **It learns alone.** Six letters contain `ombe`, and it eats two. A bar shows how alike `ombe` is to each shelf word. It is sure from 0.80. Three of the 15 pairs get there, each with "sea". The next best pair stays at 0.75 or below.
3. **The trap: a letter that tells *you* a lot.** *"The ombe is deep and salty"* does not help, because the creature never read "deep" or "salty" beside a word it knows.
4. **The word is found.** The old letter shows **sea** with `-en` still open: 1 of 12 words.
5. **The unfair shelf.** A parcel comes back: the creature asked for him, but the doctor is a woman. Four scales hang between "she" and "he". Pressing one shows the letters that taught it. The player feeds letters until all four are level.
6. **The trap: more of the same mail.** A second letter about a captain who is "he" changes almost nothing. 12 of the 64 possible piles level the scales, the smallest have three letters, and all six letters together work too, so nobody gets stuck.

### The old letter, the main goal

It is in the top row from the end of Night 1 on, with the number of words found, and opens with one press. It opens by itself at the start of Night 3 and when a word is found. Only words the player has evidence for count.

### The trap and twist of each later night

| Night | The action | The trap | The twist |
|---|---|---|---|
| 4 Customs | Three trays: Deliver, Junk, Danger | The score that is too good | The exam was in its practice, in other words. Afterwards the customs desk opens |
| 5 Court | Aim three threads from an unclear word | The nearest word is not always the right one | One word changes and the answer flips: *The parcel would not fit in the mailbag because it was too big / too small* |
| 6 Forest | Plan ten meals, then choose what to reward | Its practice score keeps rising while its real reading gets worse | Reward politeness and it writes nothing but "kind regards" |
| 7 Island letter | Pin a guess, change one thing, compare | Trusting the smoothest translation | See below |

### Night 4 in detail

A short night of three steps. The rest waits at the customs desk.

1. **You against the letters.** The player sorts six real emails into Deliver, Junk or Danger, without any help.
2. **Teach your creature.** The player chooses three of five sacks of mail. The creature sorts the same six and shows which words decided. It needs all three kinds of mail to do well.
3. **The score that is too good.** It gets almost every email of an exam right. The player finds out why: other versions of the exam emails, rewritten by an AI, were in its practice. The player ties these twins together, and the score falls to an honest one.

All numbers are computed while the player plays, with the same 78 emails and their rewrites.

### The customs desk

It opens after Night 4. Its three drawers can be opened in any order and as often as the player likes. The page between the nights names what is still waiting, and each opened drawer adds a small postmark to the stamp.

- **Mail from Turkey.** The creature cannot sort three Turkish letters, and after 24 Turkish letters it still fails at one, because `hastanede` and `hastaneden` are two words to it. The player tears the endings off, and it can sort all three. Then the same idea opens the old letter: only "the" fits the ending `-en` on two slips, so five words of the old letter can be read.
- **How strict should it be?** A dial, 42 harmless emails (adverts too) and 18 scams. Too strict burns harmless ones, too loose lets scams through, and no setting makes no mistake.
- **Your own message.** The creature sorts a text of the player and inks the words that decided. The text stays on the device. The player can download what the creature learned. The page says clearly not to rely on it.

**Rhythm of a night (my call):** a letter creates a need, the player tries something, the creature gets it wrong in a revealing way, the player fixes it, then a twist breaks the obvious strategy. Puzzles accept any solution that passes the test, not one stored answer. Failure costs time, never progress.

**Ending:** the translation has gaps and uncertain words. The player can deliver it, mark the doubtful parts or gather more evidence, and each choice has its own ending. A badly raised creature can give a smooth but wrong translation.

## The island and its language

**Name:** the island of Vennay, the language Vennish. A search found no such language.

**Change to the spec:** Vennish is a cousin of **English**, so players can judge translations themselves.

| Rule | Example |
|---|---|
| Regular sound changes | light → `likt`, fish → `fisk`, winter → `vinter`, brother → `broder` |
| "The" is an ending | the lamp → `lampen` |
| The verb goes last | the sister washes the lamp → `sisteren lampen vask` |
| A few words unlike English | sea → `ombe`, home → `tolva`, forgive → `lumet` |
| False friends | ship → `skip` |

**Checked by simulation** with 42 words, averaged over 30 runs:

| Translated sentences | Learned from pairs alone | Also using likeness to English |
|---|---|---|
| 12 | 56% | 68% |
| 25 | 88% | 90% |
| 40 | 98% | 97% |

Likeness helps when evidence is scarce and stops mattering later, so the shoebox should hold **about 12 translated sentences**, with more to earn.

**The ending:** a sister writes to the brother who left. Everything rests on one word, `lumet`. A careless creature reads *"I have forgotten you."* The evidence in the shoebox supports *"I have forgiven you."* The player sees the word is uncertain and decides what to deliver.

## Guidance

- The player learns by a safe first try, not a tutorial page.
- When stuck, hints escalate: the creature glances, then nudges, then demonstrates on a different example. The player can also ask.
- **Clerk's notebook (my call):** an optional page per night with the real term, the formula, about ten lines of Python doing what the player just did, and one paper to read. This is where the expert depth lives, so the game itself stays light.

## What players take away

- **A postage stamp** of their creature with its best line, saved as an image to share.
- **The scam catcher:** try it on your own message, see which words influenced it, and download the model. Pasted text never leaves the browser.
- **A notebook** that reproduces the player's Night 7 experiment and suggests next steps, including real open projects such as Mozilla Common Voice.

The game states plainly that the scam catcher is a learning tool. It learns from a few hundred emails and will make mistakes, so nobody should rely on it for safety.

## Look, motion and sound

- **Engraved stamp:** everything is drawn in engraved lines, with perforated edges. Each district has its own two inks, and the creature carries the stronger one.
- Lines follow the creature's form, so rough drawings look finished. Lines are thicker on phones.
- Movement is slightly stepped, like printed frames. Reduced-motion settings are respected.
- No neon, glowing orbs, robot mascots, gradient cards or stock interface kits.

### Inks

Paper is `#EEF3EC` everywhere. The first ink draws the world, the second the creature and anything you can act on.

| Place | World | Creature |
|---|---|---|
| Sorting counter | `#123A4A` | `#9E1C36` |
| Harbour | `#17395C` | `#B8440F` |
| Market | `#2F4A1E` | `#A81F58` |
| Customs | `#2B2B52` | `#AE3319` |
| Court | `#3B1F4A` | `#0B6B58` |
| Forest | `#1F4632` | `#96370F` |
| Island | `#1B2A41` | `#8A5A0B` |

Colour is never the only signal.

## Sound

- **Paper first.** Rips, stamps and swallows are recorded from real paper where possible. The chain reaction rises in pitch with each piece.
- **Voice (requested by the author: the game must not feel silent):** the creature talks. It is a made-up creature voice, not a human one: each syllable is built from the letters it is saying, with its words shown in a bubble. What it says comes from the pieces it has eaten, never from a fixed script. It speaks after meals, when poked, and on its own when things go quiet. Each creature gets its own pitch and rhythm.
- **Narrator:** tells the opening story only. For now it is an AI voice, and the settings say so. A person's recording can replace the six files in `public/voice/`.
- **No constant noise.** The author found the rain loop annoying.
- **Music (requested by the author):** one slow, soft waltz of single notes with silence between rounds. Its melody has a few notes on Night 1 and gains more each night. It steps back while someone speaks.
- Three switches in the settings: Voices (creature and narrator), Game sounds, Music. Sound is never needed to solve anything.

## How letters are written

Short, specific and slightly odd, written by people with a problem. No fantasy prophecy, no jokes about AI. Examples:

- *"To whoever has my umbrella. Keep it. It has never once worked."*
- *"Dear Post Office, please stop delivering my brother's advice."*
- *"The soup recipe is correct. Your grandmother lied about the salt."*

District writing mixes these with public-domain texts, so the creature has enough to learn from.

## Approaches considered

1. **Real small models inside hand-written scenes (chosen).** Honest and strong for a portfolio. Costs more to build and test.
2. **Scripted imitation.** Easier and predictable, but the creature would only pretend to learn.
3. **A large language model through an API.** Speaks best, but costs money, needs a server, and hides the learning.

The author chose a fictional story with a real scam-catching skill, which rules out 2 and 3.

## Technical calls (all my call)

- A static web page hosted on GitHub Pages: TypeScript and Vite, no interface framework.
- Engraving moves to the graphics card (WebGL). The prototype took about 37 ms per 480-pixel frame on the processor, too slow for full scenes.
- NLP code is separate from drawing code, and tested against known results.
- Nights 1 to 4 compute live in the browser. The Night 5 and 6 transformer is trained beforehand in Colab, then runs in the browser.
- The player's own sentences influence later speech by blending in a small model of their text.
- Progress is saved in the browser. Total download target: under 15 MB, with the first night playable much sooner.
- Works with mouse, touch and keyboard.

## Data

| Use | Source | Status |
|---|---|---|
| Night 4, main | [PhishFuzzer](https://github.com/DataPhish/PhishFuzzer): only the authors' own 300 emails (103 phishing, 95 spam, 102 genuine) and their 1,800 AI rewrites. CC BY-NC 4.0 | Usable in a free game with credit. The game takes 78 emails and two rewrites of each |
| Not used | [SMS Spam Collection](https://archive.ics.uci.edu/dataset/228/), UCI, 5,574 texts, CC BY 4.0 | Was for a warm-up. The shorter Night 4 has none |
| Not used (the author, 2026-12-25) | [Turkish Spam V01](https://archive.ics.uci.edu/dataset/530/turkish+spam+v01), UCI, 826 emails, CC BY 4.0 | One person's mailbox, with names, phone numbers and login details. Turkish letters are written for the game instead |
| District writing | Written for the game, mixed with public-domain books | Each needs checking for both the US and the EU; Project Gutenberg branding removed |
| Island language | Written for the game | Original |

**Rules for the email data**
- Leave out the other 3,000 PhishFuzzer seed emails, and rewrites based on them. They come from third-party collections that keep their own terms.
- The licence is non-commercial, so the game stays free with no ads. The game's code can be MIT, but the email data and any model trained on it are labelled CC BY-NC 4.0 and kept in a separate folder.
- Read every email before release. Remove leftover names, disable all links, repair broken characters, and drop doubtful labels. 35 of the 300 are not in English (29 Norwegian, 5 Hungarian, 1 German), so set those aside.
- Keep an email and its rewrites on the same side of any train/test split, except in the puzzle that shows why.

Checked and not used: large merged sets marked MIT on Kaggle or Hugging Face, because the uploader's MIT label does not show that the original email sources allowed it.

## Risks

| Risk | Early test | If it fails |
|---|---|---|
| The small transformer speaks poorly or loads slowly | Before building Night 5 | Use recorded model outputs, labelled as recorded |
| N-gram speech is not funny enough | First thing in Night 2 | Improve the letters it eats before adding rules |
| Night 1 feels like a chore | Playable paper-tearing test before any other art | Change the action, keep the concept |
| Scope | Release in stages | Each stage is complete on its own |

## Build order

1. **Release 1:** opening, creature maker, Nights 1 and 2, the stamp. Published online.
2. **Release 2:** Nights 3 and 4, with the downloadable scam catcher.
3. **Release 3:** Nights 5 to 7, the ending and the notebook.
4. A short trailer made from real gameplay, for LinkedIn.

Each release gets its own plan. It is ready when someone unfamiliar with it can finish without help and say what they learned, all automated tests pass, it runs smoothly on an ordinary laptop and a phone, and every claim on screen is true.
