import { DEFAULT_SETTINGS } from "@shared/game";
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

const summariser = vi.hoisted(() => ({ requests: [] as ModelRequest[] }));

vi.mock("../llm", () => ({
  getUtilityModel: () =>
    new MockLanguageModelV4({
      doGenerate: (options) => {
        summariser.requests.push(options);

        return Promise.resolve({
          content: [
            {
              type: "text",
              text: JSON.stringify({
                summary: "Ada lit the lamp.",
                characters: [],
              }),
            },
          ],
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
});

describe("summarize", () => {
  it("shows the summariser the turns without turn numbers and tells it not to mention them", async () => {
    await summarize(
      state,
      [turn(7, "You strike a match."), turn(8, "The lamp catches.")],
      DEFAULT_SETTINGS,
    );
    const request = promptText(summariser.requests[0]);

    expect(request).toContain("Narration: You strike a match.");
    expect(request).toContain("Narration: The lamp catches.");
    expect(request).not.toMatch(/turn [78]/i);
    expect(request).toMatch(/don't mention turns or turn numbers/i);
  });

  it("heads every summarised turn as Earlier, since newer turns may follow", async () => {
    await summarize(
      state,
      [turn(7, "You strike a match."), turn(8, "The lamp catches.")],
      DEFAULT_SETTINGS,
    );
    const request = promptText(summariser.requests[0]);

    expect(request.match(/### Earlier/g)).toHaveLength(2);
    expect(request).not.toContain("Just before");
  });

  it("asks the summariser to merge new events, not new turns", async () => {
    await summarize(state, [turn(7, "You strike a match.")], DEFAULT_SETTINGS);
    const request = promptText(summariser.requests[0]);

    expect(request).toMatch(
      /merge what happened next into the existing summary/i,
    );
    expect(request).not.toMatch(/new turns/i);
  });
});
