import {
  Images,
  Layers,
  LayoutGrid,
  Lightbulb,
  PenLine,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { ReactNode } from "react";
import { COVER_MODELS, coverCost } from "../../../config/coverModels";
import {
  COVER_SIZES,
  type CoverSize,
  MAX_COVER_STYLE,
} from "../../../config/coverScene";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { coverPatternTool } from "../generators/coverPattern";
import { SIZES } from "../ImageToolView";
import { PresetBar } from "../PresetBar";
import { StudioBrandPick } from "../StudioBrandPick";
import { StudioControls } from "../StudioControls";
import { StudioSizeField } from "../StudioSizeField";
import { BarChip, type Choice, ChoiceList } from "./BarChip";
import type { CoverKind } from "./barMemory";
import { CoverColorsField } from "./CoverColorsField";
import {
  brandColorsIn,
  COUNTS,
  COVER_DEFAULTS,
  COVER_TOOL_ID,
  colorsIn,
  styleIn,
  usualStyle,
} from "./coverSettings";
import { type CoverStudio, PATTERN_DEFAULTS } from "./useCoverStudio";

/** The prompt bar's settings, each a chip that opens (BarChip.tsx). */

interface ChipProps {
  studio: CoverStudio;
}

const KINDS: readonly (Choice<CoverKind> & { short: string })[] = [
  {
    glyph: <Lightbulb aria-hidden size={16} />,
    label: "An idea",
    note: "Say what the story is about. The picture is found for you.",
    short: "Idea",
    value: "idea",
  },
  {
    glyph: <PenLine aria-hidden size={16} />,
    label: "An exact scene",
    note: "Describe the picture. It is drawn as written.",
    short: "Scene",
    value: "scene",
  },
  {
    aside: "Free",
    glyph: <LayoutGrid aria-hidden size={16} />,
    label: "A pattern",
    note: "Flat drawings fitted to a grid, made here at once.",
    short: "Pattern",
    value: "pattern",
  },
];

export function KindChip({ studio }: ChipProps) {
  const now = KINDS.find((k) => k.value === studio.kind) ?? KINDS[0];
  return (
    <BarChip
      icon={now?.glyph}
      name="Start from"
      title="Start from"
      value={now?.short ?? ""}
    >
      {(close) => (
        <ChoiceList
          choices={studio.patterns ? KINDS : KINDS.slice(0, 2)}
          label="Start from"
          onPick={(kind) => {
            studio.setKind(kind);
            close();
          }}
          value={studio.kind}
        />
      )}
    </BarChip>
  );
}

const IN_BRACKETS = / \(SVG\)$/;
const EXTRA = / Sunburst$/;

export function ModelChip({ studio }: ChipProps) {
  const { model, onValues, size, values } = studio;
  return (
    <BarChip
      icon={<Sparkles aria-hidden size={14} />}
      name="Model"
      value={model.label.replace(IN_BRACKETS, " SVG").replace(EXTRA, "")}
    >
      {(close) => (
        <ChoiceList
          choices={COVER_MODELS.map((one) => ({
            aside: `${coverCost(one, size, 1).replace("about ", "")}${one.unlisted ? "+" : ""}`,
            label: one.label,
            note: one.note,
            value: one.id,
          }))}
          label="Model"
          onPick={(id) => {
            onValues({ ...values, model: id });
            close();
          }}
          value={model.id}
        />
      )}
    </BarChip>
  );
}

const RATIO = /[\d.]+:[\d.]+$/;

const ratioOf = (size: CoverSize): string =>
  RATIO.exec(size.label)?.[0] ?? "1:1";

/** A size as its shape, drawn small. */
function Shape({ h, w }: { h: number; w: number }) {
  const most = Math.max(w, h);
  return (
    <span aria-hidden className="cover-shape">
      <span
        style={{
          height: `${(h / most) * 100}%`,
          width: `${(w / most) * 100}%`,
        }}
      />
    </span>
  );
}

/** A pattern may be any size: the Studio's others, or one typed in. */
function PatternSize({ studio }: ChipProps) {
  const { onPattern, pattern, patternSize } = studio;
  const typed = Number(pattern.w) > 0;
  const index = SIZES.findIndex(
    (s) => s.w === patternSize.w && s.h === patternSize.h
  );
  const sizes = [
    { h: studio.size.h, label: "As picked above", w: studio.size.w },
    ...SIZES,
  ];
  const set = (size: { h: number; w: number } | null) =>
    onPattern({ ...pattern, h: size?.h ?? 0, w: size?.w ?? 0 });
  return (
    <div className="cover-pop__more">
      <StudioSizeField
        custom={typed && index < 0 ? patternSize : null}
        index={typed ? index + 1 : 0}
        label="Any other"
        onCustom={(next) => {
          if (next) {
            set(next);
          }
        }}
        onIndex={(next) => set(next > 0 ? (sizes[next] ?? null) : null)}
        sizes={sizes}
      />
    </div>
  );
}

export function SizeChip({ studio }: ChipProps) {
  const { kind, onPattern, onValues, pattern, patternSize, size, values } =
    studio;
  const isPattern = kind === "pattern";
  const other = isPattern && Number(pattern.w) > 0;
  return (
    <BarChip
      icon={<Shape {...(other ? patternSize : size)} />}
      name="Size"
      value={other ? `${patternSize.w}×${patternSize.h}` : ratioOf(size)}
    >
      {(close) => (
        <>
          <ChoiceList
            choices={COVER_SIZES.map((s) => ({
              aside: `${s.w}×${s.h}`,
              glyph: <Shape h={s.h} w={s.w} />,
              label: s.label,
              value: s.id,
            }))}
            label="Size"
            onPick={(id) => {
              onValues({ ...values, size: id });
              if (isPattern) {
                onPattern({ ...pattern, h: 0, w: 0 });
              }
              close();
            }}
            value={other ? "" : size.id}
          />
          {isPattern ? <PatternSize studio={studio} /> : null}
        </>
      )}
    </BarChip>
  );
}

export function CountChip({ studio }: ChipProps) {
  const { count, kind, model, onValues, size, values } = studio;
  return (
    <BarChip
      icon={<Layers aria-hidden size={14} />}
      name="How many"
      value={`×${count}`}
    >
      {(close) => (
        <ChoiceList
          choices={COUNTS.map((n) => ({
            aside:
              kind === "pattern"
                ? "Free"
                : coverCost(model, size, n).replace("about ", ""),
            label: n === 1 ? "One" : `${n} different ones`,
            value: String(n),
          }))}
          label="How many"
          onPick={(n) => {
            onValues({ ...values, count: Number(n) });
            close();
          }}
          value={String(count)}
        />
      )}
    </BarChip>
  );
}

/** Four of the colors in use, overlapped, so the chip shows the brand. */
function Dots({ colors }: { colors: readonly string[] }) {
  return (
    <span aria-hidden className="cover-dots">
      {colors.map((color, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: two parts may share a color, so only its place tells them apart
        <span key={i} style={{ background: color }} />
      ))}
    </span>
  );
}

const ofType = (...types: string[]) =>
  coverPatternTool.params.filter((p) => types.includes(p.type));
const PATTERN_COLORS = ofType("color");
const PATTERN_LAYOUT = ofType("range", "select");

function PatternControls({
  params,
  studio,
}: ChipProps & { params: typeof PATTERN_COLORS }) {
  const { onPattern, pattern, patternPalette } = studio;
  return (
    <StudioControls
      image={null}
      onChange={(key, value) => onPattern({ ...pattern, [key]: value })}
      onImage={() => undefined}
      palette={patternPalette}
      params={params}
      values={pattern}
    />
  );
}

export function ColorsChip({ studio }: ChipProps) {
  const { kind, onValues, palette, pattern, patternPalette, values } = studio;
  const brand = useActiveBrand()?.kit?.name ?? "No brand";
  const cover = colorsIn(values, brandColorsIn(values, palette));
  const isPattern = kind === "pattern";
  const shown = isPattern
    ? PATTERN_COLORS.slice(0, 4).map((p) =>
        String(
          pattern[p.key] ||
            (p.type === "color" && p.auto?.(pattern, patternPalette)) ||
            "#000000"
        )
      )
    : [cover.main, cover.second, cover.accent, cover.ground];
  return (
    <BarChip
      icon={<Dots colors={shown} />}
      name="Brand and colors"
      value={brand}
    >
      {() => (
        <>
          <StudioBrandPick />
          {isPattern ? (
            <PatternControls params={PATTERN_COLORS} studio={studio} />
          ) : (
            <CoverColorsField
              onValues={onValues}
              palette={palette}
              values={values}
            />
          )}
        </>
      )}
    </BarChip>
  );
}

export function LayoutChip({ studio }: ChipProps) {
  const { onPattern, pattern } = studio;
  return (
    <BarChip
      icon={<SlidersHorizontal aria-hidden size={14} />}
      name="Drawings and grid"
      value={`${Number(pattern.across) || 9} tiles`}
    >
      {() => (
        <>
          <PatternControls params={PATTERN_LAYOUT} studio={studio} />
          <PresetBar
            defaults={PATTERN_DEFAULTS}
            onLoad={onPattern}
            tool={coverPatternTool.id}
            values={pattern}
          />
        </>
      )}
    </BarChip>
  );
}

export function StyleChip({ studio }: ChipProps) {
  const { model, onValues, values } = studio;
  const style = styleIn(values);
  const usual = style === usualStyle(model);
  return (
    <BarChip
      icon={<PenLine aria-hidden size={14} />}
      name="Style"
      title="How every cover is drawn"
      value={usual ? "Style" : "Your style"}
    >
      {() => (
        <>
          <textarea
            aria-label="The style, in words for the model"
            className="studio__input studio__input--lines cover-pop__style"
            maxLength={MAX_COVER_STYLE}
            onChange={(e) => onValues({ ...values, style: e.target.value })}
            rows={8}
            value={style}
          />
          {usual ? null : (
            <button
              className="cover-maker__quiet"
              onClick={() => onValues({ ...values, style: "" })}
              type="button"
            >
              Back to the usual style
            </button>
          )}
          <PresetBar
            defaults={COVER_DEFAULTS}
            onLoad={onValues}
            tool={COVER_TOOL_ID}
            values={values}
          />
        </>
      )}
    </BarChip>
  );
}

/** Opens the reference picker, which needs more room than a popup. */
export function ReferencesChip({
  onOpen,
  studio,
}: ChipProps & { onOpen: () => void }): ReactNode {
  const { model, references } = studio;
  const none = model.references === "none";
  const picked = references.length > 0 ? "More references" : "References";
  const words = none ? "No references" : picked;
  return (
    <button
      className="cover-chip"
      disabled={none}
      onClick={onOpen}
      title={
        none
          ? `${model.label} takes no references`
          : "Pictures to draw like, or to put in"
      }
      type="button"
    >
      <Images aria-hidden size={14} />
      <span className="cover-chip__value">{words}</span>
    </button>
  );
}
