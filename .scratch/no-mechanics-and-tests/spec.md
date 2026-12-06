# No game mechanics in the story, and steadier tests

Status: ready-for-agent

## Problem Statement

**Mechanics in the story.** The narration sometimes names the player character's Skills as game stats, as in "your Stealth (3/5) lets you slip past". The storyteller is given each Skill as a name, a level word and a number out of 5, and the judge request asks how the Skills affect the action, so the model carries the stat into the story. Tracked values can leak the same way, as a variable name or a raw value such as `gold: 12`. Either one breaks the feeling of being inside the story.

**Flaky tests.** Every so often a test run reports a whole test file as failed, with no failing test, a different file each time, and the next run passes. An investigation ran the suite 75 times, including shuffled and parallel runs, and couldn't reproduce it. It found no test that is non-deterministic in itself. The likely cause is Vitest's on-disk module cache, which is on by default. When two Vitest processes run at once, for example a parallel agent run or the editor's Vitest extension, writing that cache can fail on Windows. When a read of it fails, Vitest reports the file as failing to load.

Beyond flakiness, the tests have grown over several features. Some check too loosely, or check how something is built rather than what it does.

## Solution

**Mechanics.** A new Narration rule tells the storyteller:

- never to name a Skill as a game stat, or mention Skill levels, ratings or numbers
- never to show a tracked value as a variable name or a raw stat

Skills and tracked values show only through what happens: "you slip between the guards unseen", "your purse is nearly empty". The rule also covers the Suggested actions. The evaluation is the storyteller's private reasoning, so it can still weigh Skills openly. The app doesn't filter anything; this is a storyteller rule only.

**Tests:**

- The on-disk module cache is turned off for test runs, so a file can't fail to load because of a shared cache. No tests are removed, because none was found to be flaky in itself.
- Every test file gets a tightening pass that changes only tests:
  - loose checks are made exact
  - tests of how something is built become tests of behaviour
  - duplicate tests are merged
  - anything that depends on timing or order is made deterministic

  If a stricter test exposes a real bug, it's marked as expected to fail and the bug is reported, not fixed in this pass.

## User Stories

1. As a player, I want the narration never to name my Skills as game stats, so that I feel I'm inside the story.
2. As a player, I want the narration never to mention Skill levels, ratings or numbers, so that the story never reads like a character sheet.
3. As a player, I want my Skills to show through what happens, so that a skilled character still feels skilled.
4. As a player, I want the narration never to show a tracked value as a variable name or raw stat, so that game bookkeeping stays out of the story.
5. As a player, I want tracked values still to show in story terms, such as an almost empty purse, so that I can tell how things stand.
6. As a player, I want the Suggested actions never to name Skills as stats, so that they read as things my character could do.
7. As a player in storyteller mode, I want the evaluation still free to reason about Skills, so that I can see how the storyteller judged my action.
8. As a world designer, I want this rule in every world, so that I don't have to write it into each one.
9. As a world designer, I want the rule to hold even when my Author style or instructions say otherwise, so that every playthrough reads the same way.
10. As a world designer, I want Skills still to affect what happens, so that the Skills I give Characters matter.
11. As a developer, I want a test run never to fail a file because of a shared module cache, so that a red run always means a real problem.
12. As a developer, I want no test removed without cause, so that coverage isn't lost to chase a flake that wasn't in the tests.
13. As a developer, I want loose checks made exact, so that a test fails when the behaviour changes.
14. As a developer, I want tests to check behaviour rather than how it's built, so that refactoring doesn't break them.
15. As a developer, I want duplicate tests merged, so that the suite says each thing once.
16. As a developer, I want no test to depend on timing, real clocks or test order, so that the suite gives the same result every run.
17. As a developer, I want a bug exposed by a stricter test marked and reported rather than silently fixed, so that I decide how it's fixed.
18. As a developer, I want the suite to pass every time over repeated runs, so that I can trust it.

## Implementation Decisions

- **The Narration rules** gain one rule:
  - never name a Skill as a game stat, or mention Skill levels, ratings or numbers
  - never show a tracked value as a variable name or a raw stat
  - Skills and tracked values show only through what happens in the story

  It stays ahead of the world's Author style and instructions, and those can't override it.

- **The Suggested actions'** description says they never name Skills as stats or mention levels or numbers.
- **The storyteller's view of Skills is unchanged.** It still sees each Skill's name, level word and number, because it needs them to judge actions. The evaluation's description is unchanged.
- **No filtering by the app.**
- **The test configuration** turns off Vitest's on-disk module cache, its `fsModuleCache` option, for the whole test run, with a one-line comment giving the reason (shared cache writes failing on Windows).
- **The tightening pass** covers every unit and component test file. It changes only tests and test helpers, never production code. Merged or rewritten tests keep the behaviour they covered. A test that exposes a real bug is marked as expected to fail, with a one-line reason, and the bug is listed in the ticket's comments.

## Testing Decisions

- A good test checks behaviour through public interfaces, exactly enough that a change in behaviour fails it, and never depends on timing, clocks or order.
- **The new rule** is covered through the prompt builders' existing unit tests:
  - the Narration rules include it
  - the Suggested actions' description includes it
  - the Skills are still listed for the storyteller with their levels
- **The test cleanup** has no seam of its own. It's done when:
  - the whole suite passes
  - repeated runs, at least ten in a row, never fail a file
  - the number of behaviours covered hasn't dropped
- **Prior art:** the existing prompt tests, and the narration helper's tests, which already check exact output.

## Out of Scope

- Filtering Skill or tracked-value mentions out of the narration in the app.
- Changing how Skills or tracked values are shown to the storyteller.
- Production code changes in the test pass, including fixes for bugs it exposes.
- The end-to-end test, beyond running it.

## Further Notes

- Glossary terms in use: Skill (added for this spec), Narration, Suggested action, Character, Playthrough.
- The flakiness investigation found no non-deterministic test. If a file still fails to load with the cache off, the run's error output is the next thing to look at.
