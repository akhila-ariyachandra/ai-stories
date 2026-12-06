# 06: Say "playthrough" in the interface

**What to build:** Everywhere the player reads about one run through a world, the interface says **playthrough** rather than "game", matching `GLOSSARY.md`. Code, tables and type names stay as they are. See user story 37 and the Vocabulary decision in `.scratch/turn-view/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Player-facing text in the Library, start screen, play screen, dialogs and error messages uses "playthrough" for one run through a world.
- [x] "Game" stays only where it doesn't mean a playthrough, if anywhere.
- [x] Tests that look things up by visible text or accessible name are updated, and they all pass.
- [x] Quality checks pass.

## Comments

Resolved on the `turn-view` integration branch by commit 8020f8b. Code-review fixes landed in 198d1f9.
