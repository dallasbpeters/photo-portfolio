import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { studioPickOf } from "./layouts/studioBackground";
import { lastValues, usePresets } from "./presets";
import { defaultsOf, IMAGE_TOOLS } from "./tools";
import type { StudioValues } from "./types";

/**
 * A picture from another Studio tool, for a layout to draw under itself: the
 * tool, then which of its pictures — its defaults, how it was last left on
 * this computer (when it has been used), each saved setting for it, and its
 * ready-made looks. Taken now and kept, so changing the tool later doesn't
 * change the card.
 */

const NONE = "none";
const DEFAULT = "default";
const LAST = "last";
const SAVED = "saved:";
const LOOK = "look:";

/** The tools that make pictures, not the layout tools themselves. */
const PICTURE_TOOLS = IMAGE_TOOLS.filter((t) => t.group !== "Layouts");

const stored = (tool: string, values: StudioValues) =>
  JSON.stringify({ tool, values });

export function StudioPictureField({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (next: string) => void;
  value: unknown;
}) {
  const pick = studioPickOf(value);
  const tool = PICTURE_TOOLS.find((t) => t.id === pick?.tool);
  const looks = tool?.looks ?? [];
  const { presets } = usePresets(tool?.id ?? "");
  const last = tool ? lastValues(tool.id) : undefined;
  const toolItems = [
    { label: "None", value: NONE },
    ...PICTURE_TOOLS.map((t) => ({ label: t.name, value: t.id })),
  ];
  /** Each choice and the settings it stands for. */
  const choices = tool
    ? [
        { label: "Default", value: DEFAULT, values: {} },
        ...(last
          ? [{ label: "As you last left it", value: LAST, values: last }]
          : []),
        ...presets.map((p) => ({
          label: `Saved: ${p.name}`,
          value: `${SAVED}${p.id}`,
          values: p.values,
        })),
        ...looks.map((l, i) => ({
          label: l.name,
          value: `${LOOK}${i}`,
          values: l.values,
        })),
      ].map((c) => ({
        ...c,
        values: { ...defaultsOf(tool.params), ...c.values },
      }))
    : [];
  // The choice the picked settings are; the first when none matches.
  const same = (a: StudioValues) =>
    pick !== null && JSON.stringify(a) === JSON.stringify(pick.values);
  const chosen = choices.find((c) => same(c.values))?.value ?? DEFAULT;

  const pickTool = (id: string | null) => {
    if (id === null) {
      return;
    }
    const next = PICTURE_TOOLS.find((t) => t.id === id);
    if (!next) {
      onChange("");
      return;
    }
    onChange(
      stored(next.id, { ...defaultsOf(next.params), ...lastValues(next.id) })
    );
  };

  const pickChoice = (which: string | null) => {
    const choice = choices.find((c) => c.value === which);
    if (tool && choice) {
      onChange(stored(tool.id, choice.values));
    }
  };

  return (
    <>
      <div className="studio__field">
        <span>{label}</span>
        <Select
          items={toolItems}
          onValueChange={pickTool}
          value={tool?.id ?? NONE}
        >
          <SelectTrigger aria-label={label} size="sm" tone="board">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {toolItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {tool ? (
        <div className="studio__field">
          <span>Which picture</span>
          <Select
            items={choices.map((c) => ({ label: c.label, value: c.value }))}
            onValueChange={pickChoice}
            value={chosen}
          >
            <SelectTrigger aria-label="Which picture" size="sm" tone="board">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {choices.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      {tool ? (
        <p className="studio__blurb">
          To change this picture, set it in {tool.name}, then come back and pick
          "As you last left it", or save it there and pick it here.
        </p>
      ) : null}
    </>
  );
}
