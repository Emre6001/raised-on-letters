# Raised on Letters

Read `docs/STATE.md` first. Then `docs/SPEC.md` (what), `docs/ARCHITECTURE.md` (how), `docs/DECISIONS.md` (why).

1. `src/nlp/` imports nothing from the rest of the project.
2. `src/rules/` may use `src/nlp/`, but never PixiJS, the page or the clock.
3. Randomness always comes from a seed.
4. Puzzle text and limits live in `content/`, not in code.
5. `tests/boundaries.test.ts` fails the build if rules 1 or 2 are broken.

On-screen instructions are one short sentence. Every claim on screen must be true of the code that runs.
Update `docs/STATE.md` at the end of each work session, and `docs/DECISIONS.md` when something important is decided.
