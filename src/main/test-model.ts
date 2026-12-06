import type { MockLanguageModelV4 } from "ai/test";

export type ModelRequest = Parameters<MockLanguageModelV4["doGenerate"]>[0];

export const usage = {
  inputTokens: {
    total: 1,
    noCache: 1,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};
export const finishReason = { unified: "stop" as const, raw: undefined };

// Everything a request was told, instructions and prompt together
export const promptText = (request: ModelRequest | undefined) =>
  (request?.prompt ?? [])
    .map(({ content }) =>
      typeof content === "string"
        ? content
        : content.map((part) => ("text" in part ? part.text : "")).join("\n"),
    )
    .join("\n");
