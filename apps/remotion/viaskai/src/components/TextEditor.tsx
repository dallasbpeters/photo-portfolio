"use client";

import { useState } from "react";
import { StudioTextSchema, type StudioText } from "../../types/copy";

type TextValue = string | string[] | { [key: string]: TextValue };

const labelOf = (key: string): string =>
  key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (letter) => letter.toUpperCase());

const updateAt = (
  value: TextValue,
  path: string[],
  next: string | string[]
): TextValue => {
  const [head, ...rest] = path;
  if (!head) {
    return next;
  }
  if (Array.isArray(value) || typeof value === "string") {
    return value;
  }
  return {
    ...value,
    [head]: rest.length === 0 ? next : updateAt(value[head] ?? {}, rest, next),
  };
};

function TextFields({
  onChange,
  path,
  value,
}: {
  onChange: (path: string[], value: string | string[]) => void;
  path: string[];
  value: TextValue;
}) {
  if (typeof value === "string") {
    return (
      <label className="flex flex-col gap-2 text-sm">
        <span>{labelOf(path.at(-1) ?? "Text")}</span>
        <textarea
          className="min-h-20 rounded-geist border border-unfocused-border-color bg-background px-3 py-2 text-foreground"
          onChange={(event) => onChange(path, event.currentTarget.value)}
          value={value}
        />
      </label>
    );
  }

  if (Array.isArray(value)) {
    return (
      <label className="flex flex-col gap-2 text-sm">
        <span>{labelOf(path.at(-1) ?? "Text")}</span>
        <textarea
          className="min-h-24 rounded-geist border border-unfocused-border-color bg-background px-3 py-2 text-foreground"
          onChange={(event) =>
            onChange(path, event.currentTarget.value.split("\n"))
          }
          value={value.join("\n")}
        />
        <span className="text-xs text-muted-foreground">One item per line</span>
      </label>
    );
  }

  const fields = (
    <div className="grid gap-4 md:grid-cols-2">
      {Object.entries(value).map(([key, child]) => (
        <TextFields
          key={key}
          onChange={onChange}
          path={[...path, key]}
          value={child}
        />
      ))}
    </div>
  );
  // A section's own name is already on its fold, so only the groups inside
  // it need one.
  return path.length > 1 ? (
    <fieldset className="col-span-full flex flex-col gap-3">
      <legend className="mb-2 font-medium text-foreground">
        {labelOf(path.at(-1) ?? "Text")}
      </legend>
      {fields}
    </fieldset>
  ) : (
    fields
  );
}

export function TextEditor({
  onChange,
  value,
}: {
  onChange: (value: StudioText) => void;
  value: StudioText;
}) {
  const [open, setOpen] = useState<string | null>("film");
  const change = (path: string[], next: string | string[]) => {
    const updated = updateAt(value, path, next);
    if (updated && typeof updated === "object" && !Array.isArray(updated)) {
      const parsed = StudioTextSchema.safeParse(updated);
      if (parsed.success) {
        onChange(parsed.data);
      }
    }
  };

  return (
    <section aria-label="Composition text" className="flex flex-col gap-3">
      <h2 className="font-medium text-foreground text-lg">Edit composition text</h2>
      {Object.entries(value).map(([section, fields]) => (
        <details
          className="rounded-geist border border-unfocused-border-color"
          key={section}
          onToggle={(event) =>
            setOpen(event.currentTarget.open ? section : null)
          }
          open={open === section}
        >
          <summary className="cursor-pointer px-4 py-3 font-medium text-foreground">
            {labelOf(section)}
          </summary>
          <div className="border-t border-unfocused-border-color p-4">
            <TextFields
              onChange={change}
              path={[section]}
              value={fields as TextValue}
            />
          </div>
        </details>
      ))}
    </section>
  );
}
