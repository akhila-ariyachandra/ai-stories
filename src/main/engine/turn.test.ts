import { DEFAULT_SETTINGS, type TurnProgress } from "@shared/game";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  finishReason,
  type ModelRequest,
  promptText,
  usage,
} from "../test-model";
import {
  buildWrapUpSchema,
  describeResponseFormat,
  judgeSchema,
} from "./prompt";
import { makeItem, makeState, makeTrigger } from "./test-state";
import { playTurn } from "./turn";

// The storyteller, replaced by the AI SDK's mock model. Each request gets the
// next scripted reply, and every request is recorded in order.
const storyteller = vi.hoisted(() => ({
  replies: [] as (string | Error)[],
  requests: [] as ModelRequest[],
}));

const nextReply = (options: ModelRequest): string => {
  storyteller.requests.push(options);
  const reply = storyteller.replies[storyteller.requests.length - 1];

  if (reply === undefined) {
    throw new Error("The storyteller got an unexpected request");
  }
  if (reply instanceof Error) {
    throw reply;
  }

  return reply;
};

vi.mock("../llm", () => ({
  getStoryModel: () =>
    new MockLanguageModelV4({
      doGenerate: (options) =>
        Promise.resolve({
          content: [{ type: "text", text: nextReply(options) }],
          finishReason,
          usage,
          warnings: [],
        }),
      doStream: (options) => {
        // Streamed a line at a time, as the model writes it
        const lines = nextReply(options).split(/(?<=\n)/);

        return Promise.resolve({
          // No delays, so the stream never waits on a real timer
          stream: simulateReadableStream({
            initialDelayInMs: null,
            chunkDelayInMs: null,
            chunks: [
              { type: "stream-start" as const, warnings: [] },
              { type: "text-start" as const, id: "text" },
              ...lines.map((delta) => ({
                type: "text-delta" as const,
                id: "text",
                delta,
              })),
              { type: "text-end" as const, id: "text" },
              { type: "finish" as const, finishReason, usage },
            ],
          }),
        });
      },
    }),
}));

const judgement = {
  evaluation: "Marta knows something. SUCCESS",
  whereWhen: "The Gull tavern, night",
};
// The narration as the model writes it, label, stray spaces and all
const narration = [
  "Narration: You lean on the bar and ask Marta about your brother.",
  "",
  '"Well," she says, wiping a glass, "he left at dawn."  ',
  '"Where to?" she asks herself, then answers: "The lighthouse."',
  "",
].join("\n");
// The narration as saved: one paragraph per line, a blank line between
const expectedNarration =
  "You lean on the bar and ask Marta about your brother.\n\n" +
  '"Well," she says, wiping a glass, "he left at dawn."\n\n' +
  '"Where to?" she asks herself, then answers: "The lighthouse."';
const wrapUp = {
  secretInfo: "Marta is lying about the dawn.",
  options: ["You press her.", "You pay for a drink.", "You leave."],
};

const takeTurn = (overrides: Partial<Parameters<typeof playTurn>[0]> = {}) =>
  playTurn({
    state: makeState(),
    recentTurns: [],
    turnNumber: 2,
    action: "Ask Marta about my brother.",
    guidance: "",
    settings: { ...DEFAULT_SETTINGS, model: "storyteller", temperature: 0.7 },
    onProgress: () => undefined,
    ...overrides,
  });

// What kind of reply a request asks for: the fields of a JSON reply, or text
const replyFormat = ({ responseFormat }: ModelRequest) =>
  responseFormat?.type === "json"
    ? Object.keys(
        (responseFormat.schema as { properties?: object } | undefined)
          ?.properties ?? {},
      )
    : "text";

beforeEach(() => {
  storyteller.requests = [];
  storyteller.replies = [
    JSON.stringify(judgement),
    narration,
    JSON.stringify(wrapUp),
  ];
});

describe("playTurn", () => {
  it("judges the action, narrates the turn, then wraps it up", async () => {
    await takeTurn();

    expect(storyteller.requests.map(replyFormat)).toEqual([
      ["evaluation", "whereWhen"],
      "text",
      ["secretInfo", "options"],
    ]);
  });

  it("gives the narrate request the judgement, and the wrap-up request the narration", async () => {
    await takeTurn();
    const [judge, narrate, wrap] = storyteller.requests.map(promptText);

    expect(judge).not.toContain(judgement.evaluation);
    expect(narrate).toContain(judgement.evaluation);
    expect(narrate).toContain(judgement.whereWhen);
    expect(wrap).toContain(expectedNarration);
  });

  it("tells the narrate request to write only the story", async () => {
    await takeTurn();
    const narrate = promptText(storyteller.requests[1]);

    expect(narrate).toMatch(/write only the story/i);
    expect(narrate).toMatch(/no headings, labels/i);
  });

  it("describes only each structured request's own reply format, and none for the narration", async () => {
    await takeTurn();
    const [judge, narrate, wrap] = storyteller.requests.map(promptText);
    const judgeFormat = describeResponseFormat(judgeSchema);
    const wrapUpFormat = describeResponseFormat(
      buildWrapUpSchema(makeState(), []),
    );

    expect(judge).toContain(judgeFormat);
    expect(judge).not.toContain(wrapUpFormat);
    expect(narrate).not.toContain("## Response format");
    expect(wrap).toContain(wrapUpFormat);
    expect(wrap).not.toContain(judgeFormat);
  });

  it("gives all three requests the same instructions and history, at the temperature setting", async () => {
    const earlier = {
      ...(await takeTurn()).turn,
      id: "t1",
      gameId: "g1",
      stateAfter: makeState(),
      createdAt: 0,
    };
    storyteller.requests = [];

    await takeTurn({ recentTurns: [earlier], turnNumber: 3 });
    const [judge, narrate, wrap] = storyteller.requests;

    for (const request of [narrate, wrap]) {
      expect(request?.prompt[0]).toEqual(judge?.prompt[0]);
      expect(promptText(request)).toContain(`Narration: ${earlier.outcome}`);
    }
    expect(judge?.prompt[0]?.role).toBe("system");
    expect(storyteller.requests.map((request) => request.temperature)).toEqual([
      0.7, 0.7, 0.7,
    ]);
  });

  it("reports the evaluation and where/when, then the narration paragraph by paragraph", async () => {
    const progress: Omit<TurnProgress, "gameId">[] = [];

    await takeTurn({ onProgress: (update) => progress.push(update) });

    const outcomes = progress
      .slice(1)
      .map(({ outcome }) => outcome)
      .filter((outcome, index, all) => outcome !== all[index - 1]);

    expect(progress[0]).toEqual(judgement);
    expect(outcomes).toEqual([
      "You lean on the bar and ask Marta about your brother.",
      'You lean on the bar and ask Marta about your brother.\n\n"Well," she says, wiping a glass, "he left at dawn."',
      expectedNarration,
    ]);
    expect(progress.at(-2)).toEqual({
      ...judgement,
      outcome: expectedNarration,
    });
  });

  it("reports the finishing phase after the narration, once the wrap-up request starts", async () => {
    const progress: Omit<TurnProgress, "gameId">[] = [];
    const requestsSoFar: number[] = [];

    await takeTurn({
      onProgress: (update) => {
        progress.push(update);
        requestsSoFar.push(storyteller.requests.length);
      },
    });

    expect(progress.filter((update) => update.finishing)).toEqual([
      { ...judgement, outcome: expectedNarration, finishing: true },
    ]);
    expect(progress.at(-1)?.finishing).toBe(true);
    // Reported before the wrap-up request is answered
    expect(requestsSoFar.at(-1)).toBe(2);
  });

  it("returns the turn with its narration, speech kept whole, suggested actions and secret notes", async () => {
    const { turn } = await takeTurn({ guidance: "Make Marta nervous." });

    expect(turn).toEqual({
      turnNumber: 2,
      playerAction: "Ask Marta about my brother.",
      guidance: "Make Marta nervous.",
      evaluation: judgement.evaluation,
      whereWhen: judgement.whereWhen,
      outcome: expectedNarration,
      secretInfo: wrapUp.secretInfo,
      scriptedText: "",
      options: wrapUp.options,
      trackedChanges: [],
      firedTriggers: [],
    });
  });

  it("fails without wrapping up when the model writes no narration", async () => {
    storyteller.replies[1] = "## Narration\n\n  \n";

    await expect(takeTurn()).rejects.toThrow("The model wrote no narration");
    expect(storyteller.requests).toHaveLength(2);
  });

  describe("when the storyteller writes a section after the story", () => {
    const section = "**Character thoughts:**\nMarta fears the keeper.";

    beforeEach(() => {
      storyteller.replies[1] = `${narration}\n${section}\n`;
    });

    it("saves only the story as the narration", async () => {
      const { turn } = await takeTurn();

      expect(turn.outcome).toBe(expectedNarration);
    });

    it("adds the section to the turn's secret notes, after the wrap-up's", async () => {
      const { turn } = await takeTurn();

      expect(turn.secretInfo).toBe(`${wrapUp.secretInfo}\n\n${section}`);
    });

    it("never reports the section while narrating", async () => {
      const progress: Omit<TurnProgress, "gameId">[] = [];

      await takeTurn({ onProgress: (update) => progress.push(update) });

      for (const update of progress) {
        expect(expectedNarration.startsWith(update.outcome ?? "")).toBe(true);
      }
    });

    it("gives the wrap-up request only the story", async () => {
      await takeTurn();
      const wrap = promptText(storyteller.requests[2]);

      expect(wrap).toContain(expectedNarration);
      expect(wrap).not.toContain("Marta fears the keeper.");
    });

    it("fails the turn when the narration is only a section", async () => {
      storyteller.replies[1] = "Secret notes: Marta is lying.\n";

      await expect(takeTurn()).rejects.toThrow("The model wrote no narration");
      expect(storyteller.requests).toHaveLength(2);
    });
  });

  it("applies the wrap-up's tracked changes, events and victory", async () => {
    const world = makeState().world;
    const state = makeState({
      world: {
        ...world,
        trackedItems: [
          makeItem({
            id: "gold",
            name: "Gold",
            varName: "gold",
            type: "number",
          }),
        ],
        triggers: [
          makeTrigger({
            id: "lie",
            name: "Marta lies",
            conditions: { event: "Marta lies to the player" },
          }),
        ],
        victory: { ...world.victory, enabled: true, text: "You found him." },
      },
      tracked: { gold: "10" },
    });
    storyteller.replies[2] = JSON.stringify({
      ...wrapUp,
      trackedUpdates: [{ variable: "gold", value: "8 coins" }],
      triggeredEvents: ["E1"],
      victoryAchieved: true,
    });

    const result = await takeTurn({ state });

    expect(result.turn.trackedChanges).toEqual([
      { name: "Gold", from: "10", to: "8" },
    ]);
    expect(result.state.tracked).toEqual({ gold: "8" });
    expect(result.turn.firedTriggers).toEqual(["Marta lies"]);
    expect(result.state.firedTriggers).toEqual({ lie: 1 });
    expect(result.state.status).toBe("victory");
    expect(result.turn.scriptedText).toBe("You found him.");
  });

  it("reports defeat from the wrap-up", async () => {
    const world = makeState().world;
    const state = makeState({
      world: { ...world, defeat: { ...world.defeat, enabled: true } },
    });
    storyteller.replies[2] = JSON.stringify({
      ...wrapUp,
      defeatOccurred: true,
    });

    expect((await takeTurn({ state })).state.status).toBe("defeat");
  });

  it.each([
    { request: "judge", index: 0 },
    { request: "narrate", index: 1 },
    { request: "wrap-up", index: 2 },
  ])("fails the turn when the $request request fails", async ({ index }) => {
    storyteller.replies[index] = new Error("LM Studio went away");

    await expect(takeTurn()).rejects.toThrow("LM Studio went away");
  });
});
