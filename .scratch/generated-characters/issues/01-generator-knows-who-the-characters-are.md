# 01: The world generator knows who the Characters are

**What to build:** When a world is generated, the model is told what every part of the world is for, and who the Characters and NPCs are. Characters are the 2–3 people the player chooses between to play as, each a different way into the same story. NPCs are the people the player meets. No one appears in both. The Background and First action fit any of the Characters and never name or describe one. A generated world's Characters tab then lists only people to play as. See the spec: `.scratch/generated-characters/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] The generator's instructions include the "Response format" section, built from its schema by the existing response-format helper
- [x] The instructions say who Characters and NPCs are, that no one is in both, and that the Background and First action fit any Character
- [x] The reply's Characters list is called `playableCharacters` and holds 2–3 Characters. The NPC list holds 3–6
- [x] The Background and First action descriptions say they fit any Character and never name or describe one
- [x] The saved world is the same shape as before: Characters in its Characters, NPCs in its NPCs
- [x] New tests generate a world against the AI SDK's mock language model, using the test database the games tests use, and cover:
  - the instructions
  - the saved Characters and NPCs
- [ ] Hand check against LM Studio: generate two or three worlds from different ideas. Every Character is someone to play as, no NPC appears among them, and the Background doesn't describe one particular Character. Record the results under a `## Comments` section in this ticket
- [x] Quality checks and the test suite pass
