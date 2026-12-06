import type { GameState } from "@shared/game";
import type { TrackedItem, Trigger } from "@shared/world";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeItem, makeState, makeTrigger } from "./test-state";
import { runTriggers } from "./triggers";

const gold = makeItem({ id: "gold", varName: "gold", initialValue: "0" });
const diary = makeItem({ id: "diary", varName: "diary", type: "text" });

const stateWith = (
  triggers: Trigger[],
  overrides: Partial<GameState> = {},
  trackedItems: TrackedItem[] = [gold, diary],
) => {
  const base = makeState(overrides);

  return { ...base, world: { ...base.world, triggers, trackedItems } };
};

const context = {
  turnNumber: 1,
  aiEvents: new Set<string>(),
  isStartOfGame: false,
};

const firedIds = (state: GameState, ctx = context) =>
  runTriggers(state, ctx).fired.map(({ id }) => id);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("runTriggers conditions", () => {
  it("fires an unconditional trigger once", () => {
    const state = stateWith([makeTrigger({ id: "t" })]);
    const first = runTriggers(state, context);

    expect(first.fired.map(({ id }) => id)).toEqual(["t"]);
    expect(first.state.firedTriggers).toEqual({ t: 1 });
    expect(firedIds(first.state)).toEqual([]);
  });

  it("fires a repeatable trigger again and counts it", () => {
    const state = stateWith([
      makeTrigger({ id: "t", canTriggerMoreThanOnce: true }),
    ]);
    const second = runTriggers(runTriggers(state, context).state, context);

    expect(second.fired.map(({ id }) => id)).toEqual(["t"]);
    expect(second.state.firedTriggers).toEqual({ t: 2 });
  });

  it("keeps start-of-game triggers to the start of the game", () => {
    const state = stateWith([
      makeTrigger({ id: "start", triggerOnStartOfGame: true }),
      makeTrigger({ id: "later" }),
    ]);

    expect(firedIds(state, { ...context, isStartOfGame: true })).toEqual([
      "start",
    ]);
    expect(firedIds(state)).toEqual(["later"]);
  });

  it("needs the storyteller to report an event trigger", () => {
    const state = stateWith([
      makeTrigger({ id: "enter", conditions: { event: "enters the cave" } }),
    ]);

    expect(firedIds(state)).toEqual([]);
    expect(
      firedIds(state, { ...context, aiEvents: new Set(["enter"]) }),
    ).toEqual(["enter"]);
  });

  it("waits for the minimum turn", () => {
    const state = stateWith([
      makeTrigger({ id: "t", conditions: { minTurn: 3 } }),
    ]);

    expect(firedIds(state, { ...context, turnNumber: 2 })).toEqual([]);
    expect(firedIds(state, { ...context, turnNumber: 3 })).toEqual(["t"]);
  });

  it("limits a trigger to the listed characters", () => {
    const trigger = makeTrigger({
      id: "t",
      conditions: { characterIds: ["mage"] },
    });
    const hero = stateWith([trigger]);
    const mage = stateWith([trigger], {
      player: { ...hero.player, characterId: "mage" },
    });

    expect(firedIds(hero)).toEqual([]);
    expect(firedIds(mage)).toEqual(["t"]);
  });

  it.each([
    ["at_least", "10", "10", true],
    ["at_least", "9", "10", false],
    ["at_most", "10", "10", true],
    ["at_most", "11", "10", false],
    ["is_exactly", "10.0", "10", true],
    ["is_exactly", "10.5", "10", false],
  ] as const)(
    "compares numbers with %s (%s vs %s)",
    (op, current, value, met) => {
      const state = stateWith(
        [
          makeTrigger({
            id: "t",
            conditions: { trackedItems: [{ itemId: "gold", op, value }] },
          }),
        ],
        { tracked: { gold: current } },
      );

      expect(firedIds(state)).toEqual(met ? ["t"] : []);
    },
  );

  it.each([
    ["is_exactly", " Found The Key ", "found the key", true],
    ["is_exactly", "Found the key twice", "found the key", false],
    ["contains", "Found the KEY", "key", true],
    ["contains", "Found the map", "key", false],
    ["not_contains", "Found the map", "key", true],
    ["not_contains", "Found the KEY", "key", false],
  ] as const)("compares text with %s (%j vs %j)", (op, current, value, met) => {
    const state = stateWith(
      [
        makeTrigger({
          id: "t",
          conditions: { trackedItems: [{ itemId: "diary", op, value }] },
        }),
      ],
      { tracked: { diary: current } },
    );

    expect(firedIds(state)).toEqual(met ? ["t"] : []);
  });

  it("combines tracked conditions with and/or", () => {
    const trackedItems = [
      { itemId: "gold", op: "at_least", value: "5" },
      { itemId: "diary", op: "contains", value: "key" },
    ] as const;
    const and = makeTrigger({
      id: "and",
      conditions: { trackedItems: [...trackedItems] },
    });
    const or = makeTrigger({
      id: "or",
      conditions: { trackedItems: [...trackedItems], trackedItemsMode: "or" },
    });

    expect(firedIds(stateWith([and, or], { tracked: { gold: "5" } }))).toEqual([
      "or",
    ]);
  });

  it("treats a condition on a deleted tracked item as unmet", () => {
    const state = stateWith([
      makeTrigger({
        id: "t",
        conditions: {
          trackedItems: [{ itemId: "gone", op: "at_most", value: "0" }],
        },
      }),
    ]);

    expect(firedIds(state)).toEqual([]);
  });

  it("checks prerequisites and blockers, including triggers fired earlier this turn", () => {
    const state = stateWith([
      makeTrigger({ id: "intro" }),
      makeTrigger({ id: "after", conditions: { prerequisites: ["intro"] } }),
      makeTrigger({ id: "instead", conditions: { blockers: ["intro"] } }),
    ]);

    expect(firedIds(state)).toEqual(["intro", "after"]);
  });

  it("rolls the random chance", () => {
    const state = stateWith([
      makeTrigger({ id: "t", conditions: { randomChance: 30 } }),
    ]);
    const random = vi.spyOn(Math, "random");

    random.mockReturnValue(0.29);
    expect(firedIds(state)).toEqual(["t"]);

    random.mockReturnValue(0.3);
    expect(firedIds(state)).toEqual([]);
  });
});

describe("runTriggers effects", () => {
  it.each([
    ["set", "7", "7"],
    ["add", "2.5", "12.5"],
    ["subtract", "15", "-5"],
  ] as const)("%ss a number", (action, value, expected) => {
    const state = stateWith(
      [
        makeTrigger({
          effects: { setTrackedItems: [{ itemId: "gold", action, value }] },
        }),
      ],
      { tracked: { gold: "10" } },
    );

    expect(runTriggers(state, context).state.tracked.gold).toBe(expected);
  });

  it("appends and removes text", () => {
    const add = makeTrigger({
      effects: {
        setTrackedItems: [{ itemId: "diary", action: "add", value: "a key" }],
      },
    });
    const remove = makeTrigger({
      effects: {
        setTrackedItems: [
          { itemId: "diary", action: "subtract", value: "a map" },
        ],
      },
    });
    const result = runTriggers(
      stateWith([add, remove], { tracked: { diary: "a map" } }),
      context,
    );

    expect(result.state.tracked.diary).toBe("a key");
  });

  it("applies several changes to the same item in order", () => {
    const state = stateWith(
      [
        makeTrigger({
          effects: {
            setTrackedItems: [
              { itemId: "gold", action: "set", value: "1" },
              { itemId: "gold", action: "add", value: "2" },
            ],
          },
        }),
      ],
      { tracked: { gold: "10" } },
    );

    expect(runTriggers(state, context).state.tracked.gold).toBe("3");
  });

  it("rewrites the world and queues text with placeholders filled in", () => {
    const state = stateWith(
      [
        makeTrigger({
          name: "Storm",
          effects: {
            scriptedText: "Thunder rolls over <<player_name>>.",
            giveGuidance: "Turn <<turn>>: make it rain.",
            addSecretInfo: "<<$gold>> gold is cursed.",
            changeBackground: "A drowned coast",
            changeInstructions: "Keep the lights off.",
            changeAuthorStyle: "Terse and cold.",
            changeObjective: "Survive the night",
            instructionBlock: { id: "storm", content: "It is storming." },
          },
        }),
      ],
      { tracked: { gold: "3" } },
    );
    const result = runTriggers(state, { ...context, turnNumber: 6 });

    expect(result.scriptedText).toEqual(["Thunder rolls over Ada."]);
    expect(result.state.pendingGuidance).toEqual(["Turn 6: make it rain."]);
    expect(result.state.secretNotes).toEqual(["3 gold is cursed."]);
    expect(result.state.world).toMatchObject({
      background: "A drowned coast",
      mainInstructions: "Keep the lights off.",
      authorStyle: "Terse and cold.",
      objective: "Survive the night",
    });
    expect(result.state.world.instructionBlocks).toEqual([
      { id: "storm", title: "Storm", content: "It is storming." },
    ]);
  });

  it("ignores a change to a deleted tracked item", () => {
    const state = stateWith(
      [
        makeTrigger({
          effects: {
            setTrackedItems: [
              { itemId: "gone", action: "set", value: "1" },
              { itemId: "gold", action: "add", value: "1" },
            ],
          },
        }),
      ],
      { tracked: { gold: "10" } },
    );

    expect(runTriggers(state, context).state.tracked).toEqual({ gold: "11" });
  });

  it("updates an existing instruction block instead of adding another", () => {
    const base = stateWith([
      makeTrigger({
        effects: { instructionBlock: { id: "storm", content: "Calm now." } },
      }),
    ]);
    const state = {
      ...base,
      world: {
        ...base.world,
        instructionBlocks: [
          { id: "storm", title: "Weather", content: "Rain." },
        ],
      },
    };

    expect(runTriggers(state, context).state.world.instructionBlocks).toEqual([
      { id: "storm", title: "Weather", content: "Calm now." },
    ]);
  });

  it("ends the game and stops evaluating later triggers", () => {
    const state = stateWith([
      makeTrigger({ id: "win", effects: { endsGame: "victory" } }),
      makeTrigger({ id: "after" }),
    ]);
    const result = runTriggers(state, context);

    expect(result.state.status).toBe("victory");
    expect(result.fired.map(({ id }) => id)).toEqual(["win"]);
  });

  it("does not change the state it was given", () => {
    const state = stateWith(
      [
        makeTrigger({
          effects: {
            setTrackedItems: [{ itemId: "gold", action: "add", value: "1" }],
            giveGuidance: "Hurry",
          },
        }),
      ],
      { tracked: { gold: "1" } },
    );
    const snapshot = structuredClone(state);

    runTriggers(state, context);

    expect(state).toEqual(snapshot);
  });
});
