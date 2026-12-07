import { Copy, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./InstanceTabs.css";

/**
 * A tool's instances as tabs (Shapes): each its own setup. Picking one puts
 * every control below on it alone; Duplicate copies the one picked beside
 * it, Remove takes it out, Add starts a new one round the centre.
 */
export function InstanceTabs({
  count,
  editing,
  label,
  max,
  onAction,
}: {
  count: number;
  editing: number;
  label: string;
  max: number;
  onAction: (action: string) => void;
}) {
  const full = count >= max;
  return (
    <div className="instance-tabs">
      <span className="instance-tabs__label">{label}</span>
      <div aria-label={label} className="instance-tabs__row" role="tablist">
        {Array.from({ length: count }, (_, i) => {
          const n = i + 1;
          return (
            <Button
              aria-selected={n === editing}
              key={n}
              onClick={() => onAction(`select:${n}`)}
              role="tab"
              size="xs"
              type="button"
              variant={n === editing ? "default" : "outline"}
            >
              {n}
            </Button>
          );
        })}
        <Button
          aria-label="Add an instance"
          disabled={full}
          onClick={() => onAction("add")}
          size="xs"
          title="Add an instance"
          type="button"
          variant="ghost"
        >
          <Plus aria-hidden size={13} /> Add
        </Button>
      </div>
      <div className="instance-tabs__actions">
        <span className="instance-tabs__editing">
          Editing instance {editing} of {count}
        </span>
        <Button
          aria-label={`Duplicate instance ${editing}`}
          disabled={full}
          onClick={() => onAction(`duplicate:${editing}`)}
          size="xs"
          type="button"
          variant="ghost"
        >
          <Copy aria-hidden size={13} /> Duplicate
        </Button>
        <Button
          aria-label={`Remove instance ${editing}`}
          disabled={count <= 1}
          onClick={() => onAction(`remove:${editing}`)}
          size="xs"
          type="button"
          variant="ghost"
        >
          <X aria-hidden size={13} /> Remove
        </Button>
      </div>
    </div>
  );
}
