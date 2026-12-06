import { SKILL_LEVELS, type World } from "@shared/world";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { useState } from "react";
import { Card, ErrorMessage, TextAreaField, TextField } from "../components/ui";
import { useRouter } from "../lib/router";

export const CharacterSelect = ({
  worldId,
  world,
}: {
  worldId: string;
  world: World;
}) => {
  const { navigate } = useRouter();
  const queryClient = useQueryClient();
  const first = world.characters[0];
  const [selectedId, setSelectedId] = useState(first?.id ?? "");
  const [name, setName] = useState(first?.name ?? "");
  const [description, setDescription] = useState(first?.description ?? "");
  const [acceptedWarnings, setAcceptedWarnings] = useState(
    !world.contentWarnings.trim(),
  );
  const start = useMutation({
    mutationFn: () =>
      window.api.games.start({
        worldId,
        characterId: selectedId,
        name,
        description,
      }),
    onSuccess: async (game) => {
      await queryClient.invalidateQueries({ queryKey: ["games"] });
      navigate({ name: "game", gameId: game.id });
    },
  });

  if (!acceptedWarnings) {
    return (
      <Card className="flex flex-col gap-4">
        <h2 className="font-serif text-xl font-semibold">Content warnings</h2>
        <p className="text-stone-300">{world.contentWarnings}</p>
        <div className="flex justify-end gap-2">
          <Button
            onClick={() => {
              navigate({ name: "home" });
            }}
          >
            Go back
          </Button>
          <Button
            data-variant="solid"
            onClick={() => {
              setAcceptedWarnings(true);
            }}
          >
            I understand, continue
          </Button>
        </div>
      </Card>
    );
  }

  const selected = world.characters.find(
    (character) => character.id === selectedId,
  );

  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel className="font-serif text-xl font-semibold">
          Choose your character
        </FieldLabel>
        <RadioGroup
          className="grid gap-3 md:grid-cols-2"
          value={selectedId}
          onValueChange={(value) => {
            const character = world.characters.find(
              (candidate) => candidate.id === value,
            );

            if (character) {
              setSelectedId(character.id);
              setName(character.name);
              setDescription(character.description);
            }
          }}
        >
          {world.characters.map((character) => (
            <label
              key={character.id}
              className="flex cursor-pointer gap-3 rounded-lg border border-stone-800 bg-stone-900/60 p-4 transition-colors hover:border-stone-600 has-data-checked:border-amber-500 has-data-checked:bg-amber-500/10"
            >
              <Radio value={character.id} className="mt-1 shrink-0">
                <RadioIndicator />
              </Radio>
              <span className="flex flex-col gap-2">
                <span className="font-serif text-lg font-semibold">
                  {character.name}
                </span>
                <span className="line-clamp-4 text-sm text-stone-400">
                  {character.description}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {character.skills
                    .filter((skill) => !skill.hidden)
                    .map((skill) => (
                      <span
                        key={skill.name}
                        className="rounded bg-stone-800 px-2 py-0.5 text-xs text-stone-300"
                      >
                        {skill.name}: {SKILL_LEVELS[skill.level]}
                      </span>
                    ))}
                </span>
              </span>
            </label>
          ))}
        </RadioGroup>
      </Field>

      {selected ? (
        <Card className="flex flex-col gap-3">
          <TextField label="Character name" value={name} onChange={setName} />
          <TextAreaField
            label="Character description"
            value={description}
            onChange={setDescription}
          />
        </Card>
      ) : null}

      <ErrorMessage error={start.error} />
      <div className="flex justify-end">
        <Button
          data-variant="solid"
          disabled={!selected}
          onClick={() => start.mutateAsync().catch(() => undefined)}
        >
          Start playthrough
        </Button>
      </div>
    </div>
  );
};

export const StartGamePage = ({ worldId }: { worldId: string }) => {
  const world = useQuery({
    queryKey: ["world", worldId],
    queryFn: () => window.api.worlds.get(worldId),
  });

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
      <ErrorMessage error={world.error} />
      {world.data ? (
        <>
          <div>
            <h1 className="font-serif text-3xl font-semibold">
              {world.data.title}
            </h1>
            <p className="text-stone-400">{world.data.description}</p>
          </div>
          <CharacterSelect worldId={worldId} world={world.data.data} />
        </>
      ) : null}
    </div>
  );
};
