import { z } from "zod";

/**
 * The world definition authored in the world editor. It is stored as a JSON
 * document, and each game keeps its own mutable copy so triggers can change
 * instructions, background, objective etc. without touching the world itself.
 */

export const SKILL_LEVELS = [
  "Incapable",
  "Incompetent",
  "Unskilled",
  "Competent",
  "Highly Skilled",
  "Exceptional",
] as const;

const skillSchema = z.object({
  name: z.string(),
  level: z.number().int().min(0).max(5),
  hidden: z.boolean().default(false),
});

const playerCharacterSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  skills: z.array(skillSchema),
});
export type PlayerCharacter = z.infer<typeof playerCharacterSchema>;

const npcSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** The only thing the AI sees until the character first appears */
  summary: z.string(),
  detail: z.string(),
  appearance: z.string(),
  location: z.string(),
  secret: z.string(),
  /** Comma-separated aliases used to detect when the character appears */
  aliases: z.string(),
});
export type Npc = z.infer<typeof npcSchema>;

const instructionBlockSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
});

const keywordBlockSchema = z.object({
  id: z.string(),
  /** Comma-separated, case-insensitive whole-word matches */
  keywords: z.string(),
  content: z.string(),
});

export const TRACKED_VISIBILITY = [
  "everyone",
  "ai",
  "player",
  "hidden",
] as const;

const trackedItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Used in instructions as <<$varName>> */
  varName: z.string(),
  description: z.string(),
  type: z.enum(["text", "number"]),
  visibility: z.enum(TRACKED_VISIBILITY),
  /** Whether the storyteller AI may update the value each turn */
  autoUpdate: z.boolean(),
  updateInstructions: z.string(),
  initialValue: z.string(),
  /** Optional per-character initial values keyed by player character id */
  characterInitialValues: z.record(z.string(), z.string()).default({}),
});
export type TrackedItem = z.infer<typeof trackedItemSchema>;

export const TRACKED_CONDITION_OPS = [
  "at_least",
  "at_most",
  "is_exactly",
  "contains",
  "not_contains",
] as const;

const trackedConditionSchema = z.object({
  itemId: z.string(),
  op: z.enum(TRACKED_CONDITION_OPS),
  value: z.string(),
});
export type TrackedCondition = z.infer<typeof trackedConditionSchema>;

const trackedEffectSchema = z.object({
  itemId: z.string(),
  action: z.enum(["set", "add", "subtract"]),
  value: z.string(),
});
export type TrackedEffect = z.infer<typeof trackedEffectSchema>;

const triggerSchema = z.object({
  id: z.string(),
  name: z.string(),
  canTriggerMoreThanOnce: z.boolean(),
  triggerOnStartOfGame: z.boolean(),
  conditions: z.object({
    /** A situation judged by the storyteller AI, e.g. "the player enters the castle" */
    event: z.string(),
    /** Fires once the turn number is at least this value (0 = no condition) */
    minTurn: z.number().int().min(0),
    /** Player must be one of these characters (empty = any) */
    characterIds: z.array(z.string()),
    trackedItemsMode: z.enum(["and", "or"]),
    trackedItems: z.array(trackedConditionSchema),
    /** 1-100, 100 = always */
    randomChance: z.number().int().min(1).max(100),
    /** Trigger ids that must have fired at least once */
    prerequisites: z.array(z.string()),
    /** Trigger ids that must not have fired */
    blockers: z.array(z.string()),
  }),
  effects: z.object({
    /** Appended verbatim to the story output */
    scriptedText: z.string(),
    /** Sent to the storyteller next turn as a direct instruction */
    giveGuidance: z.string(),
    addSecretInfo: z.string(),
    changeBackground: z.string(),
    changeInstructions: z.string(),
    changeAuthorStyle: z.string(),
    changeObjective: z.string(),
    instructionBlock: z
      .object({ id: z.string(), content: z.string() })
      .nullable(),
    setTrackedItems: z.array(trackedEffectSchema),
    endsGame: z.enum(["no", "victory", "defeat"]),
  }),
});
export type Trigger = z.infer<typeof triggerSchema>;

const endConditionSchema = z.object({
  enabled: z.boolean(),
  condition: z.string(),
  text: z.string(),
});
export type EndCondition = z.infer<typeof endConditionSchema>;

export const worldSchema = z.object({
  // Player-facing only
  title: z.string(),
  description: z.string(),
  designNotes: z.string(),
  contentWarnings: z.string(),
  // Story
  background: z.string(),
  firstAction: z.string(),
  objective: z.string(),
  // Instructions
  mainInstructions: z.string(),
  authorStyle: z.string(),
  instructionBlocks: z.array(instructionBlockSchema),
  summaryInstructions: z.string(),
  // Characters
  characters: z.array(playerCharacterSchema),
  npcs: z.array(npcSchema),
  // Optional systems
  keywordBlocks: z.array(keywordBlockSchema),
  trackedItems: z.array(trackedItemSchema),
  triggers: z.array(triggerSchema),
  victory: endConditionSchema,
  defeat: endConditionSchema,
});
export type World = z.infer<typeof worldSchema>;

export const newId = (): string => crypto.randomUUID();

export const emptyWorld = (): World => ({
  title: "Untitled world",
  description: "",
  designNotes: "",
  contentWarnings: "",
  background: "",
  firstAction: "Look around.",
  objective: "",
  mainInstructions: "",
  authorStyle: "",
  instructionBlocks: [],
  summaryInstructions: "",
  characters: [emptyCharacter()],
  npcs: [],
  keywordBlocks: [],
  trackedItems: [],
  triggers: [],
  victory: { enabled: false, condition: "", text: "" },
  defeat: { enabled: false, condition: "", text: "" },
});

export const emptyCharacter = (): PlayerCharacter => ({
  id: newId(),
  name: "Adventurer",
  description: "",
  skills: [
    { name: "Strength", level: 3, hidden: false },
    { name: "Wits", level: 3, hidden: false },
    { name: "Charm", level: 3, hidden: false },
  ],
});

export const emptyNpc = (): Npc => ({
  id: newId(),
  name: "",
  summary: "",
  detail: "",
  appearance: "",
  location: "",
  secret: "",
  aliases: "",
});

export const emptyTrackedItem = (): TrackedItem => ({
  id: newId(),
  name: "",
  varName: "",
  description: "",
  type: "number",
  visibility: "everyone",
  autoUpdate: true,
  updateInstructions: "",
  initialValue: "0",
  characterInitialValues: {},
});

export const emptyTrigger = (): Trigger => ({
  id: newId(),
  name: "New trigger",
  canTriggerMoreThanOnce: false,
  triggerOnStartOfGame: false,
  conditions: {
    event: "",
    minTurn: 0,
    characterIds: [],
    trackedItemsMode: "and",
    trackedItems: [],
    randomChance: 100,
    prerequisites: [],
    blockers: [],
  },
  effects: {
    scriptedText: "",
    giveGuidance: "",
    addSecretInfo: "",
    changeBackground: "",
    changeInstructions: "",
    changeAuthorStyle: "",
    changeObjective: "",
    instructionBlock: null,
    setTrackedItems: [],
    endsGame: "no",
  },
});
