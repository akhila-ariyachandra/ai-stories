# Narration: longer turns, written to the player as "you"

Status: ready-for-agent

## Problem Statement

Turns are too short. The storyteller often writes a single paragraph of narration, which feels thin for a story you're meant to live in. The only request for length is a hint inside the response format, and local models tend to ignore those hints. The storyteller's main instructions say nothing about length.

The narration also doesn't feel like roleplay. Nothing tells the storyteller to address the player as "you". The instructions call them "the player" and "their character", so the narration often describes the character from the outside ("Ada steps onto the dock") instead of putting the player in their shoes ("You step onto the dock").

## Solution

The storyteller's built-in instructions, which every world gets, now set two rules that no world can override:

- **Length:** narration is 2–4 paragraphs for every turn, and 3–5 paragraphs for the opening turn, which sets the scene.
- **Point of view:** narration is written in second person, present tense. "You" and "your" always mean the player's character. Other characters are named or called "he", "she" or "they". The player character's name appears only when someone says it aloud. The storyteller still never decides what the player character says or does beyond the player's action.

A world's Author style still shapes tone, genre and prose style, but not the point of view. The storyteller's own memory, the story summary and secret notes, stays in third person. A short turn is kept as it is. The player can use Regenerate turn.

So that longer narration isn't cut off, the default space for each reply goes from 2,048 to 4,096 tokens. Settings the player has already saved keep their own value. The world generator also stops describing the Background as something shown to the player.

## User Stories

1. As a player, I want each turn's narration to be 2–4 paragraphs, so that every turn feels like a real piece of the story.
2. As a player, I want the opening turn's narration to be 3–5 paragraphs, so that the story sets the scene properly before I act.
3. As a player, I want the narration to call my character "you", so that I feel I'm playing the character rather than watching them.
4. As a player, I want the narration in the present tense, so that the story feels like it's happening now.
5. As a player, I want "you" and "your" to always mean my character, so that I'm never unsure who the narration means.
6. As a player, I want other characters named or called "he", "she" or "they", so that they're never confused with me.
7. As a player, I want my character's name to appear only when someone says it, so that the narration stays in my shoes.
8. As a player, I want the storyteller never to decide what my character says or does beyond my action, so that I stay in control of my character.
9. As a world designer, I want my Author style to still shape tone, genre and prose style, so that my world keeps its voice.
10. As a world designer, I want every world to get the length and point-of-view rules, so that I don't have to write them into each world's instructions.
11. As a player, I want the length and point-of-view rules to hold even when a world's instructions say otherwise, so that every playthrough reads the same way.
12. As a player, I want a short turn kept as it is rather than retried automatically, so that I don't wait twice for every turn.
13. As a player, I want to regenerate a short turn, so that I can get a fuller one when I want it.
14. As a player, I want longer narration not to be cut off, so that turns don't fail for running out of space.
15. As a player who has already saved my settings, I want my space limit kept, so that the app doesn't change a value I chose.
16. As a new player, I want a default space limit that fits 2–4 paragraphs, so that turns work without my changing settings.
17. As a player in storyteller mode, I want the story summary to stay in third person, so that the storyteller's memory stays clear about who did what.
18. As a player, I want turns already written left as they are, so that my playthrough's history doesn't change under me.
19. As a player, I want regenerated turns to follow the new rules, so that I can bring an old turn up to the new style.
20. As a world designer using the world generator, I want the Background described as the storyteller's private setup, so that the generator writes it for the storyteller, not as text the player reads.
21. As a player, I want the three suggested actions still written as things "you" could do, so that they match the narration.

## Implementation Decisions

- **The storyteller's built-in instructions** gain a narration section. The existing opening paragraph is reworded to address the player character as "you". The section is part of the base prompt, written ahead of the world's Author style and instructions, and says that it can't be overridden by them. It covers:
  - second person, present tense
  - who "you" means, how other characters are referred to, and when the player character's name may appear
  - the paragraph count, which depends on the turn number: 3–5 for turn 1 (the opening turn), 2–4 for every later turn
- **The response format's narration field description** repeats the same paragraph count and point of view, so the two never disagree. It also depends on the turn number, so the response-format builder now takes the turn number.
- **The three suggested actions** keep their second-person description. No change.
- **The story summary and secret notes** are unchanged and stay in third person.
- **No checking of the model's narration.** A short or third-person turn is saved as it comes.
- **The default space limit for each reply** becomes 4,096 tokens. Saved settings override defaults as they do today, so anyone who has saved their settings keeps their value.
- **The world generator's Background field description** says it's the storyteller's private setup and is never shown to the player, still written in second person.
- **Code names** can keep "outcome" for narration internally. Anything the player sees uses the glossary.

## Testing Decisions

- A good test here checks what the storyteller is told, through the prompt module's public builders, not how the text is put together. Exact wording isn't pinned beyond the decisive phrases: paragraph counts, "second person", "present tense".
- **The prompt module** has unit tests next to the existing prompt tests. They cover:
  - the built-in instructions for the opening turn and a later turn, each with the right paragraph count
  - the second-person, present-tense rules being present
  - the rules coming before the world's Author style
  - the response format's narration description for both kinds of turn
- **Prior art:** the existing prompt tests on placeholders, keyword blocks, watchable event triggers and the turn prompt.
- **Not tested automatically:** whether a local model obeys. That's checked by hand against LM Studio, by starting a playthrough and taking a few turns.

## Out of Scope

- Checking narration length or point of view, and retrying when the model ignores them.
- A setting for narration length or point of view, or letting a world change them.
- Rewriting turns already saved.
- Changing the summary or secret notes to second person.
- Changing saved settings to the new default.

## Further Notes

- Glossary terms in use: Narration (added for this spec), Turn, Opening turn, Background, Playthrough, Regenerate turn.
- Infinite Worlds also narrates in second person, which this follows.
