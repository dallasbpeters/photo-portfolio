import { Copy, Trash2 } from "lucide-react";

/**
 * The head of the right panel: what is selected, with a way to duplicate
 * or delete it, as the top of BYQ's Style tab has.
 */
export function PageSelectedHead({
  kind,
  name,
  onDuplicate,
  onRemove,
  removeLabel,
}: {
  kind: string;
  name: string;
  onDuplicate: () => void;
  onRemove: () => void;
  removeLabel: string;
}) {
  return (
    <div className="page-builder__selected">
      <strong>{kind}</strong>
      {name ? <span>{name}</span> : null}
      <button
        aria-label="Duplicate"
        className="page-builder__icon-button"
        onClick={onDuplicate}
        title="Duplicate (⌘D)"
        type="button"
      >
        <Copy size={14} />
      </button>
      <button
        aria-label={removeLabel}
        className="page-builder__icon-button"
        onClick={onRemove}
        title="Delete (Backspace)"
        type="button"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}
