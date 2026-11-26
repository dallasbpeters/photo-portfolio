import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { studioPickOf } from "./layouts/studioBackground";
import { lastValues } from "./presets";
import { defaultsOf, IMAGE_TOOLS } from "./tools";
import type { StudioValues } from "./types";

/**
 * A picture from another Studio tool, for a layout to draw under itself: the
 * tool, then which of its pictures. "As you last left it" is whatever was
 * last made in that tool on this computer, taken now and kept, so changing
 * the tool later doesn't change the card.
 */

const NONE = "none";
const LAST = "last";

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
  // Which look the picked values are, when they are one; otherwise "last".
  const lookIndex = looks.findIndex(
    (l) => pick && JSON.stringify(l.values) === JSON.stringify(pick.values)
  );
  const toolItems = [
    { label: "None", value: NONE },
    ...PICTURE_TOOLS.map((t) => ({ label: t.name, value: t.id })),
  ];
  const lookItems = [
    { label: "As you last left it", value: LAST },
    ...looks.map((l, i) => ({ label: l.name, value: String(i) })),
  ];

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

  const pickLook = (which: string | null) => {
    if (!tool || which === null) {
      return;
    }
    const look = which === LAST ? null : looks[Number(which)];
    const values = look
      ? { ...defaultsOf(tool.params), ...look.values }
      : { ...defaultsOf(tool.params), ...lastValues(tool.id) };
    onChange(stored(tool.id, values));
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
            items={lookItems}
            onValueChange={pickLook}
            value={lookIndex >= 0 ? String(lookIndex) : LAST}
          >
            <SelectTrigger aria-label="Which picture" size="sm" tone="board">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {lookItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
    </>
  );
}
