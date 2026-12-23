# State

Updated 2026-12-23.

**Now:** Checkpoint A of the [Release 1 plan](superpowers/plans/2026-12-23-release-1.md). Night 1 is playable from start to finish with Pell, on branch `release-1`. Run `npm run dev`.

**Done:** plan tasks 1 to 9: word pieces, Night 1 rules and letters, engraving on the graphics card, word model, creature movement and sound, drawings to creatures (not connected yet), envelopes, tearable letters, the whole first night.

**Waiting for**
- The author plays Night 1, and then one person who knows no NLP, without help. Can they say why small pieces beat long words?
- Speed on a real phone. Target: under 33 ms a frame. The laptop takes 4.6 ms.
- How the sounds are: nobody has listened to the new version yet.

**Next:** Part B: creature maker (task 10), opening and saving (task 11).

**Good to know**
- `npm run check` runs the fast tests, `npm run e2e` plays the game in Chrome (about a minute).
- Safari's engine is only tested on GitHub, once the project is there. Nothing has been published yet.
