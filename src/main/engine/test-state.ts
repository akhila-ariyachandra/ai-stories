import type { GameState, TurnRecord } from "@shared/game";
import {
  emptyTrackedItem,
  emptyTrigger,
  emptyWorld,
  type TrackedItem,
  type Trigger,
} from "@shared/world";

/** A fresh game state on an empty world, for engine tests */
export const makeState = (overrides: Partial<GameState> = {}): GameState => ({
  world: emptyWorld(),
  player: {
    characterId: "hero",
    name: "Ada",
    description: "A lighthouse keeper",
    skills: [],
  },
  npcs: [],
  tracked: {},
  firedTriggers: {},
  activeKeywordBlocks: {},
  summary: "",
  summarizedThrough: 0,
  pendingGuidance: [],
  secretNotes: [],
  status: "active",
  ...overrides,
});

export const makeTurn = (overrides: Partial<TurnRecord> = {}): TurnRecord => ({
  id: "t1",
  gameId: "g1",
  turnNumber: 1,
  playerAction: "Light the lamp.",
  guidance: "",
  evaluation: "",
  whereWhen: "",
  outcome: "You strike a match.",
  secretInfo: "",
  scriptedText: "",
  options: [],
  trackedChanges: [],
  firedTriggers: [],
  stateAfter: makeState(),
  createdAt: 0,
  ...overrides,
});

export const makeItem = (overrides: Partial<TrackedItem>): TrackedItem => ({
  ...emptyTrackedItem(),
  ...overrides,
});

type TriggerOverrides = Partial<Omit<Trigger, "conditions" | "effects">> & {
  conditions?: Partial<Trigger["conditions"]>;
  effects?: Partial<Trigger["effects"]>;
};

export const makeTrigger = ({
  conditions,
  effects,
  ...rest
}: TriggerOverrides = {}): Trigger => {
  const base = emptyTrigger();

  return {
    ...base,
    ...rest,
    conditions: { ...base.conditions, ...conditions },
    effects: { ...base.effects, ...effects },
  };
};
