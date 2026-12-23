# State

Updated 2026-12-23.

**Now:** Checkpoint B of the [Release 1 plan](superpowers/plans/2026-12-23-release-1.md), changed after the author's playtest. The game runs from a narrated story, through a creature the player makes, to the end of Night 1, and remembers where they were. Branch `release-1`, run `npm run dev`.

**Done:** plan tasks 1 to 11, plus the opening story with an AI narrator (`src/scenes/intro/`, `tools/voice/`). The creature is now made before Night 1. The first scrap keeps showing how to drag until the player does it. The constant rain sound is gone; soft music plays instead (`src/audio/music.ts`), and voices, game sounds and music each have a switch.

**Waiting for**
- The author watches the story and says how the narrator, the pace, the music and the sounds are. Nobody has listened to them yet.
- The author says whether the four ready-made creatures are easy to tell apart when tiny (`/e2e/pages/creatures.html`).
- One person who knows no NLP plays Night 1 without help. Can they say why small pieces beat long words?
- Speed on a real phone. Target: under 33 ms a frame. The laptop takes 4.6 ms.

**Next:** Part C: Night 2, the harbour (tasks 12 to 16). The page after Night 1 says that Night 2 is still being built; it goes away with task 13.

**Good to know**
- `npm run check` runs the fast tests, `npm run e2e` plays the game in Chrome (about three minutes).
- Safari's engine is only tested on GitHub, once the project is there. Nothing has been published yet.
- All six story scenes side by side: `/e2e/pages/intro.html`. To see the story again, choose Settings, then Erase everything.
