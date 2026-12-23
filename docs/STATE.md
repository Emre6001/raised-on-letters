# State

Updated 2026-12-23.

**Now:** [Release 1](superpowers/plans/2026-12-23-release-1.md) is built on branch `release-1` and not published. The game runs from the story to a stamp the player can share. Run `npm run dev`.

**Done:** plan tasks 1 to 15, and task 16 except for what is listed below. New since the harbour: the clerk's notebook (`src/ui/notebook.ts`), the stamp (`src/app/stamp.ts`), a play from first page to stamp with every quirk (`e2e/full.spec.ts`), accessibility checks on every screen (`e2e/axe.spec.ts`), and size, speed and privacy checks on the finished build (`e2e/budget.spec.ts`).

An independent review of the whole branch is done and its important findings are fixed. Small things left: a 300-letter word runs off the postcards on a phone; after Start again there is one extra "is waiting for you" page; a creature named `$&` shows as `{name}`; no automated test plays Night 1 without WebGL.

**Waiting for**
- The author says yes to publishing, with the repository name. Then: push `release-1` first and wait until its checks pass in Safari's engine, switch on GitHub Pages with "GitHub Actions" as the source, play the live game once, put its link in the README.
- Two people who know no NLP play both nights without help. Can they say what they learned?
- Speed on a real phone. Target: under 33 ms a frame. The laptop takes 4.6 ms.
- The author says how the story's narrator, pace and music are.

**Next:** Release 2 of the [roadmap](ROADMAP.md): Night 3 (word neighbours) and Night 4 (scam sorting). It needs its own plan. A short film for LinkedIn comes from real gameplay.

**Good to know**
- Night 2: rules in `src/rules/night2.ts`, scene in `src/scenes/night2.ts`, sea and pier in `src/scenes/harbour.ts`, ropes in `src/ui/rope.ts` and `src/ui/tying.ts`, texts in `content/night2.json`.
- `npm run check` runs the fast tests, `npm run e2e` plays the game in Chrome (about five minutes).
- Safari's engine is only tested on GitHub, once the project is there.
- `.github/workflows/publish.yml` publishes `main` after all checks pass. It has never run.
- All six story scenes side by side: `/e2e/pages/intro.html`. To see the story again, choose Settings, then Erase everything.
