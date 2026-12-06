import {
  emptyTrigger,
  TRACKED_CONDITION_OPS,
  type Trigger,
  type World,
} from "@shared/world";
import { Button } from "@ui-sdk/react/button";
import { EditorList, patchAt, removeAt } from "../../components/editor-list";
import {
  CheckboxGroupField,
  ChoiceField,
  NumberField,
  SwitchField,
  TextAreaField,
  TextField,
} from "../../components/ui";

const OP_ITEMS = TRACKED_CONDITION_OPS.map((op) => ({
  value: op,
  label: {
    at_least: "is at least",
    at_most: "is at most",
    is_exactly: "is exactly",
    contains: "contains",
    not_contains: "does not contain",
  }[op],
}));

const ACTIONS = ["set", "add", "subtract"] as const;
const ACTION_ITEMS = [
  { value: "set", label: "set to" },
  { value: "add", label: "add" },
  { value: "subtract", label: "subtract" },
];

const ENDINGS = ["no", "victory", "defeat"] as const;
const ENDING_ITEMS = [
  { value: "no", label: "No" },
  { value: "victory", label: "Yes, with victory" },
  { value: "defeat", label: "Yes, with defeat" },
];

const TriggerEditor = ({
  trigger,
  world,
  patch,
}: {
  trigger: Trigger;
  world: World;
  patch: (patch: Partial<Trigger>) => void;
}) => {
  const { conditions, effects } = trigger;
  const setConditions = (value: Partial<Trigger["conditions"]>) => {
    patch({ conditions: { ...conditions, ...value } });
  };
  const setEffects = (value: Partial<Trigger["effects"]>) => {
    patch({ effects: { ...effects, ...value } });
  };
  const otherTriggers = world.triggers
    .filter((other) => other.id !== trigger.id)
    .map((other) => ({ value: other.id, label: other.name }));
  const itemChoices = world.trackedItems.map((item) => ({
    value: item.id,
    label: item.name || item.varName || "Untitled item",
  }));
  const firstItem = world.trackedItems[0];

  return (
    <div className="flex flex-col gap-4">
      <TextField
        label="Trigger name"
        value={trigger.name}
        onChange={(name) => {
          patch({ name });
        }}
      />
      <div className="flex flex-wrap gap-6">
        <SwitchField
          label="Can fire more than once"
          checked={trigger.canTriggerMoreThanOnce}
          onChange={(canTriggerMoreThanOnce) => {
            patch({ canTriggerMoreThanOnce });
          }}
        />
        <SwitchField
          label="Fire at start of playthrough"
          checked={trigger.triggerOnStartOfGame}
          onChange={(triggerOnStartOfGame) => {
            patch({ triggerOnStartOfGame });
          }}
        />
      </div>

      <fieldset className="flex flex-col gap-4 rounded-md border border-stone-800 p-4">
        <legend className="px-1 text-sm font-semibold text-amber-400">
          Conditions (all must be true)
        </legend>
        <TextField
          label="Event (judged by the AI)"
          hint="Leave empty for no event condition. Example: “the player enters the lighthouse”."
          value={conditions.event}
          onChange={(event) => {
            setConditions({ event });
          }}
        />
        <div className="grid grid-cols-2 gap-4">
          <NumberField
            label="On or after turn"
            hint="0 means any turn."
            min={0}
            value={conditions.minTurn}
            onChange={(minTurn) => {
              setConditions({ minTurn: Math.floor(minTurn) });
            }}
          />
          <NumberField
            label="Random chance (%)"
            min={1}
            max={100}
            value={conditions.randomChance}
            onChange={(randomChance) => {
              setConditions({ randomChance: Math.floor(randomChance) });
            }}
          />
        </div>

        {world.characters.length > 1 ? (
          <CheckboxGroupField
            label="Only for characters"
            hint="None checked means any character."
            items={world.characters.map((character) => ({
              value: character.id,
              label: character.name,
            }))}
            value={conditions.characterIds}
            onChange={(characterIds) => {
              setConditions({ characterIds });
            }}
          />
        ) : null}

        {firstItem ? (
          <div className="flex flex-col gap-3">
            <ChoiceField
              className="max-w-xs"
              label="Tracked item conditions"
              items={[
                { value: "and", label: "All must match" },
                { value: "or", label: "Any may match" },
              ]}
              value={conditions.trackedItemsMode}
              onChange={(mode) => {
                setConditions({
                  trackedItemsMode: mode === "or" ? "or" : "and",
                });
              }}
            />
            {conditions.trackedItems.map((condition, index) => {
              const label = `Condition ${String(index + 1)}`;

              return (
                <div
                  // eslint-disable-next-line @eslint-react/no-array-index-key -- conditions have no stable id
                  key={index}
                  className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2"
                >
                  <ChoiceField
                    label={`${label} item`}
                    items={itemChoices}
                    value={condition.itemId}
                    onChange={(itemId) => {
                      setConditions({
                        trackedItems: patchAt(conditions.trackedItems, index, {
                          itemId,
                        }),
                      });
                    }}
                  />
                  <ChoiceField
                    label={`${label} comparison`}
                    items={OP_ITEMS}
                    value={condition.op}
                    onChange={(value) => {
                      const op = TRACKED_CONDITION_OPS.find((v) => v === value);

                      if (op) {
                        setConditions({
                          trackedItems: patchAt(
                            conditions.trackedItems,
                            index,
                            { op },
                          ),
                        });
                      }
                    }}
                  />
                  <TextField
                    label={`${label} value`}
                    value={condition.value}
                    onChange={(value) => {
                      setConditions({
                        trackedItems: patchAt(conditions.trackedItems, index, {
                          value,
                        }),
                      });
                    }}
                  />
                  <Button
                    aria-label={`Remove ${label.toLowerCase()}`}
                    onClick={() => {
                      setConditions({
                        trackedItems: removeAt(conditions.trackedItems, index),
                      });
                    }}
                  >
                    <span aria-hidden="true">✕</span>
                  </Button>
                </div>
              );
            })}
            <div>
              <Button
                onClick={() => {
                  setConditions({
                    trackedItems: [
                      ...conditions.trackedItems,
                      { itemId: firstItem.id, op: "at_least", value: "" },
                    ],
                  });
                }}
              >
                Add tracked item condition
              </Button>
            </div>
          </div>
        ) : null}

        {otherTriggers.length > 0 ? (
          <div className="grid grid-cols-2 gap-4">
            <CheckboxGroupField
              label="Requires these to have fired"
              items={otherTriggers}
              value={conditions.prerequisites}
              onChange={(prerequisites) => {
                setConditions({ prerequisites });
              }}
            />
            <CheckboxGroupField
              label="Blocked if these have fired"
              items={otherTriggers}
              value={conditions.blockers}
              onChange={(blockers) => {
                setConditions({ blockers });
              }}
            />
          </div>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-md border border-stone-800 p-4">
        <legend className="px-1 text-sm font-semibold text-amber-400">
          Effects
        </legend>
        <TextAreaField
          label="Scripted text"
          hint="Shown to the player after the story text."
          value={effects.scriptedText}
          onChange={(scriptedText) => {
            setEffects({ scriptedText });
          }}
        />
        <TextAreaField
          label="Guidance for the AI next turn"
          value={effects.giveGuidance}
          onChange={(giveGuidance) => {
            setEffects({ giveGuidance });
          }}
        />
        <TextAreaField
          label="Add secret info"
          value={effects.addSecretInfo}
          onChange={(addSecretInfo) => {
            setEffects({ addSecretInfo });
          }}
        />
        <div className="grid grid-cols-2 gap-4">
          <TextAreaField
            label="Change objective"
            value={effects.changeObjective}
            onChange={(changeObjective) => {
              setEffects({ changeObjective });
            }}
          />
          <TextAreaField
            label="Change author style"
            value={effects.changeAuthorStyle}
            onChange={(changeAuthorStyle) => {
              setEffects({ changeAuthorStyle });
            }}
          />
          <TextAreaField
            label="Replace background"
            value={effects.changeBackground}
            onChange={(changeBackground) => {
              setEffects({ changeBackground });
            }}
          />
          <TextAreaField
            label="Replace main instructions"
            value={effects.changeInstructions}
            onChange={(changeInstructions) => {
              setEffects({ changeInstructions });
            }}
          />
        </div>
        <TextAreaField
          label="Add or replace an instruction block"
          hint="Adds this trigger's block to the instructions, or replaces it if already added."
          value={effects.instructionBlock?.content ?? ""}
          onChange={(content) => {
            setEffects({
              instructionBlock: content
                ? { id: effects.instructionBlock?.id ?? trigger.id, content }
                : null,
            });
          }}
        />

        {firstItem ? (
          <div className="flex flex-col gap-3">
            <h4 className="text-sm font-medium text-stone-300">
              Change tracked items
            </h4>
            {effects.setTrackedItems.map((effect, index) => {
              const label = `Change ${String(index + 1)}`;

              return (
                <div
                  // eslint-disable-next-line @eslint-react/no-array-index-key -- effects have no stable id
                  key={index}
                  className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2"
                >
                  <ChoiceField
                    label={`${label} item`}
                    items={itemChoices}
                    value={effect.itemId}
                    onChange={(itemId) => {
                      setEffects({
                        setTrackedItems: patchAt(
                          effects.setTrackedItems,
                          index,
                          { itemId },
                        ),
                      });
                    }}
                  />
                  <ChoiceField
                    label={`${label} action`}
                    items={ACTION_ITEMS}
                    value={effect.action}
                    onChange={(value) => {
                      const action = ACTIONS.find((v) => v === value);

                      if (action) {
                        setEffects({
                          setTrackedItems: patchAt(
                            effects.setTrackedItems,
                            index,
                            { action },
                          ),
                        });
                      }
                    }}
                  />
                  <TextField
                    label={`${label} value`}
                    value={effect.value}
                    onChange={(value) => {
                      setEffects({
                        setTrackedItems: patchAt(
                          effects.setTrackedItems,
                          index,
                          { value },
                        ),
                      });
                    }}
                  />
                  <Button
                    aria-label={`Remove ${label.toLowerCase()}`}
                    onClick={() => {
                      setEffects({
                        setTrackedItems: removeAt(
                          effects.setTrackedItems,
                          index,
                        ),
                      });
                    }}
                  >
                    <span aria-hidden="true">✕</span>
                  </Button>
                </div>
              );
            })}
            <div>
              <Button
                onClick={() => {
                  setEffects({
                    setTrackedItems: [
                      ...effects.setTrackedItems,
                      { itemId: firstItem.id, action: "set", value: "" },
                    ],
                  });
                }}
              >
                Add tracked item change
              </Button>
            </div>
          </div>
        ) : null}

        <ChoiceField
          className="max-w-xs"
          label="Ends the playthrough"
          items={ENDING_ITEMS}
          value={effects.endsGame}
          onChange={(value) => {
            const endsGame = ENDINGS.find((v) => v === value);

            if (endsGame) {
              setEffects({ endsGame });
            }
          }}
        />
      </fieldset>
    </div>
  );
};

export const TriggersSection = ({
  world,
  onChange,
}: {
  world: World;
  onChange: (triggers: Trigger[]) => void;
}) => (
  <EditorList
    items={world.triggers}
    onChange={onChange}
    create={emptyTrigger}
    addLabel="Trigger"
    getKey={(trigger) => trigger.id}
    title={(trigger) => trigger.name}
    description="Triggers are checked in order at the end of every turn. When all of a trigger's conditions are true, its effects are applied."
  >
    {(trigger, _, patch) => (
      <TriggerEditor trigger={trigger} world={world} patch={patch} />
    )}
  </EditorList>
);
