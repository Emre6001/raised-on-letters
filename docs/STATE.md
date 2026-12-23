# State

Updated 2026-12-23.

**Now:** Checkpoint B of the [Release 1 plan](superpowers/plans/2026-12-23-release-1.md). The game runs from the dark opening through a creature the player draws to the end of Night 1, and remembers where they were. Branch `release-1`, run `npm run dev`.

**Done:** plan tasks 1 to 11. New since checkpoint A: Tib, Quarrel and Old Crate, the creature maker with six quirk cards, first words made from the player's own note, the opening, saving, settings, and changing the quirk between nights.

**Waiting for**
- The author plays from the opening with a creature they drew.
- The author says whether the four ready-made creatures are easy to tell apart when tiny (`/e2e/pages/creatures.html`).
- One person who knows no NLP plays Night 1 without help. Can they say why small pieces beat long words?
- Speed on a real phone. Target: under 33 ms a frame. The laptop takes 4.6 ms.
- How the sounds are: nobody has listened to them yet.

**Next:** Part C: Night 2, the harbour (tasks 12 to 16). The page after Night 1 says that Night 2 is still being built; it goes away with task 13.

**Good to know**
- `npm run check` runs the fast tests, `npm run e2e` plays the game in Chrome (about two minutes).
- Safari's engine is only tested on GitHub, once the project is there. Nothing has been published yet.
