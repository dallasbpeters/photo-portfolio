import { HugeiconsIcon } from "@hugeicons/react";
import ArrowDataTransferHorizontalIcon from "@hugeicons-pro/core-stroke-standard/ArrowDataTransferHorizontalIcon";
import PrinterIcon from "@hugeicons-pro/core-stroke-standard/PrinterIcon";
import { useState } from "react";
import { PRINT_DPI } from "../../../config/adLayout";
import {
  DPI_CHOICES,
  formatInches,
  PRINT_PRESETS,
  printSizeId,
  printSizeProblem,
  printSpecOf,
} from "../../../config/printSize";
import { OptionSelect } from "../../components/ui/option-select";
import type { BoardItem } from "../../types";
import type { FitMode } from "./AdSizesPanel";
import "./PrintSizePanel.css";

/**
 * A frame's print size, in inches: type it or pick a common one, flip it to
 * landscape, choose the DPI, then resize the frame or copy it out at that
 * size. The frame becomes a "Print" ad size, so its design is laid out again
 * the same way an ad size lays it out (config/printSize.ts).
 */

export function PrintSizeRow({ onOpen }: { onOpen: () => void }) {
  return (
    <button className="panel-row" onClick={onOpen} type="button">
      <HugeiconsIcon aria-hidden icon={PrinterIcon} size={14} />
      <span>Print size…</span>
    </button>
  );
}

const DEFAULT = { dpi: PRINT_DPI, h: 10, w: 8 };

export function PrintSizePanel({
  frame,
  onCancel,
  onFit,
}: {
  frame: BoardItem;
  onCancel: () => void;
  onFit: (sizeId: string, mode: FitMode) => void;
}) {
  const start = printSpecOf(frame.body) ?? DEFAULT;
  const [w, setW] = useState(formatInches(start.w));
  const [h, setH] = useState(formatInches(start.h));
  const [dpi, setDpi] = useState(String(start.dpi));

  const spec = { dpi: Number(dpi), h: Number(h), w: Number(w) };
  const problem = w && h && dpi ? printSizeProblem(spec) : "Enter a size.";
  const landscape = spec.w > spec.h;
  const pick = (pw: number, ph: number) => {
    // Keeps the orientation already chosen.
    const [a, b] = landscape ? [ph, pw] : [pw, ph];
    setW(formatInches(a));
    setH(formatInches(b));
  };
  const swap = () => {
    setW(h);
    setH(w);
  };
  const isPreset = (pw: number, ph: number) =>
    (spec.w === pw && spec.h === ph) || (spec.w === ph && spec.h === pw);
  const field = (label: string, value: string, set: (next: string) => void) => (
    <label className="print-size__field">
      <span>{label}</span>
      <input
        className="panel-field"
        inputMode="decimal"
        max={120}
        min={0.5}
        onChange={(e) => set(e.target.value)}
        step={0.25}
        type="number"
        value={value}
      />
    </label>
  );

  return (
    <div className="panel-section print-size">
      <span className="panel-label">Print size</span>
      <div className="print-size__presets">
        {PRINT_PRESETS.map((preset) => (
          <button
            aria-pressed={isPreset(preset.w, preset.h)}
            className="print-size__preset"
            key={preset.label}
            onClick={() => pick(preset.w, preset.h)}
            type="button"
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="print-size__dims">
        {field("Width (in)", w, setW)}
        <button
          aria-label="Swap width and height"
          className="panel-icon-button print-size__swap"
          onClick={swap}
          title={landscape ? "Make portrait" : "Make landscape"}
          type="button"
        >
          <HugeiconsIcon
            aria-hidden
            icon={ArrowDataTransferHorizontalIcon}
            size={14}
          />
        </button>
        {field("Height (in)", h, setH)}
        <div className="print-size__field">
          <span>DPI</span>
          <OptionSelect
            aria-label="DPI"
            onValueChange={setDpi}
            options={[
              ...new Set([...DPI_CHOICES, Number(dpi) || PRINT_DPI]),
            ].map((choice) => ({
              label: String(choice),
              value: String(choice),
            }))}
            size="sm"
            tone="inherit"
            value={dpi}
          />
        </div>
      </div>
      <p className={problem ? "panel-warning" : "panel-hint"}>
        {problem ??
          `${Math.round(spec.w * spec.dpi)} × ${Math.round(spec.h * spec.dpi)} px at ${spec.dpi} DPI. Items keep their corner or stay centred.`}
      </p>
      <div className="panel-actions">
        <button className="panel-button" onClick={onCancel} type="button">
          Cancel
        </button>
        <button
          className="panel-button"
          disabled={Boolean(problem)}
          onClick={() => onFit(printSizeId(spec), "resize")}
          type="button"
        >
          Resize this frame
        </button>
        <button
          className="panel-button panel-button--tinted"
          disabled={Boolean(problem)}
          onClick={() => onFit(printSizeId(spec), "copy")}
          type="button"
        >
          Make a copy
        </button>
      </div>
    </div>
  );
}
