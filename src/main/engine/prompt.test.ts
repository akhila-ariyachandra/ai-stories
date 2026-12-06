import { describe, expect, it } from "vitest";
import {
  aiUpdatableItems,
  buildTurnPrompt,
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
});
