import { Database } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "../../../components/ui/select";
import "./CmsChip.css";

/**
 * A field's CMS connection as Framer shows one: a small chip on the
 * field's name row, not a dropdown of its own under the field. It names
 * the field it reads ("Eyebrow"), or shows the icon alone while the field
 * is typed; opened, it lists the fields it can read.
 */
export function CmsChip({
  label,
  onChange,
  options,
  typed,
  value,
}: {
  /** What it connects, for screen readers: "Eyebrow from the CMS". */
  label: string;
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
  /** The value that means "typed, not connected". */
  typed: string;
  value: string;
}) {
  const connected = value !== typed;
  const shown = options.find((o) => o.value === value)?.label;
  return (
    <div className="cms-chip" data-connected={connected || undefined}>
      <Select
        items={options}
        onValueChange={(next) => {
          if (next !== null) {
            onChange(next);
          }
        }}
        value={value}
      >
        <SelectTrigger
          aria-label={label}
          size="sm"
          title={connected ? `${label}: ${shown}` : label}
          tone="board"
          width="fit"
        >
          <Database aria-hidden size={12} />
          {connected ? <span className="cms-chip__name">{shown}</span> : null}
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
