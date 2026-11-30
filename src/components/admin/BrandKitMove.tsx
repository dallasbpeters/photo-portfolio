import { useState } from "react";
import { toast } from "sonner";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

/** The choice that makes a kit a brand of its own. */
const OWN = "own-brand";

/**
 * Moving a kit: under another brand as its sub-brand, or out on its own.
 * Only top-level brands are offered as parents, and a kit with sub-brands
 * of its own can't move under one (one level, patch 032).
 */
export function KitMoveForm({
  kit,
  kits,
  onClose,
  onMoved,
}: {
  kit: BrandKit;
  kits: BrandKit[];
  onClose: () => void;
  onMoved: () => void;
}) {
  const [to, setTo] = useState(kit.parentId ?? OWN);
  const [busy, setBusy] = useState(false);
  const hasSubs = kits.some((other) => other.parentId === kit.id);
  const parents = kits.filter(
    (other) => other.id !== kit.id && !other.parentId
  );
  const move = async () => {
    const parentId = to === OWN ? null : to;
    if (parentId === kit.parentId) {
      onClose();
      return;
    }
    setBusy(true);
    try {
      await brandKitsApi.move(kit.id, parentId);
      const parent = parents.find((p) => p.id === parentId);
      toast.success(
        parent
          ? `${kit.name} is now a sub-brand of ${parent.name}`
          : `${kit.name} is now a brand of its own`
      );
      onMoved();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not move the kit");
    } finally {
      setBusy(false);
    }
  };
  if (hasSubs) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">
          {kit.name} has sub-brands, so it can't become one. Move its sub-brands
          out first.
        </span>
        <Button onClick={onClose} type="button" variant="ghost">
          Close
        </Button>
      </div>
    );
  }
  const label = (value: string) =>
    value === OWN
      ? "Its own brand"
      : `Sub-brand of ${parents.find((p) => p.id === value)?.name ?? "…"}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        disabled={busy}
        onValueChange={(value) => setTo(String(value))}
        value={to}
      >
        <SelectTrigger aria-label={`Where ${kit.name} belongs`} size="sm">
          <SelectValue>{label(to)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={OWN}>Its own brand</SelectItem>
          {parents.map((parent) => (
            <SelectItem key={parent.id} value={parent.id}>
              Sub-brand of {parent.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button disabled={busy} onClick={() => void move()} type="button">
        {busy ? "Moving…" : "Move"}
      </Button>
      <Button onClick={onClose} type="button" variant="ghost">
        Cancel
      </Button>
    </div>
  );
}
