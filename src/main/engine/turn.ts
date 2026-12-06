import type {
  GameState,
  Settings,
  TurnProgress,
  TurnRecord,
} from "@shared/game";
import { generateText, Output, streamText } from "ai";
import { getStoryModel } from "../llm";
import {
  aiUpdatableItems,
  buildJudgeRequest,
  buildJudgeSchema,
  buildNarrateRequest,
  buildSystemPrompt,
  buildTurnPrompt,
  buildWrapUpRequest,
  buildWrapUpSchema,
  mentions,
  narrationFromText,
  splitList,
  substitute,
  updateKeywordBlocks,
  watchableEventTriggers,
} from "./prompt";
import { runTriggers } from "./triggers";

type PlayTurnInput = {
  state: GameState;
  /** Turns not yet folded into the summary, oldest first */
  recentTurns: TurnRecord[];
  turnNumber: number;
  action: string;
  guidance: string;
  settings: Settings;
  onProgress: (progress: Omit<TurnProgress, "gameId">) => void;
};

type PlayTurnResult = {
  state: GameState;
  turn: Omit<TurnRecord, "id" | "gameId" | "stateAfter" | "createdAt">;
};

const normaliseNumber = (value: string): string | undefined => {
  const match = /-?\d+(\.\d+)?/.exec(value);

  return match?.[0];
};

export const playTurn = async ({
  state: initial,
  recentTurns,
  turnNumber,
  action,
  guidance,
  settings,
  onProgress,
}: PlayTurnInput): Promise<PlayTurnResult> => {
  const lastTurn = recentTurns.at(-1);
  const activeKeywordBlocks = updateKeywordBlocks(
    initial,
    [action, lastTurn?.outcome, lastTurn?.secretInfo].join("\n"),
  );
  const state: GameState = { ...initial, activeKeywordBlocks };
  const eventTriggers = watchableEventTriggers(state, turnNumber);
  const allGuidance = [...state.pendingGuidance, guidance].filter((text) =>
    text.trim(),
  );

  // The three requests share these, so LM Studio can reuse the shared start
  const shared = {
    model: getStoryModel(settings),
    instructions: buildSystemPrompt(
      state,
      turnNumber,
      eventTriggers,
      activeKeywordBlocks,
    ),
    temperature: settings.temperature,
  };
  const turnPrompt = buildTurnPrompt(state, recentTurns, action, allGuidance);

  // 1. Judge the player's action
  const judgeSchema = buildJudgeSchema();
  const { output: judgement } = await generateText({
    ...shared,
    prompt: [turnPrompt, buildJudgeRequest(judgeSchema)].join("\n"),
    output: Output.object({ schema: judgeSchema }),
  });

  onProgress(judgement);

  // 2. Narrate the turn in plain text, where speech can't end it early
  let streamError: unknown;
  const narrate = streamText({
    ...shared,
    prompt: [turnPrompt, buildNarrateRequest(judgement)].join("\n"),
    onError: ({ error }) => {
      streamError = error;
    },
  });
  let text = "";

  for await (const delta of narrate.textStream) {
    text += delta;
    onProgress({ ...judgement, outcome: narrationFromText(text) });
  }

  if (streamError) {
    throw streamError instanceof Error
      ? streamError
      : new Error("The model failed to narrate the turn", {
          cause: streamError,
        });
  }

  const narration = narrationFromText(text);

  // 3. Wrap up the turn from the narration just written
  onProgress({ ...judgement, outcome: narration, finishing: true });

  const wrapUpSchema = buildWrapUpSchema(state, eventTriggers);
  const { output } = await generateText({
    ...shared,
    prompt: [
      turnPrompt,
      buildWrapUpRequest(judgement, narration, wrapUpSchema),
    ].join("\n"),
    output: Output.object({ schema: wrapUpSchema }),
  });

  // Tracked item updates from the storyteller
  const tracked = { ...state.tracked };
  const trackedChanges: TurnRecord["trackedChanges"] = [];
  const updatable = new Map(
    aiUpdatableItems(state).map((item) => [item.varName, item]),
  );

  for (const update of output.trackedUpdates ?? []) {
    const item = updatable.get(update.variable);

    if (!item) {
      continue;
    }

    const value =
      item.type === "number"
        ? normaliseNumber(update.value)
        : update.value.trim();
    const from = tracked[item.id] ?? "";

    if (value !== undefined && value !== from) {
      tracked[item.id] = value;
      trackedChanges.push({ name: item.name, from, to: value });
    }
  }

  // NPCs who have now appeared get their full details sent from now on
  const storyText = `${action}\n${narration}`;
  const npcs = state.npcs.map((npc) =>
    npc.introduced ||
    !mentions(storyText, [npc.name, ...splitList(npc.aliases)].filter(Boolean))
      ? npc
      : { ...npc, introduced: true },
  );

  const aiEvents = new Set(
    (output.triggeredEvents ?? [])
      .map((code) => eventTriggers[Number(code.slice(1)) - 1]?.id)
      .filter((id) => id !== undefined),
  );

  const afterTurn: GameState = {
    ...state,
    tracked,
    npcs,
    pendingGuidance: [],
  };

  const triggered = runTriggers(afterTurn, {
    turnNumber,
    aiEvents,
    isStartOfGame: false,
  });
  let next = triggered.state;
  const scriptedText = [...triggered.scriptedText];

  // Victory and defeat judged by the storyteller
  const sub = (text: string) => substitute(text, next, turnNumber);

  if (
    next.status === "active" &&
    next.world.defeat.enabled &&
    output.defeatOccurred
  ) {
    next = { ...next, status: "defeat" };
    scriptedText.push(sub(next.world.defeat.text));
  } else if (
    next.status === "active" &&
    next.world.victory.enabled &&
    output.victoryAchieved
  ) {
    next = { ...next, status: "victory" };
    scriptedText.push(sub(next.world.victory.text));
  }

  // Triggers may have changed tracked values too
  for (const item of next.world.trackedItems) {
    const before = afterTurn.tracked[item.id] ?? "";
    const after = next.tracked[item.id] ?? "";

    if (before !== after) {
      trackedChanges.push({ name: item.name, from: before, to: after });
    }
  }

  return {
    state: next,
    turn: {
      turnNumber,
      playerAction: action,
      guidance,
      evaluation: judgement.evaluation,
      whereWhen: judgement.whereWhen,
      outcome: narration,
      secretInfo: output.secretInfo,
      scriptedText: scriptedText.filter(Boolean).join("\n\n"),
      options: output.options.slice(0, 3),
      trackedChanges,
      firedTriggers: triggered.fired.map((trigger) => trigger.name),
    },
  };
};
