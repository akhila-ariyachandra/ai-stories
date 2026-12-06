import type {
  GameDetail,
  GameState,
  TurnProgress,
  TurnRecord,
} from "@shared/game";
import { SKILL_LEVELS } from "@shared/world";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import {
  NumberInput,
  NumberInputControl,
  NumberInputGroup,
} from "@ui-sdk/react/number-input";
import { Textarea } from "@ui-sdk/react/textarea";
import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import {
  confirmDestructive,
  ErrorMessage,
  Spinner,
  SwitchField,
  TextField,
} from "../components/ui";

const Prose = ({ text, className }: { text: string; className?: string }) => (
  <div
    className={cn(
      "flex flex-col gap-3 font-serif text-lg leading-relaxed",
      className,
    )}
  >
    {text
      .split(/\n{2,}|\n/)
      .filter((paragraph) => paragraph.trim())
      .map((paragraph, index) => (
        // eslint-disable-next-line @eslint-react/no-array-index-key -- paragraphs are static, render-only text
        <p key={index}>{paragraph}</p>
      ))}
  </div>
);

const Turn = ({
  turn,
  storyteller,
}: {
  turn: TurnRecord;
  storyteller: boolean;
}) => (
  <article className="flex flex-col gap-3">
    <p className="border-l-2 border-amber-500/60 pl-3 text-stone-400 italic">
      {turn.playerAction}
    </p>
    {turn.whereWhen ? (
      <p className="text-xs tracking-wide text-stone-500 uppercase">
        {turn.whereWhen}
      </p>
    ) : null}
    {storyteller && turn.evaluation ? (
      <p className="rounded-md bg-stone-900 px-3 py-2 text-sm text-sky-300">
        <span className="font-semibold">Evaluation:</span> {turn.evaluation}
      </p>
    ) : null}
    <Prose text={turn.outcome} />
    {turn.scriptedText ? (
      <Prose
        text={turn.scriptedText}
        className="rounded-md border border-amber-900/60 bg-amber-950/30 px-4 py-3 text-amber-100"
      />
    ) : null}
    {turn.trackedChanges.length > 0 ? (
      <div className="flex flex-wrap gap-1.5">
        {turn.trackedChanges.map((change, index) => (
          <span
            // eslint-disable-next-line @eslint-react/no-array-index-key -- changes are static, render-only text
            key={index}
            className="rounded bg-stone-800 px-2 py-0.5 text-xs text-stone-300"
          >
            {change.name}: {change.from.length > 30 ? "…" : change.from} →{" "}
            {change.to.length > 30 ? "updated" : change.to}
          </span>
        ))}
      </div>
    ) : null}
    {storyteller && (turn.secretInfo || turn.firedTriggers.length > 0) ? (
      <div className="flex flex-col gap-1 rounded-md bg-stone-900 px-3 py-2 text-sm text-violet-300">
        {turn.secretInfo ? (
          <p>
            <span className="font-semibold">Secret:</span> {turn.secretInfo}
          </p>
        ) : null}
        {turn.firedTriggers.length > 0 ? (
          <p>
            <span className="font-semibold">Triggers fired:</span>{" "}
            {turn.firedTriggers.join(", ")}
          </p>
        ) : null}
      </div>
    ) : null}
  </article>
);

const TrackedValueEditor = ({
  gameId,
  itemId,
  name,
  value,
}: {
  gameId: string;
  itemId: string;
  name: string;
  value: string;
}) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(value);
  const save = useMutation({
    mutationFn: () => window.api.games.setTracked(gameId, itemId, draft),
    onSuccess: (detail) => {
      queryClient.setQueryData(["game", gameId], detail);
    },
  });

  return (
    <div className="flex items-end gap-2">
      <TextField
        className="flex-1"
        label={name}
        value={draft}
        onChange={setDraft}
      />
      {draft === value ? null : (
        <Button onClick={() => save.mutateAsync().catch(() => undefined)}>
          Save<span className="sr-only"> {name}</span>
        </Button>
      )}
    </div>
  );
};

const Sidebar = ({
  gameId,
  state,
  storyteller,
  editable,
}: {
  gameId: string;
  /** The playthrough as it stood after the viewed turn */
  state: GameState;
  storyteller: boolean;
  /** Tracked values can only be edited on the current turn */
  editable: boolean;
}) => {
  const tracked = state.world.trackedItems.filter(
    (item) =>
      storyteller ||
      item.visibility === "everyone" ||
      item.visibility === "player",
  );

  return (
    <aside
      aria-label="Character sheet"
      className="flex w-80 shrink-0 flex-col gap-5 overflow-y-auto border-l border-stone-800 p-4 text-sm"
    >
      {state.world.objective ? (
        <section className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold tracking-wide text-amber-400 uppercase">
            Objective
          </h3>
          <p className="text-stone-300">{state.world.objective}</p>
        </section>
      ) : null}
      <section className="flex flex-col gap-1">
        <h3 className="text-xs font-semibold tracking-wide text-amber-400 uppercase">
          {state.player.name}
        </h3>
        <ul className="flex flex-col gap-0.5">
          {state.player.skills
            .filter((skill) => storyteller || !skill.hidden)
            .map((skill) => (
              <li
                key={skill.name}
                className="flex justify-between text-stone-300"
              >
                <span>{skill.name}</span>
                <span className="text-stone-400">
                  {SKILL_LEVELS[skill.level]}
                </span>
              </li>
            ))}
        </ul>
      </section>
      {tracked.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-amber-400 uppercase">
            Tracked
          </h3>
          {tracked.map((item) =>
            storyteller && editable ? (
              <TrackedValueEditor
                key={`${item.id}:${state.tracked[item.id] ?? ""}`}
                gameId={gameId}
                itemId={item.id}
                name={
                  item.visibility === "everyone"
                    ? item.name
                    : `${item.name} (${item.visibility})`
                }
                value={state.tracked[item.id] ?? ""}
              />
            ) : (
              <div key={item.id} className="flex flex-col gap-0.5">
                <span className="text-stone-400">
                  {storyteller && item.visibility !== "everyone"
                    ? `${item.name} (${item.visibility})`
                    : item.name}
                </span>
                <span className="whitespace-pre-wrap text-stone-100">
                  {state.tracked[item.id]}
                </span>
              </div>
            ),
          )}
        </section>
      ) : null}
      {storyteller ? (
        <>
          <section className="flex flex-col gap-1">
            <h3 className="text-xs font-semibold tracking-wide text-violet-300 uppercase">
              Known characters
            </h3>
            {state.npcs
              .filter((npc) => npc.introduced)
              .map((npc) => (
                <p key={npc.id} className="text-stone-300">
                  <span className="font-medium text-stone-100">{npc.name}</span>
                  {npc.location ? (
                    <span className="text-stone-400"> · {npc.location}</span>
                  ) : null}
                </p>
              ))}
          </section>
          {state.summary ? (
            <section className="flex flex-col gap-1">
              <h3 className="text-xs font-semibold tracking-wide text-violet-300 uppercase">
                Summary (through turn {state.summarizedThrough})
              </h3>
              <p className="whitespace-pre-wrap text-stone-400">
                {state.summary}
              </p>
            </section>
          ) : null}
        </>
      ) : null}
    </aside>
  );
};

/**
 * The viewed turn, starting from the playthrough's saved one; null follows the
 * current turn. `view` changes the screen only, while `navigate` also updates
 * the cached playthrough and saves the viewed turn in the background.
 */
const useViewedTurn = (game: GameDetail) => {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState<number | null>(game.viewedTurn);
  const current = game.turns.length;
  const viewed =
    saved !== null && saved >= 1 && saved < current ? saved : current;
  const save = useMutation({
    mutationFn: (turnNumber: number | null) =>
      window.api.games.setViewedTurn(game.id, turnNumber),
    // The Library's Continue card says which turn is being read
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["games"] }),
  });
  const view = (turnNumber: number | null) => {
    const next =
      turnNumber === null || turnNumber >= current ? null : turnNumber;

    setSaved(next);

    return next;
  };
  const navigate = (turnNumber: number) => {
    const next = view(turnNumber);

    queryClient.setQueryData<GameDetail>(
      ["game", game.id],
      (cached) => cached && { ...cached, viewedTurn: next },
    );
    save.mutate(next);
  };

  return [viewed, view, navigate] as const;
};

const TurnNavigation = ({
  viewed,
  total,
  disabled,
  onView,
}: {
  viewed: number;
  total: number;
  disabled: boolean;
  onView: (turnNumber: number) => void;
}) => {
  const [draft, setDraft] = useState<number | null>(null);
  const go = (turnNumber: number) => {
    setDraft(null);
    onView(turnNumber);
  };

  return (
    <nav
      aria-label="Turns"
      className="flex flex-wrap items-center justify-center gap-2 border-b border-stone-800 px-6 py-2 text-sm"
    >
      <Button
        disabled={disabled || viewed <= 1}
        onClick={() => {
          go(viewed - 1);
        }}
      >
        Previous turn
      </Button>
      <p aria-live="polite" className="px-2 text-stone-300">
        {`Turn ${String(viewed)} of ${String(total)}`}
      </p>
      <Button
        disabled={disabled || viewed >= total}
        onClick={() => {
          go(viewed + 1);
        }}
      >
        Next turn
      </Button>
      <Button
        disabled={disabled || viewed >= total}
        onClick={() => {
          go(total);
        }}
      >
        Current turn
      </Button>
      <Field className="flex items-center gap-2">
        <FieldLabel className="text-stone-400">Go to turn</FieldLabel>
        <NumberInput
          className="w-20"
          value={draft ?? viewed}
          min={1}
          max={total}
          disabled={disabled}
          onValueChange={setDraft}
          onValueCommit={(value) => {
            if (value === null) {
              setDraft(null);
            } else {
              go(value);
            }
          }}
        >
          <NumberInputGroup>
            <NumberInputControl />
          </NumberInputGroup>
        </NumberInput>
      </Field>
    </nav>
  );
};

export const PlayView = ({ game }: { game: GameDetail }) => {
  const queryClient = useQueryClient();
  const [action, setAction] = useState(
    game.turns.length === 0 ? game.state.world.firstAction : "",
  );
  const [guidance, setGuidance] = useState("");
  const [storyteller, setStoryteller] = useState(false);
  const [progress, setProgress] = useState<TurnProgress | null>(null);
  const [viewed, view, navigate] = useViewedTurn(game);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(
    () =>
      window.api.games.onProgress((value) => {
        if (value.gameId === game.id) {
          setProgress(value);
        }
      }),
    [game.id],
  );

  const turn = useMutation({
    mutationFn: (value: {
      action: string;
      guidance: string;
      loadFromTurn?: number;
    }) => window.api.games.turn({ gameId: game.id, ...value }),
    onSuccess: async (detail) => {
      queryClient.setQueryData(["game", game.id], detail);
      view(null);
      setAction("");
      setGuidance("");
      await queryClient.invalidateQueries({ queryKey: ["games"] });
    },
    onError: async (_, value) => {
      // Turns may have been deleted before the turn failed
      if (value.loadFromTurn !== undefined) {
        const detail = await window.api.games.get(game.id);

        queryClient.setQueryData(["game", game.id], detail);
      }
    },
    onSettled: () => {
      setProgress(null);
    },
  });
  const load = useMutation({
    mutationFn: (turnNumber: number) =>
      window.api.games.loadFromTurn(game.id, turnNumber),
    onSuccess: async (detail) => {
      queryClient.setQueryData(["game", game.id], detail);
      view(null);
      await queryClient.invalidateQueries({ queryKey: ["games"] });
    },
  });

  const current = game.turns.length;
  const lastTurn = game.turns.at(-1);
  // While a turn is written, its own page shows in place of the viewed turn
  const writing = turn.isPending
    ? (turn.variables.loadFromTurn ?? current) + 1
    : null;
  const pageTurn = writing ?? viewed;
  const total = writing ?? current;
  const record =
    writing === null
      ? game.turns.find((item) => item.turnNumber === viewed)
      : undefined;
  const onCurrent = writing === null && viewed === current;
  const outcomeLength = progress?.outcome?.length ?? 0;
  const busy = turn.isPending || load.isPending;
  const ended = game.state.status !== "active";

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [pageTurn]);

  useEffect(() => {
    if (outcomeLength > 0) {
      bottomRef.current?.scrollIntoView({ block: "end" });
    }
  }, [outcomeLength]);

  const submit = async (value: string) => {
    if (value.trim() && !turn.isPending) {
      await turn
        .mutateAsync({ action: value.trim(), guidance })
        .catch(() => undefined);
    }
  };

  const loadFromViewed = () => {
    const deleted = current - viewed;

    // Not awaited: the button would stay pending until the dialog is answered
    void confirmDestructive({
      title: `Load from turn ${String(viewed)}?`,
      description: `${String(deleted)} later ${deleted === 1 ? "turn" : "turns"} will be permanently deleted, and turn ${String(viewed)} becomes the current turn.`,
      confirmLabel: `Load from turn ${String(viewed)}`,
    }).then((yes) => {
      if (yes) {
        load.mutate(viewed);
      }
    });
  };

  const regenerate = async () => {
    if (!lastTurn) {
      return;
    }

    // Load from the turn before, then play the same action again
    await turn
      .mutateAsync({
        action: lastTurn.playerAction,
        guidance: lastTurn.guidance,
        loadFromTurn: lastTurn.turnNumber - 1,
      })
      .catch(() => undefined);
  };

  return (
    <div className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 px-6 py-2">
          <h1 className="truncate font-serif text-lg font-semibold">
            {game.title}
          </h1>
          <div className="flex items-center gap-3">
            <SwitchField
              label="Storyteller mode"
              checked={storyteller}
              onChange={setStoryteller}
            />
          </div>
        </div>

        {total > 0 ? (
          <TurnNavigation
            viewed={pageTurn}
            total={total}
            disabled={busy}
            onView={navigate}
          />
        ) : null}

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto flex max-w-3xl flex-col gap-10">
            {pageTurn <= 1 && game.state.world.background ? (
              <Prose
                text={game.state.world.background}
                className="text-stone-300"
              />
            ) : null}
            {record ? (
              <Turn key={record.id} turn={record} storyteller={storyteller} />
            ) : null}
            {turn.isPending ? (
              <article aria-busy="true" className="flex flex-col gap-3">
                <p className="border-l-2 border-amber-500/60 pl-3 text-stone-400 italic">
                  {turn.variables.action}
                </p>
                {storyteller && progress?.evaluation ? (
                  <p className="rounded-md bg-stone-900 px-3 py-2 text-sm text-sky-300">
                    {progress.evaluation}
                  </p>
                ) : null}
                {progress?.outcome ? (
                  <Prose text={progress.outcome} />
                ) : (
                  <p className="flex items-center gap-2 text-stone-400">
                    <Spinner /> The storyteller is thinking…
                  </p>
                )}
              </article>
            ) : null}
            {onCurrent && ended ? (
              <p
                className={cn(
                  "rounded-md px-4 py-3 text-center font-serif text-xl",
                  game.state.status === "victory"
                    ? "bg-emerald-950 text-emerald-200"
                    : "bg-red-950 text-red-200",
                )}
              >
                {game.state.status === "victory" ? "Victory" : "Defeat"}. The
                story has ended.
              </p>
            ) : null}
            {onCurrent && lastTurn ? (
              <div>
                <Button
                  disabled={busy}
                  onClick={() => regenerate().catch(() => undefined)}
                >
                  Regenerate turn
                </Button>
              </div>
            ) : null}
            <div ref={bottomRef} />
          </div>
        </div>

        {record && !onCurrent ? (
          <div className="border-t border-stone-800 px-6 py-4">
            <div className="mx-auto flex max-w-3xl flex-col items-start gap-3">
              <ErrorMessage error={load.error} />
              <p className="text-stone-400">
                {`You're reading turn ${String(viewed)}. The story continues to turn ${String(current)}.`}
              </p>
              <Button
                disabled={busy}
                onClick={() => {
                  loadFromViewed();
                }}
              >
                Load from this turn
              </Button>
            </div>
          </div>
        ) : null}

        {(onCurrent || turn.isPending) && !ended ? (
          <div className="border-t border-stone-800 px-6 py-4">
            <div className="mx-auto flex max-w-3xl flex-col gap-3">
              <ErrorMessage error={turn.error} />
              {record ? (
                <div
                  role="group"
                  aria-label="Suggested actions"
                  className="flex flex-col gap-1.5"
                >
                  {record.options.map((option) => (
                    <Button
                      key={option}
                      className="h-auto justify-start py-1.5 text-left whitespace-normal"
                      onClick={() => submit(option)}
                    >
                      {option}
                    </Button>
                  ))}
                </div>
              ) : null}
              <div className="flex items-end gap-2">
                <Field className="flex-1">
                  <FieldLabel className="sr-only">Your action</FieldLabel>
                  <Textarea
                    autoResize
                    className="max-h-48"
                    placeholder="What do you do? (Enter to act, Shift+Enter for a new line)"
                    value={action}
                    disabled={turn.isPending}
                    submitShortcut="enter"
                    onValueChange={setAction}
                    onSubmit={(value) => {
                      void submit(value);
                    }}
                  />
                </Field>
                <Button
                  data-variant="solid"
                  disabled={!action.trim() || busy}
                  onClick={() => submit(action)}
                >
                  Act
                </Button>
              </div>
              {storyteller ? (
                <TextField
                  label="Storyteller direction"
                  placeholder="Tell the AI what should happen this turn (optional)"
                  value={guidance}
                  onChange={setGuidance}
                />
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
      <Sidebar
        gameId={game.id}
        state={record?.stateAfter ?? game.state}
        storyteller={storyteller}
        editable={onCurrent}
      />
    </div>
  );
};

export const GamePage = ({ gameId }: { gameId: string }) => {
  const game = useQuery({
    queryKey: ["game", gameId],
    queryFn: () => window.api.games.get(gameId),
  });

  if (game.error) {
    return (
      <div className="p-6">
        <ErrorMessage error={game.error} />
      </div>
    );
  }

  return game.data ? <PlayView game={game.data} /> : null;
};
