import { emptyWorld } from "@shared/world";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@ui-sdk/react/button";
import { useState } from "react";
import {
  Card,
  confirmDelete,
  ErrorMessage,
  Spinner,
  TextAreaField,
} from "../components/ui";
import { useRouter } from "../lib/router";

const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

const GenerateWorld = () => {
  const { navigate } = useRouter();
  const queryClient = useQueryClient();
  const [prompt, setPrompt] = useState("");
  const generate = useMutation({
    mutationFn: (value: string) => window.api.worlds.generate(value),
    onSuccess: async (world) => {
      await queryClient.invalidateQueries({ queryKey: ["worlds"] });
      navigate({ name: "world", worldId: world.id });
    },
  });

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-serif text-lg font-semibold">Generate a world</h2>
      <TextAreaField
        label="World idea"
        placeholder="A noir mystery in a floating city of airships, where the player is a disgraced detective…"
        value={prompt}
        onChange={setPrompt}
      />
      <ErrorMessage error={generate.error} />
      <div className="flex justify-end">
        <Button
          data-variant="solid"
          disabled={!prompt.trim()}
          pendingAnnouncement="Generating the world"
          onClick={() => generate.mutateAsync(prompt).catch(() => undefined)}
        >
          {generate.isPending ? (
            <>
              <Spinner /> Generating (this can take a while)…
            </>
          ) : (
            "Generate world"
          )}
        </Button>
      </div>
    </Card>
  );
};

export const HomePage = () => {
  const { navigate } = useRouter();
  const queryClient = useQueryClient();
  const worlds = useQuery({
    queryKey: ["worlds"],
    queryFn: () => window.api.worlds.list(),
  });
  const games = useQuery({
    queryKey: ["games"],
    queryFn: () => window.api.games.list(),
  });

  const createWorld = useMutation({
    mutationFn: () => window.api.worlds.create(emptyWorld()),
    onSuccess: (world) => {
      navigate({ name: "world", worldId: world.id });
    },
  });
  const importWorld = useMutation({
    mutationFn: () => window.api.worlds.importJson(),
    onSuccess: async (world) => {
      await queryClient.invalidateQueries({ queryKey: ["worlds"] });

      if (world) {
        navigate({ name: "world", worldId: world.id });
      }
    },
  });
  const removeGame = useMutation({
    mutationFn: (id: string) => window.api.games.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["games"] }),
  });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      {games.data && games.data.length > 0 ? (
        <section
          aria-labelledby="continue-heading"
          className="flex flex-col gap-3"
        >
          <h2
            id="continue-heading"
            className="font-serif text-2xl font-semibold"
          >
            Continue playing
          </h2>
          <ErrorMessage error={removeGame.error} />
          <div className="grid gap-3 md:grid-cols-2">
            {games.data.map((game) => (
              <Card
                key={game.id}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-medium text-stone-100">
                    {game.title}
                  </span>
                  <span className="text-xs text-stone-400">
                    {game.playerName} ·{" "}
                    {game.turnCount === 0
                      ? "Not started"
                      : game.viewedTurn === null
                        ? `turn ${String(game.turnCount)}`
                        : `Reading turn ${String(game.viewedTurn)} of ${String(game.turnCount)}`}
                    {game.status === "active" ? "" : ` · ${game.status}`} ·{" "}
                    {formatDate(game.updatedAt)}
                  </span>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    onClick={() => {
                      // Not returned: the button would stay pending until the dialog is answered
                      void confirmDelete({
                        title: `Delete this playthrough of ${game.title}?`,
                        description: `${game.playerName}'s story and all ${String(game.turnCount)} turns will be deleted.`,
                      }).then((yes) => {
                        if (yes) {
                          removeGame.mutate(game.id);
                        }
                      });
                    }}
                  >
                    Delete
                    <span className="sr-only"> {game.title} playthrough</span>
                  </Button>
                  <Button
                    data-variant="solid"
                    onClick={() => {
                      navigate({ name: "game", gameId: game.id });
                    }}
                  >
                    Continue<span className="sr-only"> {game.title}</span>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="worlds-heading" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="worlds-heading" className="font-serif text-2xl font-semibold">
            Worlds
          </h2>
          <div className="flex gap-2">
            <Button
              onClick={() => importWorld.mutateAsync().catch(() => undefined)}
            >
              Import JSON
            </Button>
            <Button
              data-variant="solid"
              onClick={() => createWorld.mutateAsync().catch(() => undefined)}
            >
              New world
            </Button>
          </div>
        </div>
        <ErrorMessage
          error={worlds.error ?? importWorld.error ?? createWorld.error}
        />
        {worlds.data?.length === 0 ? (
          <p className="text-sm text-stone-400">
            No worlds yet. Create one from scratch or let the AI generate one.
          </p>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2">
          {worlds.data?.map((world) => (
            <Card key={world.id} className="flex flex-col gap-3">
              <div>
                <h3 className="font-serif text-lg font-semibold text-stone-100">
                  {world.title}
                </h3>
                <p className="line-clamp-3 text-sm text-stone-400">
                  {world.description || "No description."}
                </p>
              </div>
              <div className="mt-auto flex items-center justify-between">
                <span className="text-xs text-stone-400">
                  v{world.version} · {formatDate(world.updatedAt)}
                </span>
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      navigate({ name: "world", worldId: world.id });
                    }}
                  >
                    Edit<span className="sr-only"> {world.title}</span>
                  </Button>
                  <Button
                    data-variant="solid"
                    onClick={() => {
                      navigate({ name: "start", worldId: world.id });
                    }}
                  >
                    Play<span className="sr-only"> {world.title}</span>
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <GenerateWorld />
    </div>
  );
};
