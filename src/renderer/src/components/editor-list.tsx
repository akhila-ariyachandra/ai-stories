import { Button } from "@ui-sdk/react/button";
import type { ReactNode } from "react";
import { Card } from "./ui";

export const patchAt = <T,>(list: T[], index: number, patch: Partial<T>): T[] =>
  list.map((item, i) => (i === index ? { ...item, ...patch } : item));

export const removeAt = <T,>(list: T[], index: number): T[] =>
  list.filter((_, i) => i !== index);

const move = <T,>(list: T[], from: number, to: number): T[] => {
  const next = [...list];
  const [item] = next.splice(from, 1);

  if (item !== undefined) {
    next.splice(to, 0, item);
  }

  return next;
};

type EditorListProps<T> = {
  items: T[];
  onChange: (items: T[]) => void;
  create: () => T;
  addLabel: string;
  title: (item: T, index: number) => string;
  getKey: (item: T) => string;
  description?: ReactNode;
  children: (
    item: T,
    index: number,
    patch: (patch: Partial<T>) => void,
  ) => ReactNode;
};

export const EditorList = <T,>({
  items,
  onChange,
  create,
  addLabel,
  title,
  getKey,
  description,
  children,
}: EditorListProps<T>) => (
  <div className="flex flex-col gap-3">
    {description ? (
      <p className="text-sm text-stone-400">{description}</p>
    ) : null}
    {items.map((item, index) => {
      const name = title(item, index) || `Untitled ${addLabel.toLowerCase()}`;

      return (
        <Card key={getKey(item)} className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium text-stone-100">{name}</h3>
            <div className="flex gap-1">
              <Button
                disabled={index === 0}
                aria-label={`Move ${name} up`}
                onClick={() => {
                  onChange(move(items, index, index - 1));
                }}
              >
                <span aria-hidden="true">↑</span>
              </Button>
              <Button
                disabled={index === items.length - 1}
                aria-label={`Move ${name} down`}
                onClick={() => {
                  onChange(move(items, index, index + 1));
                }}
              >
                <span aria-hidden="true">↓</span>
              </Button>
              <Button
                aria-label={`Remove ${name}`}
                onClick={() => {
                  onChange(removeAt(items, index));
                }}
              >
                Remove
              </Button>
            </div>
          </div>
          {children(item, index, (patch) => {
            onChange(patchAt(items, index, patch));
          })}
        </Card>
      );
    })}
    <div>
      <Button
        onClick={() => {
          onChange([...items, create()]);
        }}
      >
        Add {addLabel.toLowerCase()}
      </Button>
    </div>
  </div>
);
