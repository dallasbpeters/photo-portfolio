import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COVER_MODELS, type CoverModel } from "../../../config/coverModels";

const OPTIONS = COVER_MODELS.map((m) => ({ label: m.label, value: m.id }));

/** Which model draws the cover, and what it is good for. */
export function CoverModelField({
  model,
  onPick,
}: {
  model: CoverModel;
  onPick: (id: string) => void;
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
          {OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="cover-maker__cost">{model.note}</p>
    </div>
  );
}
