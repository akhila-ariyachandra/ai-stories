import type { GameState, Settings, TurnRecord } from "@shared/game";
import { newId } from "@shared/world";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getUtilityModel } from "../llm";

const summarySchema = z.object({
  summary: z
    .string()
    .describe(
      "Updated summary of the whole story so far, in third person, past tense, naming the player character. Keep important facts, names, promises, items and unresolved threads.",
    ),
  characters: z
    .array(
      z.object({
        name: z.string(),
        summary: z
          .string()
          .describe("Who they are and their relationship to the player"),
        location: z.string().describe("Where they currently are"),
      }),
    )
    .describe("Every named non-player character who has appeared so far"),
});

/**
 * Folds turns that are about to leave the context window into the running
 * summary and refreshes the character database.
 */
export const summarize = async (
  state: GameState,
  turns: TurnRecord[],
  settings: Settings,
): Promise<GameState> => {
  const lastTurn = turns.at(-1);

  if (!lastTurn) {
    return state;
  }

  const transcript = turns
    .map(
      (turn, index) =>
        `### ${index === turns.length - 1 ? "Just before" : "Earlier"}\nPlayer: ${turn.playerAction}\nNarration: ${turn.outcome}\n${turn.scriptedText}`,
    )
    .join("\n\n");

  const { output } = await generateText({
    model: getUtilityModel(settings),
    output: Output.object({ schema: summarySchema }),
    temperature: 0.3,
    instructions: [
      'You maintain the long-term memory of an interactive story. Merge the new turns into the existing summary. Be concise but never drop facts that might matter later. The narration addresses the player character as "you"; write the summary in third person, past tense, calling the player character by name. The story has no turns: don\'t mention turns or turn numbers, and refer to past events only as things that happened in the story.',
      state.world.summaryInstructions,
    ]
      .filter(Boolean)
      .join("\n\n"),
    prompt: [
      `## Background\n${state.world.background}`,
      `## Player character\n${state.player.name}: ${state.player.description}`,
      `## Existing summary\n${state.summary || "(none yet)"}`,
      `## Known characters\n${state.npcs.map((npc) => `- ${npc.name}: ${npc.summary}`).join("\n") || "(none)"}`,
      `## New turns\n${transcript}`,
    ].join("\n\n"),
  });

  const npcs = [...state.npcs];

  for (const character of output.characters) {
    const name = character.name.trim();

    if (!name || name.toLowerCase() === state.player.name.toLowerCase()) {
      continue;
    }

    const index = npcs.findIndex(
      (npc) => npc.name.toLowerCase() === name.toLowerCase(),
    );
    const existing = npcs[index];

    if (existing) {
      npcs[index] = {
        ...existing,
        location: character.location || existing.location,
        // Author-written summaries win over generated ones
        summary: existing.summary || character.summary,
        introduced: true,
      };
    } else {
      npcs.push({
        id: newId(),
        name,
        summary: character.summary,
        detail: "",
        appearance: "",
        location: character.location,
        secret: "",
        aliases: "",
        introduced: true,
      });
    }
  }

  return {
    ...state,
    summary: output.summary,
    summarizedThrough: lastTurn.turnNumber,
    npcs,
  };
};
