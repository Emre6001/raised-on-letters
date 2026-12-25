# State

Updated 2026-12-26.

**Now:** Release 2 is online: https://emre6001.github.io/raised-on-letters/ The game has a story, four nights, the customs desk and a stamp the player can share. Run `npm run dev`.

**Release 1:** [plan](superpowers/plans/2026-12-23-release-1.md) tasks 1 to 15, and task 16 except for what is listed below. New since the harbour: the clerk's notebook (`src/ui/notebook.ts`), the stamp (`src/app/stamp.ts`), a play from first page to stamp with every quirk (`e2e/full.spec.ts`), accessibility checks on every screen (`e2e/axe.spec.ts`), and size, speed and privacy checks on the finished build (`e2e/budget.spec.ts`).

An independent review of the whole branch is done and its important findings are fixed. Small things left: a 300-letter word runs off the postcards on a phone; after Start again there is one extra "is waiting for you" page; no automated test plays Night 1 without WebGL.

**First beginner playtest (2026-12-24):** Night 1 felt a bit too long, and the sealed letter took three or four tries. Changed since: the long lighthouse letter is gone, the sealed letter is new, a retry shows which pieces help, and there is less waiting. A perfect Night 1 played by a script takes 64 seconds instead of 102, and one failed try adds 12 instead of 30. Neither the author nor the friend had noticed that a remembered piece can be pressed to put it back, so each piece now has a ×, the game says so when it is needed, and pressing the gap in the letter works too. Published the same day, and not yet played by a beginner again.

**Code review for simplicity (2026-12-24):** about 215 lines of `src/` are gone: unused code, and code that was written several times. Buttons and page elements now come from `src/ui/element.ts`, values in messages from `src/ui/fill.ts`, and the last page of both nights from `src/ui/ending.ts`. The game looks the same. Published the same day. The two old experiments in `prototypes/` that the first plan mentions are deleted; `night2-check` stays, because the spec cites its numbers.

**Waiting for**
- One more person who knows no NLP plays both nights without help. Can they say what they learned?
- Speed on a real phone. Target: under 33 ms a frame. The laptop takes 4.6 ms.
- The author says how the story's narrator, pace and music are.

**Release 2, part A (built on 2026-12-25):** the old letter as the goal and Night 3. The [plan](superpowers/plans/2026-12-24-release-2a-night-3.md) is done. The author played Night 3 on 2026-12-25 and says it feels right. No beginner has played it yet. The review of this part was done by its own builder, which is weaker than an independent one. Small things left: on a phone held sideways, and on the smallest phones, Night 3 has to be scrolled; on an upright tablet its letters are small.

**Release 2, part B (built on 2026-12-25):** all 13 tasks of the [plan](superpowers/plans/2026-12-25-release-2b-night-4.md) are done. Night 4: the player sorts six real emails, the creature learns from three sacks, and its exam is too good because it had practised on twins of the exam. After it the customs desk opens, with "Mail from Turkey", "How strict should it be?" and "Your own message". Old saves, from the online version and from part A, were played to the end of the desk.

Known and accepted: on a phone the last page of Night 4 has to be scrolled, and a double-click on "Back to the desk" also presses "Leave the desk". The new sounds were only measured and not yet heard by anyone. The review of this part was done by its own builder. Not tested: a real phone, and a beginner on Nights 3, 4 and the desk.

The author played the desk on 2026-12-26 and says it feels right.

**Release 2 was published on 2026-12-26** with the author's yes, who also checked the Turkish. Before that, GitHub ran all browser tests on computer, phone and in Safari's engine. That found two faults, both fixed: pages to read opened scrolled down to their button in Safari, and a drawer of the desk flickered with the mouse on its edge.

**Next:** a beginner plays Nights 3 and 4 and the desk. Is it clear why the score was too good? Then the plan for Release 3 (Nights 5 to 7), which starts with an early test of the small transformer. The LinkedIn film shows an old tearing scene, so that scene has to be recorded again before it is posted. The emails and the scripts that checked them are only on the author's computer, in `.superpowers/emails/` and `.superpowers/data-check/` ([results of the check](superpowers/specs/2026-12-24-release-2-design.md#results-of-the-data-check-2026-12-25)).

**Film for LinkedIn:** made, 44 seconds, approved by the author on 2026-12-24. It still shows the long lighthouse letter, which is no longer in the game, so that scene has to be recorded again. The author posts it. It is in `film/` with its post text and is not in git (121 MB). The scripts that made it are only on the author's computer, in `.superpowers/film/`: `shot-*.mjs` play the real game one picture at a time (run them first: the recordings are not kept), `edit.mjs` is the cut list, `mix.mjs` and `master.py` make the sound, `make.mjs film` writes the MP4 and `check.mjs` checks it.

**Good to know**
- Night 2: rules in `src/rules/night2.ts`, scene in `src/scenes/night2.ts`, sea and pier in `src/scenes/harbour.ts`, ropes in `src/ui/rope.ts` and `src/ui/tying.ts`, texts in `content/night2.json`.
- Night 3: rules in `src/rules/night3.ts`, word neighbours in `src/nlp/neighbours.ts`, scene in `src/scenes/night3.ts`, the place in `src/scenes/market.ts`, carrying in `src/ui/carry.ts`, scales in `src/ui/scales.ts`, letters and texts in `content/night3.json`. What Nights 2 and 3 share is in `src/scenes/scene.ts`.
- Night 4: the emails are in `data/mails.json` and are fetched only for this night and the desk (`src/app/mails.ts`). Rules in `src/rules/mail.ts` and `src/rules/night4.ts`, the sorter in `src/nlp/classifier.ts`, scene in `src/scenes/night4.ts`, the place in `src/scenes/customs.ts`, how an email looks in `src/ui/email.ts`, sounds in `src/audio/customs.ts`, choices and texts in `content/night4.json`.
- The customs desk: rules in `src/rules/desk.ts`, the drawers in `src/scenes/desk.ts`, one file per item (`desk-turkey.ts`, `desk-strict.ts`, `desk-own.ts`), the postmarks in `src/ui/postmark.ts`, letters, limits and texts in `content/desk.json`.
- The old letter: `src/ui/old-letter.ts`, and `content/old-letter.json` for what its words mean.
- `npm run check` runs the fast tests, `npm run e2e` plays the game in Chrome (about twelve minutes).
- Safari's engine is only tested on GitHub, because its download is slow here.
- `.github/workflows/publish.yml` publishes `main` after all checks pass. Work on a branch first: its checks also run there.
- All six story scenes side by side: `/e2e/pages/intro.html`. To see the story again, choose Settings, then Erase everything.
