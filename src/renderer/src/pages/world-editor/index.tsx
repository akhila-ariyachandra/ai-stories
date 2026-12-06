import {
  emptyCharacter,
  emptyNpc,
  emptyTrackedItem,
  newId,
  SKILL_LEVELS,
  TRACKED_VISIBILITY,
  type EndCondition,
  type World,
} from "@shared/world";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@ui-sdk/react/button";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { useState } from "react";
import { EditorList, patchAt, removeAt } from "../../components/editor-list";
import {
  Card,
  CheckboxField,
  ChoiceField,
  confirmDelete,
  ErrorMessage,
  SwitchField,
  TextAreaField,
  TextField,
} from "../../components/ui";
import { useRouter } from "../../lib/router";
import { TriggersSection } from "./triggers-section";

type SectionProps = {
  world: World;
  update: (patch: Partial<World>) => void;
};

const VISIBILITY_LABELS: Record<(typeof TRACKED_VISIBILITY)[number], string> = {
  everyone: "Everyone",
  ai: "AI only",
  player: "Player only",
  hidden: "Hidden",
};

const SKILL_LEVEL_ITEMS = SKILL_LEVELS.map((label, level) => ({
  value: String(level),
  label: `${String(level)} · ${label}`,
}));

const TemplateHint = () => (
  <p className="text-xs text-stone-400">
    Use <code className="text-stone-200">{"<<player_name>>"}</code>,{" "}
    <code className="text-stone-200">{"<<player_description>>"}</code>,{" "}
    <code className="text-stone-200">{"<<turn>>"}</code> and{" "}
    <code className="text-stone-200">{"<<$variable>>"}</code> to insert current
    values.
  </p>
);

const BasicsSection = ({ world, update }: SectionProps) => (
  <Card className="flex flex-col gap-4">
    <TextField
      label="Title"
      value={world.title}
      onChange={(title) => {
        update({ title });
      }}
    />
    <TextAreaField
      label="Description"
      hint="Shown on the world card. Not sent to the AI."
      value={world.description}
      onChange={(description) => {
        update({ description });
      }}
    />
    <TextField
      label="Content warnings"
      hint="Shown before a playthrough starts."
      value={world.contentWarnings}
      onChange={(contentWarnings) => {
        update({ contentWarnings });
      }}
    />
    <TextAreaField
      label="Design notes"
      hint="Private notes for yourself. Never sent to the AI."
      value={world.designNotes}
      onChange={(designNotes) => {
        update({ designNotes });
      }}
    />
  </Card>
);

const StorySection = ({ world, update }: SectionProps) => (
  <Card className="flex flex-col gap-4">
    <TextAreaField
      label="Background"
      hint="The opening situation. Shown to the player before turn 1 and strongly sets point of view, tone and style."
      value={world.background}
      onChange={(background) => {
        update({ background });
      }}
    />
    <TextField
      label="First action"
      hint="Pre-filled as the player's first action."
      value={world.firstAction}
      onChange={(firstAction) => {
        update({ firstAction });
      }}
    />
    <TextAreaField
      label="Objective"
      hint="The player's goal. The AI is reminded of it every turn."
      value={world.objective}
      onChange={(objective) => {
        update({ objective });
      }}
    />
    <TemplateHint />
  </Card>
);

const InstructionsSection = ({ world, update }: SectionProps) => (
  <div className="flex flex-col gap-4">
    <Card className="flex flex-col gap-4">
      <TextAreaField
        label="Author style"
        hint="Role, genre, era and tone, like “a grim low-fantasy novelist”."
        value={world.authorStyle}
        onChange={(authorStyle) => {
          update({ authorStyle });
        }}
      />
      <TextAreaField
        label="Main instructions"
        hint="The core rules for the storyteller: setting, factions, mechanics, pacing, what to avoid."
        value={world.mainInstructions}
        onChange={(mainInstructions) => {
          update({ mainInstructions });
        }}
      />
      <TextAreaField
        label="Summary instructions"
        hint="Extra guidance for the AI that summarizes older turns."
        value={world.summaryInstructions}
        onChange={(summaryInstructions) => {
          update({ summaryInstructions });
        }}
      />
      <TemplateHint />
    </Card>
    <h3 className="font-serif text-lg font-semibold">
      Extra instruction blocks
    </h3>
    <EditorList
      items={world.instructionBlocks}
      onChange={(instructionBlocks) => {
        update({ instructionBlocks });
      }}
      create={() => ({ id: newId(), title: "", content: "" })}
      addLabel="Instruction block"
      getKey={(block) => block.id}
      title={(block) => block.title}
      description="Always sent after the main instructions. Triggers can add or replace blocks."
    >
      {(block, _, patch) => (
        <>
          <TextField
            label="Block title"
            value={block.title}
            onChange={(title) => {
              patch({ title });
            }}
          />
          <TextAreaField
            label="Block content"
            value={block.content}
            onChange={(content) => {
              patch({ content });
            }}
          />
        </>
      )}
    </EditorList>
  </div>
);

const CharactersSection = ({ world, update }: SectionProps) => (
  <EditorList
    items={world.characters}
    onChange={(characters) => {
      update({ characters });
    }}
    create={emptyCharacter}
    addLabel="Character"
    getKey={(character) => character.id}
    title={(character) => character.name}
    description="Characters the player can choose from. At least one is required."
  >
    {(character, _, patch) => (
      <>
        <TextField
          label="Character name"
          value={character.name}
          onChange={(name) => {
            patch({ name });
          }}
        />
        <TextAreaField
          label="Character description"
          hint="Sent to the AI every turn."
          value={character.description}
          onChange={(description) => {
            patch({ description });
          }}
        />
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium text-stone-300">Skills</h4>
          {character.skills.map((skill, index) => (
            <div
              // eslint-disable-next-line @eslint-react/no-array-index-key -- skills have no stable id
              key={index}
              className="grid grid-cols-[1fr_1fr_auto_auto] items-end gap-2"
            >
              <TextField
                label={`Skill ${String(index + 1)}`}
                value={skill.name}
                onChange={(name) => {
                  patch({ skills: patchAt(character.skills, index, { name }) });
                }}
              />
              <ChoiceField
                label={`Skill ${String(index + 1)} level`}
                items={SKILL_LEVEL_ITEMS}
                value={String(skill.level)}
                onChange={(level) => {
                  patch({
                    skills: patchAt(character.skills, index, {
                      level: Number(level),
                    }),
                  });
                }}
              />
              <CheckboxField
                className="pb-2"
                label="Hidden"
                checked={skill.hidden}
                onChange={(hidden) => {
                  patch({
                    skills: patchAt(character.skills, index, { hidden }),
                  });
                }}
              />
              <Button
                aria-label={`Remove skill ${String(index + 1)}`}
                onClick={() => {
                  patch({ skills: removeAt(character.skills, index) });
                }}
              >
                <span aria-hidden="true">✕</span>
              </Button>
            </div>
          ))}
          <div>
            <Button
              onClick={() => {
                patch({
                  skills: [
                    ...character.skills,
                    { name: "", level: 3, hidden: false },
                  ],
                });
              }}
            >
              Add skill
            </Button>
          </div>
        </div>
      </>
    )}
  </EditorList>
);

const NpcsSection = ({ world, update }: SectionProps) => (
  <EditorList
    items={world.npcs}
    onChange={(npcs) => {
      update({ npcs });
    }}
    create={emptyNpc}
    addLabel="NPC"
    getKey={(npc) => npc.id}
    title={(npc) => npc.name}
    description="Non-player characters. The AI only sees the brief summary until a character first appears in the story; after that it gets the full details."
  >
    {(npc, _, patch) => (
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="NPC name"
          value={npc.name}
          onChange={(name) => {
            patch({ name });
          }}
        />
        <TextField
          label="Other names"
          hint="Comma-separated aliases."
          value={npc.aliases}
          onChange={(aliases) => {
            patch({ aliases });
          }}
        />
        <TextAreaField
          className="col-span-2"
          label="Brief summary"
          value={npc.summary}
          onChange={(summary) => {
            patch({ summary });
          }}
        />
        <TextAreaField
          className="col-span-2"
          label="Details"
          value={npc.detail}
          onChange={(detail) => {
            patch({ detail });
          }}
        />
        <TextAreaField
          label="Appearance"
          value={npc.appearance}
          onChange={(appearance) => {
            patch({ appearance });
          }}
        />
        <TextAreaField
          label="Location"
          value={npc.location}
          onChange={(location) => {
            patch({ location });
          }}
        />
        <TextAreaField
          className="col-span-2"
          label="Secret"
          hint="Known to the AI, never revealed directly."
          value={npc.secret}
          onChange={(secret) => {
            patch({ secret });
          }}
        />
      </div>
    )}
  </EditorList>
);

const LoreSection = ({ world, update }: SectionProps) => (
  <EditorList
    items={world.keywordBlocks}
    onChange={(keywordBlocks) => {
      update({ keywordBlocks });
    }}
    create={() => ({ id: newId(), keywords: "", content: "" })}
    addLabel="Keyword block"
    getKey={(block) => block.id}
    title={(block) => block.keywords}
    description="Keyword instruction blocks (lorebook). When a keyword appears in the player's action or the recent story, the content is sent to the AI for the next three turns."
  >
    {(block, _, patch) => (
      <>
        <TextField
          label="Keywords"
          hint="Comma-separated, case-insensitive whole words."
          value={block.keywords}
          onChange={(keywords) => {
            patch({ keywords });
          }}
        />
        <TextAreaField
          label="Lore"
          value={block.content}
          onChange={(content) => {
            patch({ content });
          }}
        />
      </>
    )}
  </EditorList>
);

const TrackedItemsSection = ({ world, update }: SectionProps) => (
  <EditorList
    items={world.trackedItems}
    onChange={(trackedItems) => {
      update({ trackedItems });
    }}
    create={emptyTrackedItem}
    addLabel="Tracked item"
    getKey={(item) => item.id}
    title={(item) => item.name}
    description="Values like health, gold or inventory. The AI can update them each turn, and triggers can read and change them."
  >
    {(item, _, patch) => (
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="Item name"
          value={item.name}
          onChange={(name) => {
            patch({ name });
          }}
        />
        <TextField
          label="Variable name"
          hint={`Use as <<$${item.varName || "name"}>>`}
          value={item.varName}
          onChange={(varName) => {
            patch({ varName: varName.replace(/\W+/g, "_").toLowerCase() });
          }}
        />
        <TextAreaField
          className="col-span-2"
          label="Item description"
          value={item.description}
          onChange={(description) => {
            patch({ description });
          }}
        />
        <ChoiceField
          label="Type"
          items={[
            { value: "number", label: "Number" },
            { value: "text", label: "Text" },
          ]}
          value={item.type}
          onChange={(type) => {
            patch({ type: type === "text" ? "text" : "number" });
          }}
        />
        <ChoiceField
          label="Visibility"
          items={TRACKED_VISIBILITY.map((value) => ({
            value,
            label: VISIBILITY_LABELS[value],
          }))}
          value={item.visibility}
          onChange={(value) => {
            const visibility = TRACKED_VISIBILITY.find((v) => v === value);

            if (visibility) {
              patch({ visibility });
            }
          }}
        />
        <TextAreaField
          className="col-span-2"
          label="Initial value"
          value={item.initialValue}
          onChange={(initialValue) => {
            patch({ initialValue });
          }}
        />
        {world.characters.length > 1
          ? world.characters.map((character) => (
              <TextField
                key={character.id}
                label={`Initial value for ${character.name}`}
                hint="Empty uses the default."
                value={item.characterInitialValues[character.id] ?? ""}
                onChange={(value) => {
                  const rest = Object.fromEntries(
                    Object.entries(item.characterInitialValues).filter(
                      ([id]) => id !== character.id,
                    ),
                  );

                  patch({
                    characterInitialValues: value
                      ? { ...rest, [character.id]: value }
                      : rest,
                  });
                }}
              />
            ))
          : null}
        <SwitchField
          className="col-span-2"
          label="The AI updates this automatically"
          hint="Needs Everyone or AI-only visibility."
          checked={item.autoUpdate}
          onChange={(autoUpdate) => {
            patch({ autoUpdate });
          }}
        />
        {item.autoUpdate ? (
          <TextAreaField
            className="col-span-2"
            label="Update instructions"
            value={item.updateInstructions}
            onChange={(updateInstructions) => {
              patch({ updateInstructions });
            }}
          />
        ) : null}
      </div>
    )}
  </EditorList>
);

const EndConditionEditor = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: EndCondition;
  onChange: (value: EndCondition) => void;
}) => (
  <Card className="flex flex-col gap-4">
    <SwitchField
      label={`Enable ${label.toLowerCase()}`}
      checked={value.enabled}
      onChange={(enabled) => {
        onChange({ ...value, enabled });
      }}
    />
    {value.enabled ? (
      <>
        <TextAreaField
          label={`${label} condition`}
          hint="Judged by the AI every turn."
          value={value.condition}
          onChange={(condition) => {
            onChange({ ...value, condition });
          }}
        />
        <TextAreaField
          label={`${label} text`}
          hint="Shown to the player when the playthrough ends."
          value={value.text}
          onChange={(text) => {
            onChange({ ...value, text });
          }}
        />
      </>
    ) : null}
  </Card>
);

const EndingsSection = ({ world, update }: SectionProps) => (
  <div className="flex flex-col gap-4">
    <EndConditionEditor
      label="Victory"
      value={world.victory}
      onChange={(victory) => {
        update({ victory });
      }}
    />
    <EndConditionEditor
      label="Defeat"
      value={world.defeat}
      onChange={(defeat) => {
        update({ defeat });
      }}
    />
  </div>
);

const SECTIONS = [
  { value: "basics", label: "Basics", Component: BasicsSection },
  { value: "story", label: "Story", Component: StorySection },
  {
    value: "instructions",
    label: "Instructions",
    Component: InstructionsSection,
  },
  { value: "characters", label: "Characters", Component: CharactersSection },
  { value: "npcs", label: "NPCs", Component: NpcsSection },
  { value: "lore", label: "Lore", Component: LoreSection },
  { value: "tracked", label: "Tracked items", Component: TrackedItemsSection },
  {
    value: "triggers",
    label: "Triggers",
    Component: ({ world, update }: SectionProps) => (
      <TriggersSection
        world={world}
        onChange={(triggers) => {
          update({ triggers });
        }}
      />
    ),
  },
  { value: "endings", label: "Endings", Component: EndingsSection },
] as const;

export const Editor = ({
  worldId,
  initial,
}: {
  worldId: string;
  initial: World;
}) => {
  const { navigate } = useRouter();
  const queryClient = useQueryClient();
  const [world, setWorld] = useState(initial);
  const [dirty, setDirty] = useState(false);

  const update = (patch: Partial<World>) => {
    setWorld((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const save = useMutation({
    mutationFn: () => window.api.worlds.update(worldId, world),
    onSuccess: async (saved) => {
      setDirty(false);
      queryClient.setQueryData(["world", worldId], saved);
      await queryClient.invalidateQueries({ queryKey: ["worlds"] });
    },
  });
  const remove = useMutation({
    mutationFn: () => window.api.worlds.remove(worldId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["worlds"] });
      navigate({ name: "home" });
    },
  });
  const exportJson = useMutation({
    mutationFn: () => window.api.worlds.exportJson(worldId),
  });

  return (
    <Tabs defaultValue="basics" orientation="vertical" className="flex h-full">
      <TabsList
        aria-label="World sections"
        className="flex w-52 shrink-0 flex-col items-stretch gap-1 border-r border-stone-800 p-3"
      >
        {SECTIONS.map((section) => (
          <TabsTab
            key={section.value}
            value={section.value}
            className="justify-start"
          >
            {section.label}
          </TabsTab>
        ))}
      </TabsList>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 px-6 py-3">
          <h1 className="truncate font-serif text-xl font-semibold">
            {world.title}
          </h1>
          <div className="flex shrink-0 gap-2">
            <Button
              onClick={() => {
                // Not returned: the button would stay pending until the dialog is answered
                void confirmDelete({
                  title: `Delete ${world.title}?`,
                  description:
                    "The world is deleted. Playthroughs you started from it are kept.",
                }).then((yes) => {
                  if (yes) {
                    remove.mutate();
                  }
                });
              }}
            >
              Delete world
            </Button>
            <Button
              disabled={dirty}
              onClick={() => exportJson.mutateAsync().catch(() => undefined)}
            >
              Export JSON
            </Button>
            <Button
              disabled={dirty || world.characters.length === 0}
              onClick={() => {
                navigate({ name: "start", worldId });
              }}
            >
              Play
            </Button>
            <span role="status" className="self-center text-xs text-stone-400">
              {dirty ? "Unsaved changes" : "All changes saved"}
            </span>
            <Button
              data-variant="solid"
              disabled={!dirty}
              onClick={() => save.mutateAsync().catch(() => undefined)}
            >
              Save world
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto flex max-w-4xl flex-col gap-4">
            <ErrorMessage
              error={save.error ?? remove.error ?? exportJson.error}
            />
            {SECTIONS.map(({ value, label, Component }) => (
              <TabsPanel
                key={value}
                value={value}
                className="flex flex-col gap-4"
              >
                <h2 className="sr-only">{label}</h2>
                <Component world={world} update={update} />
              </TabsPanel>
            ))}
          </div>
        </div>
      </div>
    </Tabs>
  );
};

export const WorldEditorPage = ({ worldId }: { worldId: string }) => {
  const world = useQuery({
    queryKey: ["world", worldId],
    queryFn: () => window.api.worlds.get(worldId),
  });

  if (world.error) {
    return (
      <div className="p-6">
        <ErrorMessage error={world.error} />
      </div>
    );
  }

  return world.data ? (
    <Editor worldId={worldId} initial={world.data.data} />
  ) : null;
};
