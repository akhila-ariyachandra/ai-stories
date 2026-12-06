import { DEFAULT_SETTINGS } from "@shared/game";
import { emptyNpc } from "@shared/world";
import { MockLanguageModelV4 } from "ai/test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  finishReason,
  type ModelRequest,
  promptText,
  usage,
} from "../test-model";
import { summarize } from "./summary";
import { makeState, makeTurn } from "./test-state";

const summariser = vi.hoisted(() => ({
  reply: { summary: "", characters: [] as object[] },
  requests: [] as ModelRequest[],
}));

vi.mock("../llm", () => ({
  getUtilityModel: () =>
    new MockLanguageModelV4({
      doGenerate: (options) => {
        summariser.requests.push(options);

        return Promise.resolve({
          content: [{ type: "text", text: JSON.stringify(summariser.reply) }],
          finishReason,
          usage,
          warnings: [],
        });
      },
    }),
}));

const state = makeState();

const turn = (turnNumber: number, outcome: string) =>
  makeTurn({ id: `t${String(turnNumber)}`, turnNumber, outcome });

beforeEach(() => {
  summariser.requests = [];
  summariser.reply = { summary: "Ada lit the lamp.", characters: [] };
});

describe("summarize", () => {
  it("shows the summariser each turn headed Earlier, without turn numbers, and tells it not to mention turns", async () => {
    await summarize(
      state,
      [turn(7, "You strike a match."), turn(8, "The lamp catches.")],
      DEFAULT_SETTINGS,
    );
    const request = promptText(summariser.requests[0]);

    expect(request).toContain(
      "### Earlier\nPlayer: Light the lamp.\nNarration: You strike a match.\n",
    );
    expect(request).toContain(
      "### Earlier\nPlayer: Light the lamp.\nNarration: The lamp catches.\n",
    );
    expect(request.match(/### /g)).toHaveLength(2);
    expect(request).not.toMatch(/turn [78]|Just before/i);
    expect(request).toMatch(/don't mention turns or turn numbers/i);
  });

  it("asks the summariser to merge new events, not new turns", async () => {
    await summarize(state, [turn(7, "You strike a match.")], DEFAULT_SETTINGS);
    const request = promptText(summariser.requests[0]);

    expect(request).toMatch(
      /merge what happened next into the existing summary/i,
    );
    expect(request).not.toMatch(/new turns/i);
  });

  it("returns the new summary, summarised through the last turn given", async () => {
    const result = await summarize(
      state,
      [turn(7, "You strike a match."), turn(8, "The lamp catches.")],
      DEFAULT_SETTINGS,
    );

    expect(result).toEqual({
      ...state,
      summary: "Ada lit the lamp.",
      summarizedThrough: 8,
    });
  });

  it("returns the state unchanged, without asking, when there are no turns", async () => {
    expect(await summarize(state, [], DEFAULT_SETTINGS)).toBe(state);
    expect(summariser.requests).toEqual([]);
  });

  it("updates known characters, keeping their written summary, adds new ones, and skips the player character and blank names", async () => {
    const marta = {
      ...emptyNpc(),
      id: "marta",
      name: "Marta",
      summary: "Keeps the inn.",
      location: "The inn",
      introduced: false,
    };
    const tom = {
      ...emptyNpc(),
      id: "tom",
      name: "Tom",
      location: "The pier",
      introduced: false,
    };
    summariser.reply = {
      summary: "Ada met Marta and Bo.",
      characters: [
        { name: "marta", summary: "An innkeeper.", location: "The docks" },
        { name: "Tom", summary: "A fisherman.", location: "" },
        { name: " Bo ", summary: "A sailor.", location: "The ship" },
        { name: "ADA", summary: "The keeper.", location: "Home" },
        { name: "  ", summary: "Nobody.", location: "" },
      ],
    };

    const { npcs } = await summarize(
      makeState({ npcs: [marta, tom] }),
      [turn(3, "You meet Marta.")],
      DEFAULT_SETTINGS,
    );

    expect(npcs).toEqual([
      { ...marta, location: "The docks", introduced: true },
      { ...tom, summary: "A fisherman.", introduced: true },
      {
        id: expect.any(String) as string,
        name: "Bo",
        summary: "A sailor.",
        detail: "",
        appearance: "",
        location: "The ship",
        secret: "",
        aliases: "",
        introduced: true,
      },
    ]);
  });
});
