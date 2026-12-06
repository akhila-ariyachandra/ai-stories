import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  createConfirm,
} from "@ui-sdk/react/alert-dialog";
import {
  Checkbox,
  CheckboxGroup,
  CheckboxIndicator,
} from "@ui-sdk/react/checkbox";
import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from "@ui-sdk/react/number-input";
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { Textarea } from "@ui-sdk/react/textarea";
import { cn } from "cn";
import type { ReactNode } from "react";

type BaseFieldProps = {
  label: string;
  hint?: ReactNode;
  className?: string;
};

export const TextField = ({
  label,
  hint,
  className,
  value,
  onChange,
  placeholder,
}: BaseFieldProps & {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) => (
  <Field className={className}>
    <FieldLabel>{label}</FieldLabel>
    <Input value={value} onValueChange={onChange} placeholder={placeholder} />
    {hint ? <FieldDescription>{hint}</FieldDescription> : null}
  </Field>
);

export const TextAreaField = ({
  label,
  hint,
  className,
  value,
  onChange,
  placeholder,
}: BaseFieldProps & {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) => (
  <Field className={className}>
    <FieldLabel>{label}</FieldLabel>
    <Textarea
      autoResize
      className="max-h-128"
      value={value}
      onValueChange={onChange}
      placeholder={placeholder}
    />
    {hint ? <FieldDescription>{hint}</FieldDescription> : null}
  </Field>
);

export const NumberField = ({
  label,
  hint,
  className,
  value,
  onChange,
  min,
  max,
  step,
}: BaseFieldProps & {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) => (
  <Field className={className}>
    <FieldLabel>{label}</FieldLabel>
    <NumberInput
      value={value}
      min={min}
      max={max}
      step={step}
      onValueChange={(next) => {
        if (next !== null) {
          onChange(next);
        }
      }}
    >
      <NumberInputGroup>
        <NumberInputDecrement aria-label="Decrease" />
        <NumberInputControl />
        <NumberInputIncrement aria-label="Increase" />
      </NumberInputGroup>
    </NumberInput>
    {hint ? <FieldDescription>{hint}</FieldDescription> : null}
  </Field>
);

export type Choice = { value: string; label: string };

export const ChoiceField = ({
  label,
  hint,
  className,
  value,
  onChange,
  items,
  placeholder,
}: BaseFieldProps & {
  value: string;
  onChange: (value: string) => void;
  items: Choice[];
  placeholder?: string;
}) => (
  <Field className={className}>
    <FieldLabel>{label}</FieldLabel>
    <Select
      items={items}
      value={value || null}
      placeholder={placeholder}
      onValueChange={(next) => {
        onChange(typeof next === "string" ? next : "");
      }}
    >
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent />
    </Select>
    {hint ? <FieldDescription>{hint}</FieldDescription> : null}
  </Field>
);

export const SwitchField = ({
  label,
  hint,
  className,
  checked,
  onChange,
}: BaseFieldProps & {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <Field className={className}>
    <Switch checked={checked} onCheckedChange={onChange}>
      <SwitchThumb />
    </Switch>
    <FieldLabel>{label}</FieldLabel>
    {hint ? <FieldDescription>{hint}</FieldDescription> : null}
  </Field>
);

export const CheckboxField = ({
  label,
  className,
  checked,
  onChange,
}: Omit<BaseFieldProps, "hint"> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <Field className={className}>
    <Checkbox
      checked={checked}
      onCheckedChange={(next) => {
        onChange(next === true);
      }}
    >
      <CheckboxIndicator />
    </Checkbox>
    <FieldLabel>{label}</FieldLabel>
  </Field>
);

export const CheckboxGroupField = ({
  label,
  hint,
  className,
  value,
  onChange,
  items,
}: BaseFieldProps & {
  value: string[];
  onChange: (value: string[]) => void;
  items: Choice[];
}) => (
  <Field className={className}>
    <FieldLabel>{label}</FieldLabel>
    <CheckboxGroup
      className="flex flex-wrap gap-x-4 gap-y-2"
      value={value}
      onValueChange={onChange}
    >
      {items.map((item) => (
        <label
          key={item.value}
          className="flex items-center gap-2 text-sm text-stone-300"
        >
          <Checkbox value={item.value}>
            <CheckboxIndicator />
          </Checkbox>
          {item.label}
        </label>
      ))}
    </CheckboxGroup>
    {hint ? <FieldDescription>{hint}</FieldDescription> : null}
  </Field>
);

export const Card = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "rounded-lg border border-stone-800 bg-stone-900/60 p-4",
      className,
    )}
  >
    {children}
  </div>
);

export const ErrorMessage = ({ error }: { error: unknown }) =>
  error ? (
    <p
      role="alert"
      className="rounded-md border border-red-900 bg-red-950/50 px-3 py-2 text-sm text-red-200"
    >
      {error instanceof Error
        ? error.message.replace(
            /^Error invoking remote method '[^']+': (Error: )?/,
            "",
          )
        : "Something went wrong"}
    </p>
  ) : null;

export const Spinner = () => (
  <span
    aria-hidden="true"
    className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
  />
);

type ConfirmPayload = {
  title: string;
  description: string;
  confirmLabel: string;
  /** What confirming does, shown to an agent that must ask the person first */
  agentConfirm: string;
};

export const confirmDestructive = createConfirm<ConfirmPayload>();

export const confirmDelete = (
  payload: Omit<ConfirmPayload, "confirmLabel" | "agentConfirm">,
): Promise<boolean> =>
  confirmDestructive({
    ...payload,
    confirmLabel: "Delete forever",
    agentConfirm: "Permanently deletes it. This can't be undone.",
  });

export const ConfirmHost = () => (
  <AlertDialog controller={confirmDestructive.controller}>
    <AlertDialogBackdrop />
    <AlertDialogContent<ConfirmPayload>>
      {(state) => (
        <>
          <AlertDialogTitle>{state.payload?.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {state.payload?.description}
          </AlertDialogDescription>
          <div className="flex justify-end gap-2">
            <AlertDialogClose>Cancel</AlertDialogClose>
            <AlertDialogClose
              data-variant="destructive"
              value="confirm"
              data-agent-confirm={state.payload?.agentConfirm}
            >
              {state.payload?.confirmLabel}
            </AlertDialogClose>
          </div>
        </>
      )}
    </AlertDialogContent>
  </AlertDialog>
);
