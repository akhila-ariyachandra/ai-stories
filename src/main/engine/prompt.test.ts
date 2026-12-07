import { emptyNpc } from "@shared/world";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  aiUpdatableItems,
  buildSystemPrompt,
  buildTurnPrompt,
  buildWrapUpSchema,
  describeResponseFormat,
  judgeSchema,
  mentions,
  splitList,
  substitute,
  updateKeywordBlocks,
  watchableEventTriggers,
} from "./prompt";
import { makeItem, makeState, makeTrigger, makeTurn } from "./test-state";

describe("splitList", () => {
  it("trims entries and drops blanks", () => {
    expect(splitList(" storm, , lighthouse ,keeper,")).toEqual([
      "storm",
      "lighthouse",
      "keeper",
    ]);
  });
});

describe("mentions", () => {
  it("matches whole words, ignoring case", () => {
    expect(mentions("The STORM breaks", ["storm"])).toBe(true);
    expect(mentions("A stormy night", ["storm"])).toBe(false);
  });

  it("treats regex characters in keywords literally", () => {
    expect(mentions("Costs 3.5 gold", ["3.5"])).toBe(true);
    expect(mentions("Costs 315 gold", ["3.5"])).toBe(false);
  });
});

describe("substitute", () => {
  const gold = makeItem({ id: "gold", varName: "gold" });
  const state = makeState({
    world: { ...makeState().world, trackedItems: [gold] },
    tracked: { gold: "12" },
  });

  it("fills in player, turn and tracked values", () => {
    expect(
      substitute(
        "<<player_name>> (<<player_description>>) has <<$gold>> gold on turn << turn >>",
        state,
        4,
      ),
    ).toBe("Ada (A lighthouse keeper) has 12 gold on turn 4");
  });

  it("leaves unknown placeholders alone", () => {
    expect(substitute("<<$silver>> and <<weather>>", state, 1)).toBe(
      "<<$silver>> and <<weather>>",
    );
  });
});

describe("updateKeywordBlocks", () => {
  const world = {
    ...makeState().world,
    keywordBlocks: [
      { id: "kraken", keywords: "kraken, tentacle", content: "" },
      { id: "keeper", keywords: "keeper", content: "" },
    ],
  };

  it("activates blocks whose keywords appear for three turns", () => {
    const state = makeState({ world });

    expect(updateKeywordBlocks(state, "A Tentacle rises")).toEqual({
      kraken: 3,
    });
  });

  it("counts active blocks down and drops expired ones", () => {
    const state = makeState({
      world,
      activeKeywordBlocks: { kraken: 3, keeper: 1 },
    });

    expect(updateKeywordBlocks(state, "Nothing happens")).toEqual({
      kraken: 2,
    });
  });

  it("refreshes a block mentioned again", () => {
    const state = makeState({ world, activeKeywordBlocks: { kraken: 1 } });

    expect(updateKeywordBlocks(state, "the kraken returns")).toEqual({
      kraken: 3,
    });
  });
});

describe("watchableEventTriggers", () => {
  const event = { event: "the player enters the lighthouse" };

  const watchable = (
    trigger: ReturnType<typeof makeTrigger>,
    overrides: Parameters<typeof makeState>[0] = {},
    turn = 1,
  ) => {
    const base = makeState(overrides);
    const state = { ...base, world: { ...base.world, triggers: [trigger] } };

    return watchableEventTriggers(state, turn).map(({ id }) => id);
  };

  it("includes event triggers that could fire", () => {
    const trigger = makeTrigger({ id: "enter", conditions: event });

    expect(watchable(trigger)).toEqual(["enter"]);
  });

  it("skips triggers without an event", () => {
    expect(watchable(makeTrigger())).toEqual([]);
  });

  it("skips one-shot triggers that already fired", () => {
    const trigger = makeTrigger({ id: "enter", conditions: event });

    expect(watchable(trigger, { firedTriggers: { enter: 1 } })).toEqual([]);
    expect(
      watchable(
        { ...trigger, canTriggerMoreThanOnce: true },
        { firedTriggers: { enter: 1 } },
      ),
    ).toEqual(["enter"]);
  });

  it("skips start-of-playthrough triggers", () => {
    const trigger = makeTrigger({
      id: "start",
      triggerOnStartOfGame: true,
      conditions: event,
    });

    expect(watchable(trigger)).toEqual([]);
  });

  it("waits for the minimum turn", () => {
    const trigger = makeTrigger({
      id: "late",
      conditions: { ...event, minTurn: 5 },
    });

    expect(watchable(trigger, {}, 4)).toEqual([]);
    expect(watchable(trigger, {}, 5)).toEqual(["late"]);
  });

  it("limits a trigger to its characters", () => {
    const trigger = makeTrigger({
      id: "mage",
      conditions: { ...event, characterIds: ["mage"] },
    });
    const player = { ...makeState().player, characterId: "mage" };

    expect(watchable(trigger)).toEqual([]);
    expect(watchable(trigger, { player })).toEqual(["mage"]);
  });

  it("needs its prerequisites fired and its blockers not", () => {
    const after = makeTrigger({
      id: "after",
      conditions: { ...event, prerequisites: ["intro"] },
    });
    const instead = makeTrigger({
      id: "instead",
      conditions: { ...event, blockers: ["intro"] },
    });
    const introFired = { firedTriggers: { intro: 1 } };

    expect(watchable(after)).toEqual([]);
    expect(watchable(after, introFired)).toEqual(["after"]);
    expect(watchable(instead)).toEqual(["instead"]);
    expect(watchable(instead, introFired)).toEqual([]);
  });
});

describe("aiUpdatableItems", () => {
  it("returns auto-updating items the AI can see that have a variable name", () => {
    const items = [
      makeItem({ id: "public", varName: "gold" }),
      makeItem({ id: "ai", varName: "fear", visibility: "ai" }),
      makeItem({ id: "player", varName: "notes", visibility: "player" }),
      makeItem({ id: "hidden", varName: "doom", visibility: "hidden" }),
      makeItem({ id: "manual", varName: "day", autoUpdate: false }),
      makeItem({ id: "unnamed", varName: " " }),
    ];
    const base = makeState();
    const state = { ...base, world: { ...base.world, trackedItems: items } };

    expect(aiUpdatableItems(state).map(({ id }) => id)).toEqual([
      "public",
      "ai",
    ]);
  });
});

describe("buildTurnPrompt", () => {
  it("gives only the player's action when there is no story yet", () => {
    expect(buildTurnPrompt(makeState(), [], "Look around.", [])).toBe(
      "## The player's action\nLook around.",
    );
  });

  it("asks the storyteller to begin the story from the background when there is no action", () => {
    expect(buildTurnPrompt(makeState(), [], "  ", [])).toBe(
      "## Begin the story\nThe player has not acted yet. Open the story from the background.",
    );
  });

  it("gives the summary, the recent turns, the directions under the Narration rules, then the action", () => {
    const turn = (
      turnNumber: number,
      playerAction: string,
      outcome: string,
      overrides: Parameters<typeof makeTurn>[0] = {},
    ) =>
      makeTurn({
        id: `t${String(turnNumber)}`,
        turnNumber,
        playerAction,
        outcome,
        ...overrides,
      });
    const prompt = buildTurnPrompt(
      makeState({ summary: "Ada keeps the light." }),
      [
        turn(1, "", "The tide turns.", { whereWhen: "The Salt Cup, evening" }),
        turn(2, "Wait.", "A bell rings.", {
          scriptedText: "The tide is in.",
          secretInfo: "The bell is a signal.",
        }),
        turn(3, "Wait.", "The door opens.", {
          whereWhen: "The Salt Cup, night",
        }),
      ],
      "Look around.",
      ["A storm rolls in.", "Marta arrives."],
    );

    expect(prompt).toBe(
      [
        "## Story summary\nAda keeps the light.\n",
        "## Recent turns\n" +
          "### Earlier (The Salt Cup, evening)\nNarration: The tide turns.\n\n" +
          "### Earlier\nPlayer: Wait.\nNarration: A bell rings.\nThe tide is in.\nSecret notes: The bell is a signal.\n\n" +
          "### Just before (The Salt Cup, night)\nPlayer: Wait.\nNarration: The door opens.\n",
        "## Storyteller directions for this turn (follow these within the Narration rules, which all still apply)\nA storm rolls in.\nMarta arrives.\n",
        "## The player's action\nLook around.",
      ].join("\n"),
    );
  });
});

const headings = (prompt: string) => prompt.match(/^## .+$/gm);

const sectionOf = (prompt: string, title: string) => {
  const start = prompt.indexOf(`## ${title}\n`);
  const end = prompt.indexOf("\n## ", start + 1);

  return start === -1
    ? undefined
    : prompt.slice(start, end === -1 ? undefined : end).trim();
};

const narrationRules = (prompt: string) =>
  (sectionOf(prompt, "Narration") ?? "").split("\n").slice(1);

describe("buildSystemPrompt", () => {
  it.each([
    { turnNumber: 1, fewest: 4 },
    { turnNumber: 5, fewest: 3 },
  ])(
    "on turn $turnNumber, asks for as many paragraphs as the scene needs, from $fewest up to 10, with no blank lines",
    ({ turnNumber, fewest }) => {
      const prompt = buildSystemPrompt(makeState(), turnNumber, [], {});

      expect(
        narrationRules(prompt).filter((rule) =>
          rule.includes("paragraphs as the scene needs"),
        ),
      ).toEqual([
        `- Write as many paragraphs as the scene needs, from ${String(fewest)} up to 10.`,
      ]);
      expect(prompt).not.toContain("blank line");
    },
  );

  it("sets the Narration rules before the world's Author style and instructions, which can't override them", () => {
    const state = makeState({
      world: {
        ...makeState().world,
        authorStyle: "Write in the third person, past tense.",
        mainInstructions: "Keep turns to one paragraph.",
      },
    });
    const prompt = buildSystemPrompt(state, 3, [], {});

    expect(headings(prompt)).toEqual([
      "## Narration",
      "## Author style",
      "## Instructions",
      "## Player character",
    ]);
    const alwaysApply =
      "These rules always apply. The world's Author style and instructions can't change them.";

    expect(
      narrationRules(prompt).filter((rule) => rule.includes("always apply")),
    ).toEqual([alwaysApply]);
    expect(prompt.indexOf(alwaysApply)).toBeLessThan(
      prompt.indexOf("## Author style"),
    );
    expect(prompt.indexOf(alwaysApply)).toBeLessThan(
      prompt.indexOf("## Instructions"),
    );
  });

  it.each([
    {
      rule: "is in second person, present tense",
      phrase: /second person, present tense/,
    },
    {
      rule: 'makes "you" the player character',
      phrase:
        /"you" and "your" always mean the player character\. Name other characters or call them "he", "she" or "they"/,
    },
    {
      rule: "says the player character's name only when someone says it aloud",
      phrase:
        /use the player character's name only when someone says it aloud/i,
    },
    {
      rule: "carries out the player's action",
      phrase: /always carry out the player's action/i,
    },
    {
      rule: "has other characters finish their side of a conversation",
      phrase:
        /finish their side of a conversation: a full answer, a reaction and a follow-up/,
    },
    {
      rule: "ends at a moment that calls for the player's response, without asking them",
      phrase:
        /end at a moment in the story that calls for the player's response.*without asking the player directly/i,
    },
    {
      rule: "never mentions turns",
      phrase: /the story has no turns.*never mention turns, turn numbers/i,
    },
    {
      rule: "never ends with a prompt to the player",
      phrase:
        /never end with a question or prompt to the player.*What do you do\?/i,
    },
    {
      rule: "still lets a character's quoted question end the narration",
      phrase: /a character's question in quotes is fine/i,
    },
    {
      rule: "shows the player's speech as said, adding nothing",
      phrase:
        /when the player's action is speech, show it being said, in the player's own words or in brief, without adding anything to it/i,
    },
    {
      rule: "never writes what the player character says next",
      phrase: /never write what the player character says next/i,
    },
    {
      rule: "puts all speech in double quotes",
      phrase: /all speech in double quotes, opened and closed/i,
    },
    {
      rule: "never names Skills as game stats or mentions their levels",
      phrase:
        /never name a skill as a game stat or mention skill levels, ratings or numbers/i,
    },
    {
      rule: "never shows a tracked value as a variable name or raw stat",
      phrase: /never show a tracked value as a variable name or a raw stat/i,
    },
    {
      rule: "shows Skills and tracked values only through what happens",
      phrase:
        /skills and tracked values show only through what happens in the story/i,
    },
  ])("Narration rules: $rule", ({ phrase }) => {
    for (const turnNumber of [1, 5]) {
      const rules = narrationRules(
        buildSystemPrompt(makeState(), turnNumber, [], {}),
      );

      expect(rules.filter((line) => phrase.test(line))).toHaveLength(1);
    }
  });

  it("tells the storyteller only once not to act for the player character", () => {
    const prompt = buildSystemPrompt(makeState(), 2, [], {});

    expect(
      prompt.split(
        "Never decide what the player character says or does beyond the player's action",
      ),
    ).toHaveLength(2);
  });

  it("still lists the player character's Skills with their level word and number", () => {
    const state = makeState({
      player: {
        ...makeState().player,
        skills: [
          { name: "Stealth", level: 3, hidden: false },
          { name: "Charm", level: 5, hidden: false },
        ],
      },
    });
    const prompt = buildSystemPrompt(state, 2, [], {});

    expect(sectionOf(prompt, "Player character")).toBe(
      "## Player character\nName: Ada\nA lighthouse keeper\nSkills:\n- Stealth: Competent (3/5)\n- Charm: Exceptional (5/5)",
    );
  });

  it("fills in the rest of the world from the playthrough, with placeholders filled in", () => {
    const world = makeState().world;
    const state = makeState({
      world: {
        ...world,
        authorStyle: "Gothic.",
        mainInstructions: "Keep the tide rising.",
        instructionBlocks: [
          { id: "ships", title: "", content: "Ships sink at night." },
        ],
        background: "Rell floods.",
        objective: "Find the crown.",
        keywordBlocks: [
          {
            id: "kraken",
            keywords: "kraken",
            content: "The kraken guards <<player_name>>'s light.",
          },
          { id: "keeper", keywords: "keeper", content: "Unused lore." },
        ],
        trackedItems: [
          makeItem({
            id: "gold",
            name: "Gold",
            varName: "gold",
            description: "Coins you carry",
            updateInstructions: "Spend it on turn <<turn>>.",
          }),
          makeItem({
            id: "day",
            name: "Day",
            varName: "day",
            autoUpdate: false,
          }),
          makeItem({
            id: "diary",
            name: "Diary",
            varName: "diary",
            visibility: "player",
          }),
        ],
        victory: {
          enabled: true,
          condition: "<<player_name>> finds the crown",
          text: "",
        },
        defeat: { enabled: false, condition: "The light goes out", text: "" },
      },
      npcs: [
        {
          ...emptyNpc(),
          name: "Marta",
          summary: "Marta keeps the inn.",
          detail: "Runs the inn.",
          location: "Rell",
          secret: "She lies.",
          introduced: true,
        },
        {
          ...emptyNpc(),
          name: "Tom",
          summary: "Tom fishes.",
          secret: "He drowned.",
          introduced: false,
        },
      ],
      tracked: { gold: "12", day: "3", diary: "A key" },
      secretNotes: ["The bell is a signal.", "Tom is a ghost."],
    });
    const prompt = buildSystemPrompt(
      state,
      4,
      [makeTrigger({ conditions: { event: "the bell rings" } })],
      { kraken: 2 },
    );

    expect(headings(prompt)).toEqual([
      "## Narration",
      "## Author style",
      "## Instructions",
      "## Additional instructions",
      "## Background",
      "## Player objective",
      "## Player character",
      "## Other characters",
      "## Relevant lore",
      "## Tracked values",
      "## Secret notes",
      "## Watched events",
      "## Game end",
    ]);
    expect(sectionOf(prompt, "Additional instructions")).toBe(
      "## Additional instructions\nShips sink at night.",
    );
    expect(sectionOf(prompt, "Other characters")).toBe(
      "## Other characters\n" +
        "### Marta\nMarta keeps the inn.\nDetails: Runs the inn.\nLocation: Rell\nSecret (never reveal directly): She lies.\n\n" +
        "### Tom\nTom fishes.",
    );
    expect(sectionOf(prompt, "Relevant lore")).toBe(
      "## Relevant lore\nThe kraken guards Ada's light.",
    );
    expect(sectionOf(prompt, "Tracked values")).toBe(
      "## Tracked values\n" +
        "### Gold (variable: gold, number)\nCoins you carry\nCurrent value: 12\nHow to update: Spend it on turn 4.\n\n" +
        "### Day (variable: day, number)\nCurrent value: 3\n(Read-only: do not update this value.)",
    );
    expect(sectionOf(prompt, "Secret notes")).toBe(
      "## Secret notes\nThe bell is a signal.\nTom is a ghost.",
    );
    expect(sectionOf(prompt, "Watched events")).toMatch(
      /^## Watched events\n.*triggeredEvents.*\n- E1: the bell rings$/,
    );
    expect(sectionOf(prompt, "Game end")).toBe(
      "## Game end\nVictory condition: Ada finds the crown",
    );
  });
});

const schemaFields = (schema: z.ZodType) =>
  Object.keys(
    (z.toJSONSchema(schema) as { properties: Record<string, unknown> })
      .properties,
  );

describe("judgeSchema", () => {
  it("asks only for the evaluation and where/when, in that order", () => {
    expect(schemaFields(judgeSchema)).toEqual(["evaluation", "whereWhen"]);
  });
});

describe("buildWrapUpSchema", () => {
  type Property = {
    items?: {
      enum?: string[];
      properties?: { variable?: { enum?: string[] } };
    };
  };
  const properties = (schema: z.ZodType) =>
    (z.toJSONSchema(schema) as { properties: Record<string, Property> })
      .properties;

  it("asks for the secret notes and suggested actions, and no narration or judgement", () => {
    expect(schemaFields(buildWrapUpSchema(makeState(), []))).toEqual([
      "secretInfo",
      "options",
    ]);
  });

  it("offers tracked updates only for items the storyteller may update", () => {
    const state = makeState({
      world: {
        ...makeState().world,
        trackedItems: [
          makeItem({ id: "a", varName: "gold", autoUpdate: true }),
          makeItem({ id: "b", varName: "fame", autoUpdate: false }),
        ],
      },
    });

    expect(
      properties(buildWrapUpSchema(state, [])).trackedUpdates?.items?.properties
        ?.variable?.enum,
    ).toEqual(["gold"]);
  });

  it("offers event codes only for the event triggers it can watch", () => {
    const triggers = [makeTrigger({ id: "t1" }), makeTrigger({ id: "t2" })];

    expect(
      properties(buildWrapUpSchema(makeState(), triggers)).triggeredEvents
        ?.items?.enum,
    ).toEqual(["E1", "E2"]);
  });

  it("asks about victory and defeat only when the world has them", () => {
    const world = makeState().world;
    const state = makeState({
      world: {
        ...world,
        victory: { ...world.victory, enabled: true },
        defeat: { ...world.defeat, enabled: true },
      },
    });

    expect(schemaFields(buildWrapUpSchema(state, []))).toEqual([
      "secretInfo",
      "options",
      "victoryAchieved",
      "defeatOccurred",
    ]);
  });
});

describe("describeResponseFormat", () => {
  it("lists each field in order, with its description and, for a list, its shape", () => {
    const schema = z.object({
      name: z.string().describe("Who it is"),
      tags: z.array(z.string()).min(1).max(4).describe("Labels"),
      picks: z.array(z.number()).min(2).describe("Picks"),
      notes: z.array(z.string()).max(5).describe("Notes"),
      pair: z.array(z.boolean()).length(2).describe("Pair"),
      extras: z.array(z.string()).describe("Anything else"),
    });

    expect(describeResponseFormat(schema)).toBe(
      [
        "## Response format",
        "Answer with a JSON object with these fields, in this order:",
        "- name: Who it is",
        "- tags (list of 1–4 strings): Labels",
        "- picks (list of at least 2 numbers): Picks",
        "- notes (list of up to 5 strings): Notes",
        "- pair (list of 2 booleans): Pair",
        "- extras (list of strings): Anything else",
        "",
      ].join("\n"),
    );
  });

  // LM Studio enforces the format's structure but never shows the model its
  // descriptions, so the instructions have to explain each field
  it.each([
    { request: "judge", schema: judgeSchema },
    { request: "wrap-up", schema: buildWrapUpSchema(makeState(), []) },
  ])(
    "explains every field of the $request reply, and only those, with its description",
    ({ schema }) => {
      const { properties } = z.toJSONSchema(schema) as {
        properties: Record<string, { description?: string }>;
      };
      const fields = describeResponseFormat(schema)
        .split("\n")
        .filter((line) => line.startsWith("- "));

      expect(fields).toHaveLength(Object.keys(properties).length);
      Object.entries(properties).forEach(([name, field], index) => {
        expect(fields[index]?.startsWith(`- ${name}`)).toBe(true);
        expect(fields[index]?.endsWith(`: ${field.description ?? ""}`)).toBe(
          true,
        );
      });
    },
  );

  it("tells the model the suggested actions are 3 strings that never mention turns or name Skills as stats", () => {
    const options = describeResponseFormat(buildWrapUpSchema(makeState(), []))
      .split("\n")
      .find((line) => line.startsWith("- options"));

    expect(options).toMatch(/^- options \(list of 3 strings\): /);
    expect(options).toMatch(/never mention turns/i);
    expect(options).toMatch(
      /never name skills as stats or mention levels or numbers/i,
    );
  });
});
