import type { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

/**
 * The app's Select for a plain list of choices: what a native <select> with
 * <option>s used to be, drawn and behaving like every other menu here. The
 * app has no native selects; reach for this (or Select itself, for custom
 * rows) instead.
 *
 * Values are strings, as they were on the native element; a caller with
 * numbers converts at the edge. A value that matches no option shows the
 * placeholder, which is how an "action" menu (pick one to apply it, then
 * reset) is written: value "" and a placeholder naming the action.
 */

export interface SelectOption {
  disabled?: boolean;
  label: ReactNode;
  value: string;
}

type TriggerProps = Parameters<typeof SelectTrigger>[0];

export function OptionSelect({
  "aria-label": ariaLabel,
  disabled,
  id,
  onValueChange,
  options,
  placeholder,
  size,
  tone,
  value,
  width,
}: {
  "aria-label"?: string;
  disabled?: boolean;
  id?: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: ReactNode;
  size?: TriggerProps["size"];
  tone?: TriggerProps["tone"];
  value: string;
  width?: TriggerProps["width"];
}) {
  return (
    <Select
      disabled={disabled}
      items={options.map((o) => ({ label: o.label, value: o.value }))}
      onValueChange={(next) => {
        if (typeof next === "string") {
          onValueChange(next);
        }
      }}
      value={value}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        id={id}
        size={size}
        tone={tone}
        width={width}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem disabled={o.disabled} key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
