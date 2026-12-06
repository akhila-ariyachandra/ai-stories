# Generated worlds offer only Characters to play as

Status: ready-for-agent

## Problem Statement

When the player generates a world, the Characters tab fills with NPCs: people from the world such as the tavern keeper or the mentor. The Characters tab should list only Characters, the people the player can choose to play the story as.

There are two causes:

- **The model can't see what each field is for.** The world generator does describe its fields: "2-3 playable characters" for one list and "3-6 important non-player characters" for the other. But LM Studio only holds the model to the reply's structure; it never shows the model those descriptions. The model sees two lists, `characters` and `npcs`, and fills the first with people from the world.
- **The instructions don't say who the Characters are.** The generator's instructions are one sentence about designing a world. They never say the player picks one Character to play as, or that the Background has to fit whichever one they pick.

## Solution

Generating a world gives 2–3 Characters, each a different way into the same story, such as a disgraced knight, a smuggler and a scholar. None of them is someone the player will meet. The NPCs stay on the NPCs tab.

The generator is told:

- what every part of the world is for
- that Characters are the people the player chooses between
- that NPCs are the people the player meets
- that no one belongs in both lists

The Background and First action are written so they fit any of the Characters, and they never name or describe one.

If the model still puts an NPC among the Characters, the app drops that Character. If no Characters are left, generation fails with an error, so the player never gets a world they can't play.

Worlds already generated aren't changed.

## User Stories

1. As a world designer, I want a generated world's Characters tab to list only Characters I can play as, so that I don't have to clean it up.
2. As a world designer, I want 2–3 Characters in a generated world, so that the player has a real choice.
3. As a player, I want each Character to be a different way into the same story, so that the choice changes how I play.
4. As a player, I want none of the Characters to be someone I'll meet in the story, so that I'm never asked to play as the tavern keeper I'm about to talk to.
5. As a world designer, I want a generated world's NPCs on the NPCs tab, so that the storyteller knows who the player can meet.
6. As a world designer, I want no person in both the Characters and the NPCs, so that the storyteller never plays the player character.
7. As a world designer, I want a Character that the model also listed as an NPC dropped, so that a model mistake doesn't reach my world.
8. As a world designer, I want generation to fail with an error if no Characters are left, so that I never get a world nobody can play.
9. As a player, I want the Background to fit whichever Character I choose, so that the opening never describes someone I'm not.
10. As a player, I want the First action to fit whichever Character I choose, so that the opening turn starts from something my character would do.
11. As a player, I want the Background and First action never to name or describe a Character, so that the story is about the one I picked.
12. As a world designer, I want the generator to see what each field of a world is for, so that it fills each field with the right kind of thing.
13. As a world designer, I want my existing generated worlds left as they are, so that nothing I've edited changes under me.
14. As a world designer, I want to keep editing, adding and removing Characters on the Characters tab, so that I stay in control of my world.
15. As a world designer, I want the Characters tab and the saved world to work as they do now, so that nothing else about designing a world changes.
16. As a world designer, I want each generated Character to keep a name, a description and 3–5 skills, so that the player can tell them apart.

## Implementation Decisions

- **The world generator's instructions** gain:
  - the same "Response format" section the turn requests use, built by the existing response-format helper from the generator's schema, so the model sees every top-level field with its description
  - a short statement of who's who:
    - Characters are the 2–3 people the player chooses between to play as, each a different way into the same story
    - NPCs are the people the player meets, and the storyteller plays them
    - no one appears in both lists
    - the Background and First action fit any Character, and never name or describe one
- **The generator's reply** renames its list of Characters from `characters` to `playableCharacters`. Its description says these are the people the player can choose to play as. The list holds 2–3 Characters, and the NPC list holds 3–6. Both counts go in the schema, where LM Studio enforces them.
- **The Background and First action field descriptions** say they fit any of the Characters and never name or describe one.
- **After the reply arrives**, any Character whose name matches an NPC's name, ignoring case and surrounding spaces, is dropped. If no Characters are left, generation throws an error saying the generated world had no Characters to play as, and nothing is saved.
- **The saved world is unchanged.** Characters still go in the world's Characters, and NPCs in its NPCs. The Characters tab, the world editor and the IPC contract don't change.
- **Existing worlds** aren't touched.

## Testing Decisions

- A good test checks what the generator is told and what world it saves, through the world generator's public function, not how the request is built. Exact wording isn't pinned beyond the decisive phrases.
- **One seam: generating a world against the AI SDK's mock language model**, with the model module replaced and the test database the games tests use. The tests cover:
  - the instructions carry the response format, including the Characters list with its description
  - the instructions say who Characters and NPCs are, that no one is in both, and that the Background fits any Character
  - the saved world's Characters and NPCs come from the right lists
  - a Character matching an NPC's name, in any case, is dropped
  - no Characters left makes generation fail and saves nothing
- **Prior art:** the turn engine's tests against the mock model, and the games tests' database setup.
- **Checked by hand against LM Studio:** generate two or three worlds from different ideas. Every Character should be someone to play as, no NPC should appear among them, and the Background shouldn't describe one particular Character.

## Out of Scope

- Changing worlds already generated.
- Changes to the Characters tab, the NPCs tab or the world editor.
- Describing the fields inside each Character or NPC to the model. Only the top-level fields are described.
- Generating anything else differently, such as tracked items.

## Further Notes

- Glossary terms in use: Character, NPC, Player character, Background, First action, Playthrough. Character, NPC and Player character were added for this spec.
- This is the same cause as the narration fix: LM Studio enforces a reply's structure but never shows the model the field descriptions.
