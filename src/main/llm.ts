import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { Settings } from "@shared/game";
import { z } from "zod";

const createProvider = (baseUrl: string) =>
  createOpenAICompatible({
    name: "lmstudio",
    baseURL: baseUrl,
    // LM Studio enforces JSON schemas with grammar-constrained sampling
    supportsStructuredOutputs: true,
  });

export const getStoryModel = (settings: Settings) => {
  if (!settings.model) {
    throw new Error(
      "No model selected. Pick a model in Settings (LM Studio must be running).",
    );
  }

  return createProvider(settings.baseUrl)(settings.model);
};

/** Model for summaries, falling back to the story model */
export const getUtilityModel = (settings: Settings) =>
  settings.utilityModel
    ? createProvider(settings.baseUrl)(settings.utilityModel)
    : getStoryModel(settings);

const modelsResponseSchema = z.object({
  data: z.array(z.object({ id: z.string() })),
});

export const listModels = async (baseUrl: string): Promise<string[]> => {
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/models`);

  if (!response.ok) {
    throw new Error(`LM Studio returned ${String(response.status)}`);
  }

  const { data } = modelsResponseSchema.parse(await response.json());

  // Embedding models can't tell stories
  return data.map((model) => model.id).filter((id) => !/embed/i.test(id));
};
