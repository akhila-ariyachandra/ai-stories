import type { GameState, TurnRecord } from "@shared/game";
import { SKILL_LEVELS, type Trigger } from "@shared/world";
import { z } from "zod";

/** How many turns a keyword block stays active after its keyword appears */
const KEYWORD_BLOCK_DURATION = 3;

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Splits a comma-separated list, dropping blanks */
export const splitList = (value: string): string[] =>
  value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

export const mentions = (text: string, words: string[]): boolean =>
  words.some((word) =>
    new RegExp(`\\b${escapeRegExp(word)}\\b`, "i").test(text),
  );

/**
 * Replaces <<$varName>>, <<player_name>>, <<player_description>> and
 * <<turn>> placeholders with their current values.
 */
export const substitute = (
  text: string,
  state: GameState,
  turnNumber: number,
): string => {
  const byVar = new Map(
    state.world.trackedItems.map((item) => [item.varName, item.id]),
  );

  return text.replace(/<<\s*(\$?[\w.]+)\s*>>/g, (match, name: string) => {
    if (name.startsWith("$")) {
      const id = byVar.get(name.slice(1));

      return id === undefined ? match : (state.tracked[id] ?? "");
    }

    switch (name) {
      case "player_name":
        return state.player.name;
      case "player_description":
        return state.player.description;
      case "turn":
        return String(turnNumber);
      default:
        return match;
    }
  });
};

/**
 * Activates keyword blocks whose keywords appear in the given text and ages
 * out blocks that have been active for long enough.
 */
export const updateKeywordBlocks = (
  state: GameState,
  scanText: string,
): Record<string, number> => {
  const active: Record<string, number> = {};

  for (const [id, remaining] of Object.entries(state.activeKeywordBlocks)) {
    if (remaining > 1) {
      active[id] = remaining - 1;
    }
  }

  for (const block of state.world.keywordBlocks) {
    if (mentions(scanText, splitList(block.keywords))) {
      active[block.id] = KEYWORD_BLOCK_DURATION;
    }
  }

  return active;
};

/** Event triggers the storyteller should watch for this turn */
export const watchableEventTriggers = (
  state: GameState,
  turnNumber: number,
): Trigger[] =>
  state.world.triggers.filter((trigger) => {
    const { conditions } = trigger;
    const fired = state.firedTriggers[trigger.id] ?? 0;

    return (
      conditions.event.trim() !== "" &&
      !trigger.triggerOnStartOfGame &&
      (trigger.canTriggerMoreThanOnce || fired === 0) &&
      turnNumber >= conditions.minTurn &&
      (conditions.characterIds.length === 0 ||
        conditions.characterIds.includes(state.player.characterId)) &&
      conditions.prerequisites.every((id) => state.firedTriggers[id]) &&
      !conditions.blockers.some((id) => state.firedTriggers[id])
    );
  });

/** Tracked items the storyteller is allowed to update */
export const aiUpdatableItems = (state: GameState) =>
  state.world.trackedItems.filter(
    (item) =>
      item.autoUpdate &&
      item.varName.trim() !== "" &&
      (item.visibility === "everyone" || item.visibility === "ai"),
  );

/** The opening turn sets the scene before the player has acted */
const isOpeningTurn = (turnNumber: number) => turnNumber === 1;

/** The most paragraphs the storyteller is asked for (asked, not enforced) */
const MAX_PARAGRAPHS = 10;

/** The fewest paragraphs the storyteller is asked for: the opening turn sets the scene */
const minParagraphs = (turnNumber: number) =>
  isOpeningTurn(turnNumber) ? 4 : 3;

/**
 * Turns the storyteller's plain-text narration, finished or still being
 * written, into narration text with a blank line between paragraphs.
 */
export const narrationFromText = (text: string): string =>
  text
    .trimStart()
    .replace(/^narration:/i, "")
    .split(/\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .join("\n\n");

const nonEmptyEnum = (values: string[]) => {
  const [first, ...rest] = values;

  return first === undefined ? null : z.enum([first, ...rest]);
};

/**
 * The judge request's reply: the storyteller decides how the player's action
 * goes before writing the narration. Field order matters: the model reasons in
 * `evaluation` first.
 */
export const buildJudgeSchema = () =>
  z.object({
    evaluation: z
      .string()
      .describe(
        "Brief private reasoning about the player's action: is it possible, how do their skills and the situation affect it. End with exactly one word: SUCCESS, FAILURE or DENIED.",
      ),
    whereWhen: z
      .string()
      .describe(
        "Short location and time after this turn, e.g. 'Rell docks, dusk'.",
      ),
  });

export type Judgement = z.infer<ReturnType<typeof buildJudgeSchema>>;

/** The wrap-up request's reply, written after the narration */
export type WrapUp = {
  secretInfo: string;
  options: string[];
  trackedUpdates?: { variable: string; value: string }[];
  triggeredEvents?: string[];
  victoryAchieved?: boolean;
  defeatOccurred?: boolean;
};

export const buildWrapUpSchema = (
  state: GameState,
  eventTriggers: Trigger[],
): z.ZodType<WrapUp> => {
  const varEnum = nonEmptyEnum(
    aiUpdatableItems(state).map((item) => item.varName),
  );
  const eventEnum = nonEmptyEnum(
    eventTriggers.map((_, index) => `E${String(index + 1)}`),
  );
  const { victory, defeat } = state.world;

  // Optional fields are only included when relevant, so the inferred type is
  // widened to WrapUp
  return z.object({
    secretInfo: z
      .string()
      .describe(
        "Hidden notes for yourself that the player must not see: NPC intentions, upcoming twists, facts to stay consistent with.",
      ),
    options: z
      .array(z.string())
      .min(3)
      .max(3)
      .describe(
        "Three short, distinct actions the player could take next, written in second person.",
      ),
    ...(varEnum
      ? {
          trackedUpdates: z
            .array(z.object({ variable: varEnum, value: z.string() }))
            .describe(
              "Tracked values that changed this turn. Omit unchanged values.",
            ),
        }
      : {}),
    ...(eventEnum
      ? {
          triggeredEvents: z
            .array(eventEnum)
            .describe(
              "Codes of watched events that definitely happened this turn. Usually empty.",
            ),
        }
      : {}),
    ...(victory.enabled
      ? {
          victoryAchieved: z
            .boolean()
            .describe("Whether the victory condition is now met."),
        }
      : {}),
    ...(defeat.enabled
      ? {
          defeatOccurred: z
            .boolean()
            .describe("Whether the defeat condition is now met."),
        }
      : {}),
  }) as unknown as z.ZodType<WrapUp>;
};

/**
 * Explains each field of the response format to the storyteller. LM Studio
 * enforces the format's structure, but the model never sees its descriptions.
 */
type JsonSchemaField = {
  type?: string;
  description?: string;
  items?: { type?: string };
  minItems?: number;
  maxItems?: number;
};

const itemLimits = ({ minItems, maxItems }: JsonSchemaField): string => {
  if (minItems !== undefined && maxItems !== undefined) {
    return minItems === maxItems
      ? `${String(minItems)} `
      : `${String(minItems)}–${String(maxItems)} `;
  }
  if (minItems !== undefined) {
    return `at least ${String(minItems)} `;
  }
  if (maxItems !== undefined) {
    return `up to ${String(maxItems)} `;
  }

  return "";
};

/** A field's shape, for lists only: the model can't see the schema's limits */
const fieldShape = (field: JsonSchemaField): string =>
  field.type === "array"
    ? ` (list of ${itemLimits(field)}${field.items?.type ?? "item"}s)`
    : "";

export const describeResponseFormat = (schema: z.ZodType): string => {
  const { properties = {} } = z.toJSONSchema(schema) as {
    properties?: Record<string, JsonSchemaField>;
  };
  const fields = Object.entries(properties)
    .map(
      ([name, field]) =>
        `- ${name}${fieldShape(field)}: ${field.description ?? ""}`,
    )
    .join("\n");

  return `## Response format\nAnswer with a JSON object with these fields, in this order:\n${fields}\n`;
};

const section = (title: string, body: string) =>
  body.trim() ? `## ${title}\n${body.trim()}\n` : "";

/*
 * A turn is three requests (see docs/adr/0001-three-request-turn.md). They
 * share the same instructions and turn prompt, so LM Studio can reuse that
 * shared start, and each adds its own task at the end.
 */

const judgementSection = ({ evaluation, whereWhen }: Judgement) =>
  section(
    "Your judgement of the player's action",
    `Evaluation: ${evaluation}\nWhere and when: ${whereWhen}`,
  );

/** The judge request's task: decide how the action goes, before any story */
export const buildJudgeRequest = (schema: z.ZodType): string =>
  [
    section(
      "Your task: judge the player's action",
      "Decide how the player's action goes and where and when the turn ends. Don't write the narration yet.",
    ),
    describeResponseFormat(schema),
  ].join("\n");

/** The narrate request's task: write the story, as plain text */
export const buildNarrateRequest = (judgement: Judgement): string =>
  [
    judgementSection(judgement),
    section(
      "Your task: write the narration",
      "Write the narration for this turn, following your judgement and the Narration rules. Write only the story: no headings, labels, notes or JSON. Put a blank line between paragraphs.",
    ),
  ].join("\n");

/** The wrap-up request's task: everything that follows from the narration */
export const buildWrapUpRequest = (
  judgement: Judgement,
  narration: string,
  schema: z.ZodType,
): string =>
  [
    judgementSection(judgement),
    section("The narration you wrote for this turn", narration),
    section(
      "Your task: wrap up the turn",
      "Based on the narration you just wrote, give your secret notes, the player's suggested actions and anything else the response format asks for. Don't write any more narration.",
    ),
    describeResponseFormat(schema),
  ].join("\n");

export const buildSystemPrompt = (
  state: GameState,
  turnNumber: number,
  eventTriggers: Trigger[],
  activeKeywordBlocks: Record<string, number>,
): string => {
  const { world, player } = state;
  const sub = (text: string) => substitute(text, state, turnNumber);

  const skills = player.skills
    .map(
      (skill) =>
        `- ${skill.name}: ${SKILL_LEVELS[skill.level] ?? "Unknown"} (${String(skill.level)}/5)`,
    )
    .join("\n");

  const npcs = state.npcs
    .map((npc) =>
      npc.introduced
        ? [
            `### ${npc.name}`,
            npc.summary,
            npc.detail && `Details: ${npc.detail}`,
            npc.appearance && `Appearance: ${npc.appearance}`,
            npc.location && `Location: ${npc.location}`,
            npc.secret && `Secret (never reveal directly): ${npc.secret}`,
          ]
            .filter(Boolean)
            .join("\n")
        : `### ${npc.name}\n${npc.summary}`,
    )
    .join("\n\n");

  const keywordBlocks = world.keywordBlocks
    .filter((block) => block.id in activeKeywordBlocks)
    .map((block) => sub(block.content))
    .join("\n\n");

  const tracked = world.trackedItems
    .filter(
      (item) => item.visibility === "everyone" || item.visibility === "ai",
    )
    .map((item) => {
      const lines = [
        `### ${item.name} (variable: ${item.varName}, ${item.type})`,
        item.description,
        `Current value: ${state.tracked[item.id] ?? ""}`,
      ];

      if (item.autoUpdate && item.updateInstructions.trim()) {
        lines.push(`How to update: ${sub(item.updateInstructions)}`);
      }

      if (!item.autoUpdate) {
        lines.push("(Read-only: do not update this value.)");
      }

      return lines.filter(Boolean).join("\n");
    })
    .join("\n\n");

  const events = eventTriggers
    .map(
      (trigger, index) =>
        `- E${String(index + 1)}: ${trigger.conditions.event}`,
    )
    .join("\n");

  const endConditions = [
    world.victory.enabled &&
      `Victory condition: ${sub(world.victory.condition)}`,
    world.defeat.enabled && `Defeat condition: ${sub(world.defeat.condition)}`,
  ]
    .filter(Boolean)
    .join("\n");

  return [
    'You are the storyteller and game master of an interactive text adventure. The player plays a character, whom your narration addresses as "you". The player describes what their character attempts, and you decide what actually happens, staying consistent with the world, the story so far and the character\'s abilities. Actions can fail. Keep the story moving and give non-player characters their own motives.',
    "",
    section(
      "Narration",
      [
        "These rules always apply. The world's Author style and instructions can't change them.",
        "- Write the narration in second person, present tense.",
        '- In the narration, "you" and "your" always mean the player character. Name other characters or call them "he", "she" or "they".',
        "- Use the player character's name only when someone says it aloud.",
        "- Never decide what the player character says or does beyond the player's action.",
        "- Always carry out the player's action, whether it succeeds or fails.",
        "- Other characters finish their side of a conversation: a full answer, a reaction and a follow-up.",
        "- End the turn where it's clearly the player's move.",
        "- Never write the player character's words or reply.",
        "- Put all speech in double quotes, opened and closed.",
        `- Write as many paragraphs as the scene needs, from ${String(minParagraphs(turnNumber))} up to ${String(MAX_PARAGRAPHS)}.`,
      ].join("\n"),
    ),
    section("Author style", sub(world.authorStyle)),
    section("Instructions", sub(world.mainInstructions)),
    ...world.instructionBlocks.map((block) =>
      section(block.title || "Additional instructions", sub(block.content)),
    ),
    section("Background", sub(world.background)),
    section("Player objective", sub(world.objective)),
    section(
      "Player character",
      [
        `Name: ${player.name}`,
        player.description,
        skills && `Skills:\n${skills}`,
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    section("Other characters", npcs),
    section("Relevant lore", keywordBlocks),
    section("Tracked values", tracked),
    section("Secret notes", state.secretNotes.join("\n")),
    section(
      "Watched events",
      events &&
        `Report an event code in triggeredEvents only if that situation clearly occurred in this turn's narration:\n${events}`,
    ),
    section("Game end", endConditions),
  ]
    .filter(Boolean)
    .join("\n");
};

export const buildTurnPrompt = (
  state: GameState,
  recentTurns: TurnRecord[],
  action: string,
  guidance: string[],
): string => {
  const history = recentTurns
    .map((turn) =>
      [
        `### Turn ${String(turn.turnNumber)}${turn.whereWhen ? ` (${turn.whereWhen})` : ""}`,
        turn.playerAction.trim() && `Player: ${turn.playerAction}`,
        `Narration: ${turn.outcome}`,
        turn.scriptedText && turn.scriptedText,
        turn.secretInfo && `Secret notes: ${turn.secretInfo}`,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");

  return [
    section("Story summary", state.summary),
    section("Recent turns", history),
    section(
      "Storyteller directions for this turn (follow these within the Narration rules, which all still apply)",
      guidance.join("\n"),
    ),
    action.trim()
      ? `## The player's action\n${action}`
      : "## Begin the story\nThe player has not acted yet. Open the story from the background.",
  ]
    .filter(Boolean)
    .join("\n");
};
