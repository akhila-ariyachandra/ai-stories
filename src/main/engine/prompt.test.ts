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

  it("respects the minimum turn, characters, prerequisites and blockers", () => {
    expect(
      watchable(makeTrigger({ conditions: { ...event, minTurn: 5 } }), {}, 4),
    ).toEqual([]);
    expect(
      watchable(makeTrigger({ conditions: { ...event, characterIds: ["x"] } })),
    ).toEqual([]);
    expect(
      watchable(
        makeTrigger({ conditions: { ...event, prerequisites: ["intro"] } }),
      ),
    ).toEqual([]);
    expect(
      watchable(
        makeTrigger({ conditions: { ...event, blockers: ["intro"] } }),
        {
          firedTriggers: { intro: 1 },
        },
      ),
    ).toEqual([]);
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
  it("gives the player's action", () => {
    expect(buildTurnPrompt(makeState(), [], "Look around.", [])).toContain(
      "## The player's action\nLook around.",
    );
  });

  it("asks the storyteller to begin the story from the background when there is no action", () => {
    const prompt = buildTurnPrompt(makeState(), [], "  ", []);

    expect(prompt).not.toContain("The player's action");
    expect(prompt).toContain(
      "## Begin the story\nThe player has not acted yet. Open the story from the background.",
    );
  });

  it("labels each recent turn's narration as Narration", () => {
    const prompt = buildTurnPrompt(
      makeState(),
      [makeTurn({ outcome: "You strike a match." })],
      "Look around.",
      [],
    );

    expect(prompt).toContain("Narration: You strike a match.");
    expect(prompt).not.toContain("Story: ");
  });

  it("heads recent turns Earlier and Just before, oldest first, with no turn numbers", () => {
    const state = makeState();
    const turn = (turnNumber: number, outcome: string, whereWhen: string) =>
      makeTurn({
        id: `t${String(turnNumber)}`,
        turnNumber,
        playerAction: "Wait.",
        whereWhen,
        outcome,
      });
    const prompt = buildTurnPrompt(
      state,
      [
        turn(2, "The tide turns.", "The Salt Cup, evening"),
        turn(3, "A bell rings.", ""),
        turn(4, "The door opens.", "The Salt Cup, night"),
      ],
      "Look around.",
      [],
    );

    expect(prompt).toContain(
      "### Earlier (The Salt Cup, evening)\nPlayer: Wait.\nNarration: The tide turns.\n\n" +
        "### Earlier\nPlayer: Wait.\nNarration: A bell rings.\n\n" +
        "### Just before (The Salt Cup, night)\nPlayer: Wait.\nNarration: The door opens.",
    );
    expect(prompt).not.toMatch(/turn \d/i);
  });

  it("keeps the narration rules in force over the storyteller directions", () => {
    const prompt = buildTurnPrompt(makeState(), [], "Look around.", [
      "A storm rolls in.",
    ]);

    expect(prompt).toContain("A storm rolls in.");
    expect(prompt).toMatch(
      /follow these within the Narration rules, which all still apply/,
    );
  });
});

describe("buildSystemPrompt", () => {
  it("asks for as many paragraphs as the scene needs, from 4 up to 10, on the opening turn", () => {
    const prompt = buildSystemPrompt(makeState(), 1, [], {});

    expect(prompt).toContain(
      "Write as many paragraphs as the scene needs, from 4 up to 10.",
    );
    expect(prompt).toContain("second person");
    expect(prompt).toContain("present tense");
  });

  it("asks for as many paragraphs as the scene needs, from 3 up to 10, on later turns", () => {
    const prompt = buildSystemPrompt(makeState(), 5, [], {});

    expect(prompt).toContain(
      "Write as many paragraphs as the scene needs, from 3 up to 10.",
    );
  });

  it("gives no fixed paragraph range and asks for no blank lines", () => {
    for (const turnNumber of [1, 5]) {
      const prompt = buildSystemPrompt(makeState(), turnNumber, [], {});

      expect(prompt).not.toMatch(/\d–\d paragraphs/);
      expect(prompt).not.toContain("blank line");
    }
  });

  it("sets the narration rules before the world's Author style and instructions, which can't override them", () => {
    const state = makeState({
      world: {
        ...makeState().world,
        authorStyle: "Write in the third person, past tense.",
        mainInstructions: "Keep turns to one paragraph.",
      },
    });
    const prompt = buildSystemPrompt(state, 3, [], {});
    const narration = prompt.indexOf("## Narration");

    expect(narration).toBeGreaterThan(-1);
    expect(narration).toBeLessThan(prompt.indexOf("## Author style"));
    expect(narration).toBeLessThan(prompt.indexOf("## Instructions"));
    expect(prompt).toMatch(/Author style and instructions can't change/);
  });

  it('makes "you" the player character and keeps their name out of the narration', () => {
    const prompt = buildSystemPrompt(makeState(), 2, [], {});

    expect(prompt).toContain(
      'In the narration, "you" and "your" always mean the player character',
    );
    expect(prompt).toContain('"he", "she" or "they"');
    expect(prompt).toContain("only when someone says it aloud");
  });

  it.each([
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
      const prompt = buildSystemPrompt(makeState(), turnNumber, [], {});
      const start = prompt.indexOf("## Narration");
      const narration = prompt.slice(start, prompt.indexOf("\n## ", start));

      expect(narration).toMatch(phrase);
    }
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

    expect(prompt).toContain(
      "Skills:\n- Stealth: Competent (3/5)\n- Charm: Exceptional (5/5)",
    );
  });

  it("tells the storyteller only once not to act for the player character", () => {
    const prompt = buildSystemPrompt(makeState(), 2, [], {});

    expect(
      prompt.split(
        "Never decide what the player character says or does beyond the player's action",
      ),
    ).toHaveLength(2);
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
  // LM Studio enforces the format's structure but never shows the model its
  // descriptions, so the instructions have to explain each field
  it.each([
    { request: "judge", schema: judgeSchema },
    { request: "wrap-up", schema: buildWrapUpSchema(makeState(), []) },
  ])(
    "explains every field of the $request reply, with its description",
    ({ schema }) => {
      const { properties } = z.toJSONSchema(schema) as {
        properties: Record<string, { description?: string }>;
      };
      const text = describeResponseFormat(schema);

      expect(text).toContain("## Response format");

      for (const [name, field] of Object.entries(properties)) {
        expect(text).toMatch(new RegExp(`^- ${name}[ :]`, "m"));
        expect(text).toContain(`: ${field.description ?? ""}`);
      }
    },
  );

  it("describes only its own reply's fields", () => {
    const text = describeResponseFormat(judgeSchema);

    expect(text).not.toContain("options");
    expect(text).not.toContain("narration");
  });

  it("tells the model the suggested actions never mention turns", () => {
    const text = describeResponseFormat(buildWrapUpSchema(makeState(), []));
    const options = text
      .split("\n")
      .find((line) => line.startsWith("- options"));

    expect(options).toMatch(/never mention turns/i);
  });

  it("tells the model the suggested actions never name Skills as stats or mention levels or numbers", () => {
    const text = describeResponseFormat(buildWrapUpSchema(makeState(), []));
    const options = text
      .split("\n")
      .find((line) => line.startsWith("- options"));

    expect(options).toMatch(
      /never name skills as stats or mention levels or numbers/i,
    );
  });

  it("tells the model the suggested actions are a list of 3 strings", () => {
    const text = describeResponseFormat(buildWrapUpSchema(makeState(), []));

    expect(text).toContain("- options (list of 3 strings): ");
  });
});
