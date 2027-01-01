import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import "./StudioFields.css";

/**
 * The Studio's picture size: one of the sizes on offer, or Custom, with its
 * width and height typed in pixels. A custom size is what the picture is
 * made at, for the board, the downloads and the brand kit alike.
 */

export interface StudioSize {
  h: number;
  label: string;
  w: number;
}

const CUSTOM = "custom";
const MIN_SIDE = 16;
const MAX_SIDE = 8000;

const sideOf = (raw: string, fallback: number) => {
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && raw.trim() !== ""
    ? Math.min(MAX_SIDE, Math.max(MIN_SIDE, n))
    : fallback;
};

function SideInput({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (next: number) => void;
  value: number;
}) {
  // What is being typed, kept as text until it is a size.
  const [typing, setTyping] = useState<string | null>(null);
  const commit = (raw: string) => {
    onChange(sideOf(raw, value));
    setTyping(null);
  };
  return (
    <input
      aria-label={`${label} in pixels`}
      className="studio__number"
      inputMode="numeric"
      onBlur={(e) => commit(e.target.value)}
      onChange={(e) => setTyping(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          commit(e.currentTarget.value);
        }
      }}
      type="text"
      value={typing ?? String(value)}
    />
  );
}

export function StudioSizeField({
  custom,
  index,
  label = "Size",
  onCustom,
  onIndex,
  sizes,
}: {
  /** The typed size, when Custom is picked. */
  custom: { h: number; w: number } | null;
  index: number;
  /** Its name, where it isn't the only size there is to pick. */
  label?: string;
  onCustom: (next: { h: number; w: number } | null) => void;
  onIndex: (next: number) => void;
  sizes: readonly StudioSize[];
}) {
  const picked = custom ? CUSTOM : String(index);
  const from = sizes[index] ?? sizes[0];
  return (
    <>
      <div className="studio__field studio__field--select">
        <span>{label}</span>
        <Select
          items={[
            ...sizes.map((s, i) => ({ label: s.label, value: String(i) })),
            { label: "Custom size", value: CUSTOM },
          ]}
          onValueChange={(next) => {
            if (next === CUSTOM) {
              onCustom(custom ?? { h: from?.h ?? 1080, w: from?.w ?? 1080 });
            } else if (next !== null) {
              onCustom(null);
              onIndex(Number(next));
            }
          }}
          value={picked}
        >
          <SelectTrigger aria-label={label} size="sm" tone="board">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sizes.map((s, i) => (
              <SelectItem key={s.label} value={String(i)}>
                {s.label}
              </SelectItem>
            ))}
            <SelectItem value={CUSTOM}>Custom size</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {custom ? (
        <div className="studio__field studio__field--size">
          <span>Width × height (px)</span>
          <SideInput
            label="Width"
            onChange={(w) => onCustom({ ...custom, w })}
            value={custom.w}
          />
          <SideInput
            label="Height"
            onChange={(h) => onCustom({ ...custom, h })}
            value={custom.h}
          />
        </div>
      ) : null}
    </>
  );
}
