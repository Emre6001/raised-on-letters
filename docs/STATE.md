# State

Updated 2026-12-23.

**Now:** Checkpoint B of the [Release 1 plan](superpowers/plans/2026-12-23-release-1.md), changed after the author's playtest. The game runs from a narrated story, through a creature the player makes, through Night 1 at the post office and Night 2 at the harbour, and remembers where they were. Branch `release-1`, run `npm run dev`.

**Done:** plan tasks 1 to 13, plus the opening story with an AI narrator (`src/scenes/intro/`, `tools/voice/`). The creature is now made before Night 1. The first scrap keeps showing how to drag until the player does it. The constant rain sound is gone; soft music plays instead (`src/audio/music.ts`), and voices, game sounds and music each have a switch.

**Waiting for**
- The author listens to the new rope sounds of Night 2 (`src/audio/rope.ts`). Laying a rope feels good, but it first sounded like a whip and like the envelope.
- The author watches the story and says how the narrator, the pace, the music and the sounds are. Nobody has listened to them yet.
- The author says whether the four ready-made creatures are easy to tell apart when tiny (`/e2e/pages/creatures.html`).
- One person who knows no NLP plays Night 1 without help. Can they say why small pieces beat long words?
- Speed on a real phone. Target: under 33 ms a frame. The laptop takes 4.6 ms.

**Next:** the rest of Part C: the clerk's notebook (task 14), the shareable stamp (task 15), the release (task 16). The page after Night 2 says that Night 3 is still being built.

**Good to know**
- Night 2: rules in `src/rules/night2.ts`, scene in `src/scenes/night2.ts`, sea and pier in `src/scenes/harbour.ts`, ropes in `src/ui/rope.ts` and `src/ui/tying.ts`, texts in `content/night2.json`.
- `npm run check` runs the fast tests, `npm run e2e` plays the game in Chrome (about four minutes).
- Safari's engine is only tested on GitHub, once the project is there. Nothing has been published yet.
- All six story scenes side by side: `/e2e/pages/intro.html`. To see the story again, choose Settings, then Erase everything.
