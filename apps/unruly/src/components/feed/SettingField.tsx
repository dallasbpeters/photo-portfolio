"use client";
import { Button } from "@/components/kit/Button";
import type { FieldState } from "@/lib/settings";

/**
 * One setting: its box, where its value comes from now (set here, from
 * Vercel, or not set), and for a secret, only its last four characters —
 * typing in the box replaces it, leaving it blank keeps it.
 */

const FROM_LABEL: Record<FieldState["from"], string> = {
  admin: "Set here",
  env: "From Vercel",
  unset: "Not set",
};

export function SettingField({
  hint,
  label,
  name,
  onClear,
  placeholder,
  state,
}: {
  hint?: string;
  label: string;
  name: string;
  onClear: () => void;
  placeholder?: string;
  state: FieldState;
}) {
  const secret = state.value === null;
  const keep = secret && state.hint ? `Leave blank to keep ${state.hint}` : "";
  return (
    <label className="field setting">
      <span className="setting__label">
        {label}
        <span
          className={`stamp ${state.from === "unset" ? "" : "stamp--good"}`}
        >
          {FROM_LABEL[state.from]}
        </span>
        {state.from === "admin" ? (
          <Button onClick={onClear} size="small" variant="teritiary">
            Remove
          </Button>
        ) : null}
      </span>
      {hint ? <span className="field__hint">{hint}</span> : null}
      <input
        autoComplete="off"
        className="input input-primary"
        defaultValue={secret ? "" : (state.value ?? "")}
        name={name}
        placeholder={keep || placeholder}
        spellCheck={false}
        type={secret ? "password" : "text"}
      />
    </label>
  );
}
