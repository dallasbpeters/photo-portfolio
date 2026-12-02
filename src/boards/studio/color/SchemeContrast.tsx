import { useState } from "react";
import { contrastRatio } from "../../../../config/theme.js";
import { OptionSelect } from "../../../components/ui/option-select";

export function SchemeContrast({
  colors,
  labels,
  slots,
}: {
  colors: string[];
  labels: string[];
  slots: number[];
}) {
  const [foreground, setForeground] = useState("0");
  const [background, setBackground] = useState("#ffffff");
  const choices = [
    ...colors.map((hex, i) => ({
      hex,
      id: String(slots[i]),
      label: `${labels[i]} · ${hex}`,
    })),
    { hex: "#ffffff", id: "#ffffff", label: "White" },
    { hex: "#000000", id: "#000000", label: "Black" },
  ];
  const fg = choices.find((c) => c.id === foreground) ?? choices[0];
  const bg = choices.find((c) => c.id === background) ?? choices[colors.length];
  const ratio = contrastRatio(fg.hex, bg.hex);
  const options = choices.map((c) => ({ label: c.label, value: c.id }));
  return (
    <details className="studio-scheme__contrast">
      <summary>Check contrast</summary>
      <div className="studio-scheme__checks">
        <div className="studio__field">
          Foreground
          <OptionSelect
            aria-label="Foreground"
            onValueChange={setForeground}
            options={options}
            size="sm"
            tone="board"
            value={fg.id}
          />
        </div>
        <div className="studio__field">
          Background
          <OptionSelect
            aria-label="Background"
            onValueChange={setBackground}
            options={options}
            size="sm"
            tone="board"
            value={bg.id}
          />
        </div>
        <span
          className="studio-scheme__sample"
          style={{ backgroundColor: bg.hex, color: fg.hex }}
        >
          Sample text
        </span>
        <output aria-live="polite">
          {ratio.toFixed(2)}:1 · WCAG AA
          <br />
          Normal text (4.5:1) · {ratio >= 4.5 ? "Pass" : "Fail"}
          <br />
          Large text (3:1) · {ratio >= 3 ? "Pass" : "Fail"}
        </output>
      </div>
    </details>
  );
}
