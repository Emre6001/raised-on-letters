# Decisions

Newest first. Each says what we chose, why, and what we turned down.

| Date | Decision | Why | Turned down |
|---|---|---|---|
| 2026-12-26 | The Turkish endings come off down to the root: `mağazamızda` becomes `mağaza`, `montlarda` becomes `mont`, and the plural goes too (the author) | A Turkish reader expects the root, and all three letters are still sorted right | Only the ending for in, at and from, which left `mağazamız` and `montlar` |
| 2026-12-25 | "Your own message" says "is often wrong, so do not rely on it" | An ordinary parcel scam came back as "Deliver". The sorter has read only 78 emails, and nobody may be harmed by trusting a game | "Makes mistakes, so decide for yourself": too soft |
| 2026-12-25 | The dial shows every single email as an envelope or a flame, and mistakes are red | The player sees at a glance that one side gets better while the other gets worse | Two numbers only |
| 2026-12-25 | At the desk all 35 torn endings fall off on screen, and the game claims fewer words, not a better score | In the data check the score did not get better, so the page may not say so | Claiming that stemming helps |
| 2026-12-25 | Naive Bayes sorts the mail in Night 4 | As good as logistic regression on these emails, and each word has a weight that can be shown and explained | Logistic regression |
| 2026-12-25 | Night 4 uses 78 emails and two rewrites of each, all read and cleaned | Nobody can read 1,800 rewrites carefully, and two are enough to show why the score was too good | All six rewrites of 300 emails |
| 2026-12-25 | Company names in the emails become general words, such as "the Parcel Service" | The game calls some of these emails scams, and no real company should stand next to that word | Keep the names: more real, but unfair to the companies |
| 2026-12-25 | The Turkish emails (UCI 530) stay out of the game, and Turkish letters are written for it (the author) | They are one person's private mailbox, with names, phone numbers and login details | Cleaning them: hardly an ordinary email is left that is not private |
| 2026-12-25 | What Nights 2 and 3 share, such as waiting, boredom and pokes, is in `src/scenes/scene.ts`. Night 1 keeps its own | Night 4 needs it as well | One scene class for all nights: Night 1 works differently |
| 2026-12-25 | "he" and "she" are inked in every letter of the unfair shelf, also in the pile the player chooses from | Reading six letters word by word is work, not a puzzle | Inking them only in the letters that taught it |
| 2026-12-24 | The Turkish mail at the desk opens four more words of the old letter through the ending `-en` | It gives a real reason to open the desk, and both languages use endings | A Turkish round with no link to the story |
| 2026-12-24 | The old letter is the main goal: always in view, with a count of the words found | The author noticed that it is easy to forget | Showing it only at the end of a night |
| 2026-12-24 | Night 3 starts with an unknown island word, `ombe`, and ends with the unfair shelf | The player works out a word from its company, and it serves the old letter | Only sorting words onto shelves |
| 2026-12-24 | Night 4 is a short night of three steps. How strict it is, the Turkish mail and the player's own message move to a customs desk that stays open. The last page names what is still waiting there | A beginner found Night 1 too long, and five steps with real emails is far more. The author wants players to be told what they missed, so they come back | All five steps and the Turkish round in one night |
| 2026-12-24 | Every remembered piece has a ×, the message names it when it is needed, and pressing the gap also puts the piece back | Two players did not notice that a red piece can be pressed | A tutorial page. Showing the × only on hover: a phone has no hover |
| 2026-12-24 | In Night 1, messages stay up while the next envelope lands | It saves waiting without giving less time to read | Shorter messages on a timer |
| 2026-12-24 | The sealed letter has only new long words, and after a failure the numbers count for it | A beginner needed three or four tries, and nothing showed which pieces were wrong | A wider limit on the old text: whole words could pass it. Letting the player tear it: it could be passed by memorizing |
| 2026-12-24 | Night 1 has two practice letters instead of three: the long lighthouse letter is gone | A beginner found the night too long, and it asked for the most reading and choosing | Removing the boat letter: it teaches that small pieces build many words, which is what the sealed letter tests |
| 2026-12-23 | The film is played by the real game, one picture at a time, with the game's own sound code | Smooth on any computer, and it shows only what the game does | A screen recording |
| 2026-12-23 | The site is only updated after every check passes, Safari's engine included | A broken game must never reach visitors | Publishing on every push |
| 2026-12-23 | The stamp is a picture made in the browser, and shared only when the player presses Share it | Nothing the player writes leaves their device by itself | A page per player on a server |
| 2026-12-23 | The notebook shows plain Python that anyone can run, tested against the page | The game must lead to real work, and the code must be true | Screenshots of code, or a library that hides the idea |
| 2026-12-23 | Laying a rope has its own sounds | The author heard a whip and the envelope in the first ones | Sharing the paper sounds of Night 1 |
| 2026-12-23 | Until the player chooses, the bag holds a plain lump with one eye | "What does it look like?" only works if nobody has seen it | Pell in the bag, then swapped |
| 2026-12-23 | Its first words come from a small model trained on the player's note alone | The player hears their own text come back, and the claim is true | Fixed greeting |
| 2026-12-23 | A save is used whole or not at all | A half-repaired save could strand a player in a letter they cannot win | Repairing the damaged parts |
| 2026-12-23 | Each creature is softened into a height map once, and only the lines are drawn every frame | 4.6 ms a frame on this laptop's Intel graphics, target 8 ms. Phone still to be measured | Two passes per frame |
| 2026-12-23 | Drawn creatures may take one of six cards: four quirks, no quirk, or a hidden one | Gives them the same character as the ready-made ones | Quirks only for ready-made creatures |
| 2026-12-23 | Letters arrive in envelopes the player cuts open, and the creature eats the paper | Playtest: it was not clear that these were mail | Plain sheets sliding in |
| 2026-12-23 | Night 1 teaches one idea per letter, and the test letter cannot be torn | Playtest: it felt like guessing, and could be passed by memorizing | One long letter with six pockets at once |
| 2026-12-23 | The story opens the game, and the creature is made right after it | The author asked why the creature came only after letter 2. Now the player knows what it is before making one | Maker after letter 2 |
| 2026-12-23 | The story is drawn live in the game, not a video file | Sharp on every screen, small, follows "Less motion", and can be recorded as a video later | A rendered MP4 |
| 2026-12-23 | The narrator is Kokoro, an AI voice run on our own computer (`tools/voice/`) | Free, Apache 2.0, only 228 KB of recordings ship. The settings name it | A paid voice service, or waiting for a person's recording |
| 2026-12-23 | Soft music, and separate switches for voices, game sounds and music | The author asked for both | One switch for all sound, or no music |
| 2026-12-23 | No constant background noise | The author found it annoying | A quiet rain loop |
| 2026-12-23 | The creature has an invented voice | The game must not feel silent | Text only, or a human voice |
| 2026-12-23 | Title: Raised on Letters | "Dead Letter Office" clashes with existing games | Dead Letter Office |
| 2026-12-23 | TypeScript, Vite, PixiJS, our own engraving shader, HTML text | The world is flat and text-heavy | Three.js, Phaser, Godot, React |
| 2026-12-23 | Night 4 uses PhishFuzzer's own 300 emails and 1,800 rewrites. Free game, no ads | Recent, credible, licence allows it | Merged datasets with doubtful MIT labels |
| 2026-12-23 | A Turkish spam shift is included | Shows what happens in another language | English only |
| 2026-12-22 | Engraved stamp look | Distinct, and makes rough drawings look finished | Two other styles shown to the author |
| 2026-12-22 | Fictional story, real scam-catching skill | Realistic, and useful outside the game | Claiming to translate a real endangered language |
| 2026-12-22 | Real small models that run in the browser | Honest, and strongest for a portfolio | Scripted imitation, or a paid API |
