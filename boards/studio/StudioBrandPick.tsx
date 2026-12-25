import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useActiveBrand } from "../brand/ActiveBrand";

const NONE = "none";

/**
 * The brand the Studio works in, chosen where it is used: the same choice
 * as the Brand panel's (ActiveBrand.tsx), so the layouts' words, colors,
 * fonts and logo follow it, and "Write for my brand" writes in its voice.
 */
export function StudioBrandPick() {
  const active = useActiveBrand();
  if (!active) {
    return null;
  }
  const { kit, kits, setKitId } = active;
  const items = [
    { label: "No brand", value: NONE },
    ...kits.map((k) => ({ label: k.name, value: k.id })),
  ];
  return (
    <div className="studio__brand-pick">
      <Select
        items={items}
        onValueChange={(next) => {
          if (next !== null) {
            setKitId(next === NONE ? null : next);
          }
        }}
        value={kit?.id ?? NONE}
      >
        <SelectTrigger aria-label="Brand" size="sm" tone="board">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
