import { type PointerEvent, type ReactNode, useRef } from "react";
import { Segmented } from "../../components/admin/Segmented";
import { Input } from "../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
// The review editor's field rules first: the builder's refine them.
import "../../components/admin/ReviewConceptsEditor.css";
import "./PageFields.css";

export function PageField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="page-builder__field">
      <span>{label}</span>
      {children}
    </div>
  );
}

export function PageNumber({
  label,
  value,
  onChange,
  min = 0,
  max = 12_000,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="page-builder__field">
      <ScrubLabel
        label={label}
        onChange={(next) => onChange(Math.max(min, Math.min(max, next)))}
        value={value}
      />
      <Input
        aria-label={label}
        face="numeric"
        max={max}
        min={min}
        onChange={(e) => {
          const number = Number(e.target.value);
          if (Number.isFinite(number)) {
            onChange(Math.max(min, Math.min(max, number)));
          }
        }}
        size="sm"
        tone="board"
        type="number"
        value={value}
      />
    </div>
  );
}

/** A number that may be left empty: empty hands back undefined. */
export function PageOptionalNumber({
  label,
  max = 12_000,
  onChange,
  placeholder,
  value,
}: {
  label: string;
  max?: number;
  onChange: (value: number | undefined) => void;
  placeholder?: string;
  value: number | undefined;
}) {
  return (
    <div className="page-builder__field">
      <span>{label}</span>
      <Input
        aria-label={label}
        face="numeric"
        max={max}
        min={0}
        onChange={(e) => {
          const number = e.target.valueAsNumber;
          onChange(
            e.target.value === "" || !Number.isFinite(number)
              ? undefined
              : Math.max(0, Math.min(max, number))
          );
        }}
        placeholder={placeholder}
        size="sm"
        tone="board"
        type="number"
        value={value ?? ""}
      />
    </div>
  );
}

/**
 * A number's label is a handle: drag it sideways to change the value, a
 * unit a pixel, ten with ⇧, as Framer's and Figma's inspectors do.
 */
function ScrubLabel({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const from = useRef<{ value: number; x: number } | null>(null);
  const move = (event: PointerEvent<HTMLSpanElement>) => {
    const start = from.current;
    if (!start) {
      return;
    }
    const step = event.shiftKey ? 10 : 1;
    const next = start.value + Math.round((event.clientX - start.x) * step);
    if (next !== value) {
      onChange(next);
    }
  };
  const end = () => {
    from.current = null;
  };
  return (
    <span
      className="page-builder__scrub"
      onPointerCancel={end}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        from.current = { value, x: event.clientX };
      }}
      onPointerMove={move}
      onPointerUp={end}
    >
      {label}
    </span>
  );
}

export function PageSelect({
  label,
  value,
  options,
  onOpenChange,
  onChange,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onOpenChange?: (open: boolean) => void;
  onChange: (value: string) => void;
}) {
  return (
    <div className="page-builder__field">
      <span>{label}</span>
      <Select
        items={options}
        onOpenChange={onOpenChange}
        onValueChange={(next) => {
          if (next !== null) {
            onChange(next);
          }
        }}
        value={value}
      >
        <SelectTrigger aria-label={label} size="sm" tone="board">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** A choice of a few as a row of buttons (Segmented), with its name. */
export function PageSegmented<T extends string>(props: {
  label: string;
  onChange: (value: T) => void;
  options: { label: string; title?: string; value: T }[];
  value: T;
}) {
  return (
    <div className="page-builder__field">
      <span>{props.label}</span>
      <Segmented {...props} />
    </div>
  );
}
