import type { Settings } from "@shared/game";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@ui-sdk/react/button";
import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field";
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@ui-sdk/react/slider";
import { useState } from "react";
import {
  Card,
  ChoiceField,
  ErrorMessage,
  NumberField,
  TextField,
} from "../components/ui";

const SettingsForm = ({ initial }: { initial: Settings }) => {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState(initial);
  const models = useQuery({
    queryKey: ["models", settings.baseUrl],
    queryFn: () => window.api.settings.listModels(settings.baseUrl),
  });
  const save = useMutation({
    mutationFn: (value: Settings) => window.api.settings.update(value),
    onSuccess: (value) => {
      queryClient.setQueryData(["settings"], value);
    },
  });

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const modelItems = (current: string) => {
    const ids = models.data ?? [];
    const all = current && !ids.includes(current) ? [current, ...ids] : ids;

    return all.map((id) => ({ value: id, label: id }));
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <h2 className="font-serif text-lg font-semibold">LM Studio</h2>
        <div className="flex items-end gap-2">
          <TextField
            className="flex-1"
            label="Server URL"
            value={settings.baseUrl}
            onChange={(value) => {
              set("baseUrl", value);
            }}
          />
          <Button onClick={() => models.refetch()}>Refresh models</Button>
        </div>
        <p className="text-xs text-stone-400">
          Start the local server in LM Studio&apos;s Developer tab.
        </p>
        {models.isError ? (
          <ErrorMessage
            error={
              new Error(
                `Couldn't reach LM Studio at ${settings.baseUrl}. Is the server running?`,
              )
            }
          />
        ) : null}
        <ChoiceField
          label="Story model"
          hint="Narrates every turn and generates worlds."
          placeholder="Select a model…"
          items={modelItems(settings.model)}
          value={settings.model}
          onChange={(value) => {
            set("model", value);
          }}
        />
        <ChoiceField
          label="Summary model"
          hint="Optional smaller model that summarizes older turns. Leave empty to use the story model."
          placeholder="Same as story model"
          items={[
            { value: "", label: "Same as story model" },
            ...modelItems(settings.utilityModel),
          ]}
          value={settings.utilityModel}
          onChange={(value) => {
            set("utilityModel", value);
          }}
        />
      </Card>

      <Card className="grid grid-cols-2 gap-4">
        <h2 className="col-span-2 font-serif text-lg font-semibold">
          Generation
        </h2>
        <Field>
          <FieldLabel>Temperature</FieldLabel>
          <Slider
            min={0}
            max={2}
            step={0.05}
            value={settings.temperature}
            onValueChange={(value: number | number[]) => {
              set(
                "temperature",
                Array.isArray(value) ? (value[0] ?? 0) : value,
              );
            }}
          >
            <SliderValue />
            <SliderControl>
              <SliderTrack>
                <SliderIndicator />
                <SliderThumb />
              </SliderTrack>
            </SliderControl>
          </Slider>
          <FieldDescription>
            Higher is more creative, lower is more consistent.
          </FieldDescription>
        </Field>
        <NumberField
          label="Max output tokens per turn"
          min={256}
          step={256}
          value={settings.maxOutputTokens}
          onChange={(value) => {
            set("maxOutputTokens", value);
          }}
        />
        <NumberField
          label="Recent turns kept verbatim"
          hint="Older turns are summarized."
          min={1}
          max={20}
          value={settings.contextTurns}
          onChange={(value) => {
            set("contextTurns", value);
          }}
        />
        <NumberField
          label="Summarize every N turns"
          min={1}
          max={20}
          value={settings.summaryInterval}
          onChange={(value) => {
            set("summaryInterval", value);
          }}
        />
      </Card>

      <ErrorMessage error={save.error} />
      <div className="flex items-center justify-end gap-3">
        {save.isSuccess ? (
          <span role="status" className="text-sm text-stone-400">
            Saved
          </span>
        ) : null}
        <Button
          data-variant="solid"
          onClick={() => save.mutateAsync(settings).catch(() => undefined)}
        >
          Save settings
        </Button>
      </div>
    </div>
  );
};

export const SettingsPage = () => {
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: () => window.api.settings.get(),
  });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <h1 className="font-serif text-2xl font-semibold">Settings</h1>
      <ErrorMessage error={settings.error} />
      {settings.data ? <SettingsForm initial={settings.data} /> : null}
    </div>
  );
};
