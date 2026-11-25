import { pickRoles } from "../../../config/siteComponents";
import { useBrandKits } from "../../hooks/useBrandKits";
import { Label } from "../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

const NO_KIT = "none";

const ROLE_LABELS = {
  button: "Main button",
  "button-secondary": "Second button",
  card: "Card",
  input: "Text field",
  link: "Link",
  select: "Dropdown",
  tabs: "Tabs",
  tag: "Tag",
} as const;

/**
 * The brand kit the public pages are drawn from: its faces and type scale,
 * its main and second buttons and its text field (config/siteType.ts,
 * config/siteComponents.ts). Its colours are offered as swatches below.
 */
export function SiteKitField({
  labelClass,
  onChange,
  value,
}: {
  labelClass: string;
  onChange: (kitId: string | null) => void;
  value: string | null;
}) {
  const { kits } = useBrandKits();
  const kit = kits.find((k) => k.id === value);
  const roles = kit ? pickRoles(kit.resolvedDoc.componentStyles) : {};
  const used = (Object.keys(ROLE_LABELS) as (keyof typeof ROLE_LABELS)[])
    .map((role) => ({ label: ROLE_LABELS[role], style: roles[role] }))
    .filter((row) => row.style);
  const items = [
    { label: "No brand kit", value: NO_KIT },
    ...kits.map((k) => ({ label: k.name, value: k.id })),
  ];

  return (
    <div className="space-y-4">
      <h3 className={labelClass}>Brand kit</h3>
      <div className="space-y-2">
        <Label htmlFor="setting-brandKit">Draw the site from</Label>
        <Select
          items={items}
          onValueChange={(next) => {
            if (next !== null) {
              onChange(next === NO_KIT ? null : (next as string));
            }
          }}
          value={value ?? NO_KIT}
        >
          <SelectTrigger id="setting-brandKit" size="lg">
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
      {kit ? (
        <div className="space-y-1 text-sm text-white/80">
          <p>
            Fonts and type sizes come from {kit.name}. Its colours are the
            swatches in each colour picker.
          </p>
          {used.length > 0 ? (
            <ul className="space-y-1">
              {used.map((row) => (
                <li key={row.label}>
                  {row.label}: {row.style?.name}
                </li>
              ))}
            </ul>
          ) : (
            <p>
              {kit.name} has no buttons or text fields, so the pages keep their
              own.
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-white/80">
          The pages use the fonts and colours set here, and their own buttons.
        </p>
      )}
    </div>
  );
}
