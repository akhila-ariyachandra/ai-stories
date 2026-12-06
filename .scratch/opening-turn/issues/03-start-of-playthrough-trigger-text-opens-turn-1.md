# 03: Start-of-playthrough trigger text opens turn 1

**What to build:** Text from triggers that fire when a playthrough starts is no longer thrown away. It's saved with the playthrough when the playthrough is created, and it appears at the top of turn 1, before turn 1's own scripted text. That holds every time turn 1 is written, including when turn 1 is regenerated. Start-of-playthrough triggers still fire only once, when the playthrough is created, so their changes to tracked values are never applied twice. Spec: `.scratch/opening-turn/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Creating a playthrough saves the scripted text of start-of-playthrough triggers with it, through a new migration that existing databases pick up.
- [ ] Turn 1's scripted text starts with that saved text, followed by turn 1's own scripted text.
- [ ] Regenerating turn 1 shows the saved text again, and doesn't fire start-of-playthrough triggers or change tracked values a second time.
- [ ] Turns after turn 1 don't include it.
- [ ] Playthroughs created before the migration behave as if their saved text were empty.
- [ ] Store tests cover the above.
