import {
  toViewedTurn,
  type GameDetail,
  type GameState,
  type TurnProgress,
  type TurnRecord,
  type ViewedTurn,
} from "@shared/game";
import { splitNarration } from "@shared/narration";
import { SKILL_LEVELS } from "@shared/world";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import {
  NumberInput,
  NumberInputControl,
  NumberInputGroup,
} from "@ui-sdk/react/number-input";
import { createInputController, Textarea } from "@ui-sdk/react/textarea";
import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import {
  confirmDestructive,
  ErrorMessage,
  Spinner,
  SwitchField,
  TextField,
} from "../components/ui";
import { turnPage } from "./turn-page";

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
    {turn.playerAction ? (
      <p className="border-l-2 border-amber-500/60 pl-3 text-stone-400 italic">
        {turn.playerAction}
      </p>
    ) : null}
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
    <Prose text={splitNarration(turn.outcome).narration} />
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
  /** The playthrough as of the viewed turn, or as a turn being written starts */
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

/** The viewed turn's number, starting from the playthrough's saved viewed turn */
const useViewedTurn = (game: GameDetail) => {
  const queryClient = useQueryClient();
  const [chosenTurn, setChosenTurn] = useState<ViewedTurn>(game.viewedTurn);
  const currentTurnNumber = game.turns.length;
  const saveViewedTurn = useMutation({
    mutationFn: (turnNumber: ViewedTurn) =>
      window.api.games.setViewedTurn(game.id, turnNumber),
    // The Library's Continue card says which turn is being read
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["games"] }),
  });

  /** Shows the current turn, for when the store already follows it, after a turn or a load */
  const followCurrentTurn = () => {
    setChosenTurn(null);
  };

  /** Shows a turn at once, and saves it as the viewed turn in the background */
  const goToTurn = (turnNumber: number) => {
    const viewedTurn = toViewedTurn(turnNumber, currentTurnNumber);

    setChosenTurn(viewedTurn);
    queryClient.setQueryData<GameDetail>(
      ["game", game.id],
      (cached) => cached && { ...cached, viewedTurn },
    );
    saveViewedTurn.mutate(viewedTurn);
  };

  return {
    viewedTurn:
      toViewedTurn(chosenTurn, currentTurnNumber) ?? currentTurnNumber,
    followCurrentTurn,
    goToTurn,
  };
};

const TurnNavigation = ({
  turnNumber,
  turnTotal,
  disabled,
  onGoToTurn,
}: {
  turnNumber: number;
  turnTotal: number;
  disabled: boolean;
  onGoToTurn: (turnNumber: number) => void;
}) => {
  const [draft, setDraft] = useState<number | null>(null);
  const go = (next: number) => {
    setDraft(null);
    onGoToTurn(next);
  };

  return (
    <nav
      aria-label="Turns"
      className="flex flex-wrap items-center justify-center gap-2 border-b border-stone-800 px-6 py-2 text-sm"
    >
      <Button
        disabled={disabled || turnNumber <= 1}
        onClick={() => {
          go(turnNumber - 1);
        }}
      >
        Previous turn
      </Button>
      <p aria-live="polite" className="sr-only">
        {`Turn ${String(turnNumber)} of ${String(turnTotal)}`}
      </p>
      <Field className="turn-position flex flex-row items-center gap-2 px-1 text-stone-300">
        <span aria-hidden="true">Turn</span>
        <FieldLabel className="sr-only">Go to turn</FieldLabel>
        <NumberInput
          value={draft ?? turnNumber}
          min={1}
          max={turnTotal}
          disabled={disabled}
          onValueChange={(value, details) => {
            // Committing clamps a typed number into range; refuse it instead
            const typed = Number(
              (details.event?.target as HTMLInputElement | undefined)?.value,
            );

            if (
              details.reason === "input-commit" &&
              (!Number.isInteger(typed) || typed < 1 || typed > turnTotal)
            ) {
              details.cancel();
              setDraft(null);

              return;
            }

            setDraft(value);
          }}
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
        <span aria-hidden="true">{`of ${String(turnTotal)}`}</span>
      </Field>
      <Button
        disabled={disabled || turnNumber >= turnTotal}
        onClick={() => {
          go(turnNumber + 1);
        }}
      >
        Next turn
      </Button>
      <Button
        disabled={disabled || turnNumber >= turnTotal}
        onClick={() => {
          go(turnTotal);
        }}
      >
        Current turn
      </Button>
    </nav>
  );
};

export const PlayView = ({ game }: { game: GameDetail }) => {
  const queryClient = useQueryClient();
  const [action, setAction] = useState("");
  const [guidance, setGuidance] = useState("");
  const [storyteller, setStoryteller] = useState(false);
  const [progress, setProgress] = useState<TurnProgress | null>(null);
  const { viewedTurn, followCurrentTurn, goToTurn } = useViewedTurn(game);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [actionBox] = useState(createInputController);

  useEffect(
    () =>
      window.api.games.onProgress((value) => {
        if (value.gameId === game.id) {
          setProgress(value);
        }
      }),
    [game.id],
  );

  /** Shows a newly written turn as the current turn */
  const showWrittenTurn = async (detail: GameDetail) => {
    queryClient.setQueryData(["game", game.id], detail);
    followCurrentTurn();
    setAction("");
    setGuidance("");
    await queryClient.invalidateQueries({ queryKey: ["games"] });
  };
  const writeTurnCallbacks = {
    // Progress from a turn written in the background may be left over
    onMutate: () => {
      setProgress(null);
    },
    onSuccess: showWrittenTurn,
    onSettled: () => {
      setProgress(null);
    },
  };
  const turn = useMutation({
    mutationFn: (value: {
      action: string;
      guidance: string;
      loadFromTurn?: number;
    }) => window.api.games.turn({ gameId: game.id, ...value }),
    ...writeTurnCallbacks,
  });
  const begin = useMutation({
    mutationFn: () => window.api.games.beginStory(game.id),
    ...writeTurnCallbacks,
  });
  const load = useMutation({
    mutationFn: (turnNumber: number) =>
      window.api.games.loadFromTurn(game.id, turnNumber),
    onSuccess: async (detail) => {
      queryClient.setQueryData(["game", game.id], detail);
      followCurrentTurn();
      await queryClient.invalidateQueries({ queryKey: ["games"] });
    },
  });

  const currentTurnNumber = game.turns.length;
  const currentTurn = game.turns.at(-1);
  // A turn this screen didn't ask for, such as the opening turn, can be
  // written too: the playthrough says so until it's done
  const turnBeingWritten = turn.isPending
    ? (turn.variables.loadFromTurn ?? currentTurnNumber) + 1
    : begin.isPending || game.writingTurn
      ? currentTurnNumber + 1
      : null;
  const writing = turnBeingWritten !== null;
  const page = turnPage(game, viewedTurn, turnBeingWritten);
  const onCurrent = page.isCurrentTurn;
  // Only a turn being written has progress to show
  const shownProgress = writing ? progress : null;
  const outcomeLength = shownProgress?.outcome?.length ?? 0;
  const busy = writing || load.isPending;
  const ended = game.state.status !== "active";

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [page.turnNumber]);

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

  /** Puts a suggested action in the action box, ready to edit or send */
  const fillAction = (option: string) => {
    actionBox.setValue(option);
    actionBox.focus();
  };

  const loadFromViewed = () => {
    const deleted = currentTurnNumber - viewedTurn;
    const laterTurns = `${String(deleted)} later ${deleted === 1 ? "turn" : "turns"}`;

    // Not awaited: the button would stay pending until the dialog is answered
    void confirmDestructive({
      title: `Load from turn ${String(viewedTurn)}?`,
      description: `${laterTurns} will be permanently deleted, and turn ${String(viewedTurn)} becomes the current turn.`,
      confirmLabel: `Load from turn ${String(viewedTurn)}`,
      agentConfirm: `Permanently deletes the ${laterTurns} after turn ${String(viewedTurn)}. This can't be undone.`,
    }).then((yes) => {
      if (yes) {
        load.mutate(viewedTurn);
      }
    });
  };

  const regenerate = async () => {
    if (!currentTurn) {
      return;
    }

    // Load from the turn before, then play the same action again
    await turn
      .mutateAsync({
        action: currentTurn.playerAction,
        guidance: currentTurn.guidance,
        loadFromTurn: currentTurn.turnNumber - 1,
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

        {currentTurn ? (
          <TurnNavigation
            turnNumber={page.turnNumber}
            turnTotal={page.turnTotal}
            disabled={busy}
            onGoToTurn={goToTurn}
          />
        ) : null}

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto flex max-w-3xl flex-col gap-10">
            {page.turn ? (
              <Turn
                key={page.turn.id}
                turn={page.turn}
                storyteller={storyteller}
              />
            ) : null}
            {writing ? (
              <article aria-busy="true" className="flex flex-col gap-3">
                {turn.isPending && turn.variables.action ? (
                  <p className="border-l-2 border-amber-500/60 pl-3 text-stone-400 italic">
                    {turn.variables.action}
                  </p>
                ) : null}
                {storyteller && shownProgress?.evaluation ? (
                  <p className="rounded-md bg-stone-900 px-3 py-2 text-sm text-sky-300">
                    {shownProgress.evaluation}
                  </p>
                ) : null}
                {shownProgress?.outcome ? (
                  <Prose text={shownProgress.outcome} />
                ) : (
                  <p className="flex items-center gap-2 text-stone-400">
                    <Spinner />{" "}
                    {turnBeingWritten === 1
                      ? "Writing the opening turn…"
                      : "The storyteller is thinking…"}
                  </p>
                )}
                {shownProgress?.finishing ? (
                  <p className="flex items-center gap-2 text-stone-400">
                    <Spinner /> Finishing the turn…
                  </p>
                ) : null}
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
            {onCurrent && currentTurn ? (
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

        {!currentTurn && !writing && !ended ? (
          <div className="border-t border-stone-800 px-6 py-4">
            <div className="mx-auto flex max-w-3xl flex-col items-start gap-3">
              <ErrorMessage
                error={
                  begin.error ??
                  (game.openingTurnError && new Error(game.openingTurnError))
                }
              />
              <Button
                data-variant="solid"
                onClick={() => {
                  begin.mutate();
                }}
              >
                Begin story
              </Button>
            </div>
          </div>
        ) : null}

        {page.turn && !onCurrent ? (
          <div className="border-t border-stone-800 px-6 py-4">
            <div className="mx-auto flex max-w-3xl flex-col items-start gap-3">
              <ErrorMessage error={load.error} />
              <p className="text-stone-400">
                {`You're reading turn ${String(viewedTurn)}. The story continues to turn ${String(currentTurnNumber)}.`}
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

        {(page.turn ? onCurrent : turn.isPending) && !ended ? (
          <div className="border-t border-stone-800 px-6 py-4">
            <div className="mx-auto flex max-w-3xl flex-col gap-3">
              <ErrorMessage error={turn.error} />
              {page.turn ? (
                <div
                  role="group"
                  aria-label="Suggested actions"
                  className="flex flex-col gap-1.5"
                >
                  {page.turn.options.map((option) => (
                    <Button
                      key={option}
                      className="h-auto justify-start py-1.5 text-left whitespace-normal"
                      disabled={busy}
                      onClick={() => {
                        fillAction(option);
                      }}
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
                    controller={actionBox}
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
        state={page.sidebarState}
        storyteller={storyteller}
        editable={onCurrent && currentTurn !== undefined}
      />
    </div>
  );
};

export const GamePage = ({ gameId }: { gameId: string }) => {
  const game = useQuery({
    queryKey: ["game", gameId],
    queryFn: () => window.api.games.get(gameId),
    // Picks up a turn written in the background, such as the opening turn
    refetchInterval: (query) => (query.state.data?.writingTurn ? 500 : false),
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
