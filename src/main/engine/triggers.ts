import type { GameState, GameStatus } from "@shared/game";
import type { TrackedCondition, TrackedEffect, Trigger } from "@shared/world";
import { substitute } from "./prompt";

type TriggerContext = {
  turnNumber: number;
  /** Trigger ids the storyteller reported as having happened */
  aiEvents: Set<string>;
  isStartOfGame: boolean;
};

type TriggerResult = {
  state: GameState;
  fired: Trigger[];
  scriptedText: string[];
};

const toNumber = (value: string): number => {
  const parsed = Number.parseFloat(value);

  return Number.isNaN(parsed) ? 0 : parsed;
};

const checkTracked = (state: GameState, condition: TrackedCondition) => {
  const item = state.world.trackedItems.find(
    (candidate) => candidate.id === condition.itemId,
  );

  if (!item) {
    return false;
  }

  const current = state.tracked[item.id] ?? "";

  switch (condition.op) {
    case "at_least":
      return toNumber(current) >= toNumber(condition.value);
    case "at_most":
      return toNumber(current) <= toNumber(condition.value);
    case "is_exactly":
      return item.type === "number"
        ? toNumber(current) === toNumber(condition.value)
        : current.trim().toLowerCase() === condition.value.trim().toLowerCase();
    case "contains":
      return current.toLowerCase().includes(condition.value.toLowerCase());
    case "not_contains":
      return !current.toLowerCase().includes(condition.value.toLowerCase());
  }
};

const conditionsMet = (
  state: GameState,
  trigger: Trigger,
  context: TriggerContext,
) => {
  const { conditions } = trigger;

  if (trigger.triggerOnStartOfGame !== context.isStartOfGame) {
    return false;
  }

  if (!trigger.canTriggerMoreThanOnce && state.firedTriggers[trigger.id]) {
    return false;
  }

  if (conditions.event.trim() && !context.aiEvents.has(trigger.id)) {
    return false;
  }

  if (context.turnNumber < conditions.minTurn) {
    return false;
  }

  if (
    conditions.characterIds.length > 0 &&
    !conditions.characterIds.includes(state.player.characterId)
  ) {
    return false;
  }

  if (conditions.trackedItems.length > 0) {
    const results = conditions.trackedItems.map((condition) =>
      checkTracked(state, condition),
    );
    const met =
      conditions.trackedItemsMode === "and"
        ? results.every(Boolean)
        : results.some(Boolean);

    if (!met) {
      return false;
    }
  }

  if (!conditions.prerequisites.every((id) => state.firedTriggers[id])) {
    return false;
  }

  if (conditions.blockers.some((id) => state.firedTriggers[id])) {
    return false;
  }

  return Math.random() * 100 < conditions.randomChance;
};

const applyTrackedEffect = (
  state: GameState,
  effect: TrackedEffect,
): string | undefined => {
  const item = state.world.trackedItems.find(
    (candidate) => candidate.id === effect.itemId,
  );

  if (!item) {
    return undefined;
  }

  const current = state.tracked[item.id] ?? "";

  if (effect.action === "set") {
    return effect.value;
  }

  if (item.type === "number") {
    const delta = toNumber(effect.value);

    return String(
      effect.action === "add"
        ? toNumber(current) + delta
        : toNumber(current) - delta,
    );
  }

  // Text: "add" appends a line, "subtract" removes the text
  return effect.action === "add"
    ? [current, effect.value].filter(Boolean).join("\n")
    : current.replace(effect.value, "").trim();
};

const applyEffects = (
  state: GameState,
  trigger: Trigger,
  turnNumber: number,
  scriptedText: string[],
): GameState => {
  const { effects } = trigger;
  const sub = (text: string) => substitute(text, state, turnNumber);
  let world = state.world;
  let status: GameStatus = state.status;
  const tracked = { ...state.tracked };

  for (const effect of effects.setTrackedItems) {
    const next = applyTrackedEffect({ ...state, tracked }, effect);

    if (next !== undefined) {
      tracked[effect.itemId] = next;
    }
  }

  if (effects.changeBackground.trim()) {
    world = { ...world, background: effects.changeBackground };
  }

  if (effects.changeInstructions.trim()) {
    world = { ...world, mainInstructions: effects.changeInstructions };
  }

  if (effects.changeAuthorStyle.trim()) {
    world = { ...world, authorStyle: effects.changeAuthorStyle };
  }

  if (effects.changeObjective.trim()) {
    world = { ...world, objective: effects.changeObjective };
  }

  if (effects.instructionBlock) {
    const { id, content } = effects.instructionBlock;
    const exists = world.instructionBlocks.some((block) => block.id === id);

    world = {
      ...world,
      instructionBlocks: exists
        ? world.instructionBlocks.map((block) =>
            block.id === id ? { ...block, content } : block,
          )
        : [...world.instructionBlocks, { id, title: trigger.name, content }],
    };
  }

  if (effects.scriptedText.trim()) {
    scriptedText.push(sub(effects.scriptedText));
  }

  if (effects.endsGame !== "no") {
    status = effects.endsGame;
  }

  return {
    ...state,
    world,
    tracked,
    status,
    pendingGuidance: effects.giveGuidance.trim()
      ? [...state.pendingGuidance, sub(effects.giveGuidance)]
      : state.pendingGuidance,
    secretNotes: effects.addSecretInfo.trim()
      ? [...state.secretNotes, sub(effects.addSecretInfo)]
      : state.secretNotes,
    firedTriggers: {
      ...state.firedTriggers,
      [trigger.id]: (state.firedTriggers[trigger.id] ?? 0) + 1,
    },
  };
};

/** Evaluates every trigger in list order, applying effects as they fire */
export const runTriggers = (
  initial: GameState,
  context: TriggerContext,
): TriggerResult => {
  let state = initial;
  const fired: Trigger[] = [];
  const scriptedText: string[] = [];

  for (const trigger of initial.world.triggers) {
    if (state.status !== "active") {
      break;
    }

    if (conditionsMet(state, trigger, context)) {
      state = applyEffects(state, trigger, context.turnNumber, scriptedText);
      fired.push(trigger);
    }
  }

  return { state, fired, scriptedText };
};
