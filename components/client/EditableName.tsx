import { Check, Pencil, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import "./EditableName.css";

/**
 * A deliverable's name in the client area. The studio can rename it in
 * place: the pencil turns the name into a field; Enter or the tick saves,
 * Escape or the cross puts it back. Clients see the name only.
 */
export function EditableName({
  editable,
  name,
  onRename,
}: {
  editable: boolean;
  name: string;
  onRename: (name: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!editable) {
    return <span className="editable-name__text">{name}</span>;
  }
  if (draft === null) {
    return (
      <span className="editable-name">
        <span className="editable-name__text">{name}</span>
        <Button
          aria-label={`Rename ${name}`}
          onClick={() => setDraft(name)}
          size="icon-xs"
          title="Rename"
          type="button"
          variant="ghost"
        >
          <Pencil size={12} />
        </Button>
      </span>
    );
  }
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const next = draft.trim();
    if (!next || next === name) {
      setDraft(null);
      return;
    }
    setSaving(true);
    try {
      await onRename(next);
      setDraft(null);
      toast.success("Renamed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not rename it");
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="editable-name" onSubmit={(e) => void save(e)}>
      <Input
        aria-label="Name"
        autoFocus
        className="editable-name__input"
        disabled={saving}
        maxLength={120}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setDraft(null);
          }
        }}
        size="sm"
        value={draft}
      />
      <Button
        aria-label="Save the name"
        disabled={saving}
        size="icon-xs"
        type="submit"
        variant="ghost"
      >
        <Check size={12} />
      </Button>
      <Button
        aria-label="Keep the old name"
        disabled={saving}
        onClick={() => setDraft(null)}
        size="icon-xs"
        type="button"
        variant="ghost"
      >
        <X size={12} />
      </Button>
    </form>
  );
}
