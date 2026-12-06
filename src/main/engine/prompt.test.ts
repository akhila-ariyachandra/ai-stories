import type { TurnRecord } from "@shared/game";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  aiUpdatableItems,
  buildSystemPrompt,
  buildTurnPrompt,
  buildTurnSchema,
  describeResponseFormat,
  joinNarration,
  mentions,
  splitList,
  substitute,
  updateKeywordBlocks,
  watchableEventTriggers,
} from "./prompt";
import { makeItem, makeState, makeTrigger } from "./test-state";

describe("splitList", () => {
  it("trims entries and drops blanks", () => {
    expect(splitList(" storm, , lighthouse ,keeper,")).toEqual([
      "storm",
      "lighthouse",
      "keeper",
    ]);
  });
});

describe("joinNarration", () => {
  it("joins the paragraphs with a blank line", () => {
    expect(
      joinNarration(["You wake.", "The lamp is out.", "Something knocks."]),
    ).toBe("You wake.\n\nThe lamp is out.\n\nSomething knocks.");
  });

  it("drops empty and whitespace-only paragraphs", () => {
    expect(joinNarration(["You wake.", "", "  \n", "The lamp is out."])).toBe(
      "You wake.\n\nThe lamp is out.",
    );
  });

  it("turns a partial list, still being written, into the narration so far", () => {
    expect(joinNarration(undefined)).toBe("");
    expect(joinNarration(["You wake.", undefined, "The la"])).toBe(
      "You wake.\n\nThe la",
    );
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
    const state = makeState();
    const turn: TurnRecord = {
      id: "t1",
      gameId: "g1",
      turnNumber: 1,
      playerAction: "Light the lamp.",
      guidance: "",
      evaluation: "",
      whereWhen: "",
      outcome: "You strike a match.",
      secretInfo: "",
      scriptedText: "",
      options: [],
      trackedChanges: [],
      firedTriggers: [],
      stateAfter: state,
      createdAt: 0,
    };
    const prompt = buildTurnPrompt(state, [turn], "Look around.", []);

    expect(prompt).toContain("Narration: You strike a match.");
    expect(prompt).not.toContain("Story: ");
  });

  it("keeps the narration rules in force over the storyteller directions", () => {
    const prompt = buildTurnPrompt(makeState(), [], "Look around.", [
      "A storm rolls in.",
    ]);

    expect(prompt).toContain("A storm rolls in.");
    expect(prompt).toMatch(
      /follow these within the narration rules: point of view and length still apply/,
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
      rule: "ends the turn on the player's move",
      phrase: /clearly the player's move/,
    },
    {
      rule: "never writes the player character's reply",
      phrase: /never write the player character's words or reply/i,
    },
    {
      rule: "puts all speech in double quotes",
      phrase: /all speech in double quotes, opened and closed/i,
    },
  ])("Narration rules: $rule", ({ phrase }) => {
    for (const turnNumber of [1, 5]) {
      const prompt = buildSystemPrompt(makeState(), turnNumber, [], {});
      const start = prompt.indexOf("## Narration");
      const narration = prompt.slice(start, prompt.indexOf("\n## ", start));

      expect(narration).toMatch(phrase);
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
});

describe("buildTurnSchema", () => {
  type NarrationField = {
    type?: string;
    minItems?: number;
    maxItems?: number;
    description?: string;
    items?: { type?: string };
  };

  const narrationField = (turnNumber: number): NarrationField => {
    const schema = z.toJSONSchema(
      buildTurnSchema(makeState(), turnNumber, []),
    ) as { properties: Record<string, NarrationField> };

    return schema.properties.narration ?? {};
  };

  it.each([
    { turn: "the opening turn", turnNumber: 1, minItems: 4 },
    { turn: "later turns", turnNumber: 4, minItems: 3 },
  ])(
    "asks for a list of $minItems to 10 paragraphs on $turn",
    ({ turnNumber, minItems }) => {
      const field = narrationField(turnNumber);

      expect(field.type).toBe("array");
      expect(field.items?.type).toBe("string");
      expect(field.minItems).toBe(minItems);
      expect(field.maxItems).toBe(10);
    },
  );

  it("describes each item as one paragraph in second person, present tense", () => {
    const { description = "" } = narrationField(4);

    expect(description).toContain("one paragraph");
    expect(description).toContain("second person");
    expect(description).toContain("present tense");
    expect(description).not.toContain("blank line");
  });
});

describe("describeResponseFormat", () => {
  // LM Studio enforces the format's structure but never shows the model its
  // descriptions, so the instructions have to explain each field
  it("explains every field of the response format, with its description", () => {
    const schema = buildTurnSchema(makeState(), 2, []);
    const { properties } = z.toJSONSchema(schema) as {
      properties: Record<string, { description?: string }>;
    };
    const text = describeResponseFormat(schema);

    expect(text).toContain("## Response format");
    expect(Object.keys(properties)).toContain("narration");

    for (const [name, field] of Object.entries(properties)) {
      expect(text).toMatch(new RegExp(`^- ${name}[ :]`, "m"));
      expect(text).toContain(`: ${field.description ?? ""}`);
    }
  });

  it.each([
    { turn: "the opening turn", turnNumber: 1, shape: "list of 4–10 strings" },
    { turn: "later turns", turnNumber: 2, shape: "list of 3–10 strings" },
  ])(
    "tells the model the narration is a $shape on $turn",
    ({ turnNumber, shape }) => {
      const text = describeResponseFormat(
        buildTurnSchema(makeState(), turnNumber, []),
      );

      expect(text).toContain(`- narration (${shape}): `);
    },
  );
});
