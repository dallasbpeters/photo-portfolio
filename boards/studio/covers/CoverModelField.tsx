import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  COVER_MODELS,
  type CoverModel,
  coverCost,
} from "../../../config/coverModels";
import type { CoverSize } from "../../../config/coverScene";

const OPTIONS = COVER_MODELS.map((m) => ({ label: m.label, value: m.id }));

/** Which model draws the cover, and what it is good for. */
export function CoverModelField({
  model,
  onPick,
  size,
}: {
  model: CoverModel;
  onPick: (id: string) => void;
  /** The price of one goes by it. */
  size: CoverSize;
}) {
  return (
    <div className="cover-maker__field">
      <span className="cover-maker__label">Model</span>
      <Select
        items={OPTIONS}
        onValueChange={(next) => {
          if (next !== null) {
            onPick(next);
          }
        }}
        value={model.id}
      >
        <SelectTrigger aria-label="Model" size="sm" tone="board">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {COVER_MODELS.map((one) => (
            <SelectItem key={one.id} value={one.id}>
              {one.label}, {coverCost(one, size, 1)}
              {one.unlisted ? " or more" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="cover-maker__cost">{model.note}</p>
    </div>
  );
}
