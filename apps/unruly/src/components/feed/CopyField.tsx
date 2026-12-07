"use client";
import { useId, useState } from "react";
import { Button } from "@/components/kit/Button";

/** A value to hand to someone else: shown read-only, with a Copy button. */
export function CopyField({
  label,
  lines,
  value,
}: {
  label: string;
  /** Rows for a value of several lines. */
  lines?: number;
  value: string;
}) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard
      .writeText(value)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => setCopied(false));
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="copy">
        {lines ? (
          <textarea
            className="input textarea-primary copy__value"
            id={id}
            readOnly
            rows={lines}
            spellCheck={false}
            value={value}
          />
        ) : (
          <input
            className="input input-primary copy__value"
            id={id}
            readOnly
            spellCheck={false}
            value={value}
          />
        )}
        <Button onClick={copy} variant="teritiary">
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}
