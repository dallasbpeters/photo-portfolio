import { ArrowRight, Dices, RotateCcw, X } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BoardFontPicker } from "../BoardFontPicker";
import { ColorWell } from "../ColorWell";
import { ColorsField } from "./ColorsField";
import { colorsOf, paletteFor } from "./chosenColors";
import { replacementsOf } from "./generators/recolor";
import { type FromFrame, ImagePick } from "./ImagePick";
import { InstanceTabs } from "./InstanceTabs";
import { LettersField } from "./LettersField";
import type { BrandCopy } from "./layouts/brandCopy";
import { photoUrlsOf } from "./layouts/layoutFrame";
import { MeshPointsField } from "./MeshPoints";
import { PhotosField } from "./PhotosField";
import { newSeed } from "./rng";
import { RangeField, SectionFold, SwitchField } from "./StudioFields";
import { StudioPictureField } from "./StudioPictureField";
import { SvgCodeField } from "./SvgCodeField";
import type { StudioParam, StudioSection, StudioValues } from "./types";

/**
 * A typeface from the site's picker: brand faces, Google Fonts, Fontshare.
 * "Board default" there means the setting's own default here.
 */
function FontField({
  brandFace,
  fallback,
  label,
  onChange,
  value,
}: {
  /** The brand's face for this role: what an empty setting draws with. */
  brandFace?: string | null;
  fallback: string;
  label: string;
  onChange: (ref: string) => void;
  value: unknown;
}) {
  const chosen = typeof value === "string" && value ? value : null;
  return (
    <div className="studio__field">
      <span>{label}</span>
      <BoardFontPicker
        onChange={(ref) => onChange(ref ?? fallback)}
        value={chosen ?? brandFace ?? null}
      />
    </div>
  );
}

type TextParam = Extract<StudioParam, { type: "text" }>;

/** Longest a one-line field and a text box may be, when a setting sets none. */
const FIELD_MAX = 24;
const BOX_MAX = 200;
const BOX_MAX_ROWS = 5;

/**
 * Words: a field, or a text box for more than one line. Empty shows what it
 * stands for (the brand's words), greyed.
 */
function TextField({
  brand,
  onChange,
  param,
  value,
  values,
}: {
  brand: BrandCopy | null;
  onChange: (next: string) => void;
  param: TextParam;
  value: unknown;
  values: StudioValues;
}) {
  const id = useId();
  const text = String(value ?? "");
  const placeholder = param.placeholder?.(values, brand);
  return (
    <div className="studio__field">
      <label htmlFor={id}>{param.label}</label>
      {param.multiline ? (
        <textarea
          className="studio__input studio__input--lines"
          id={id}
          maxLength={param.maxLength ?? BOX_MAX}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={Math.min(BOX_MAX_ROWS, text.split("\n").length + 1)}
          value={text}
        />
      ) : (
        <input
          className="studio__input"
          id={id}
          maxLength={param.maxLength ?? FIELD_MAX}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          type="text"
          value={text}
        />
      )}
    </div>
  );
}

/** One control per setting, drawn from the tool's schema. */
export function StudioControls({
  brand = null,
  fromFrame,
  image,
  selectedImage,
  onChange,
  onImage,
  palette,
  params,
  sections = [],
  sources = [],
  values,
}: {
  /** The board's brand: what empty words and fonts stand for. */
  brand?: BrandCopy | null;
  /** The frame editor's selection, offered as a picture (ImagePick). */
  fromFrame?: FromFrame;
  selectedImage?: string | null;
  image: string | null;
  onChange: (key: string, value: boolean | number | string) => void;
  /** A local URL for the picture chosen, and where it came from (ImagePick). */
  onImage: (url: string, source?: string, inPlace?: boolean) => void;
  palette: string[];
  params: StudioParam[];
  /** Folding sections the settings are grouped in (StudioParam.section). */
  sections?: StudioSection[];
  /** The colors a "remap" setting lists (the tool's `sources`). */
  sources?: string[];
  values: StudioValues;
}) {
  const shown = params.filter((p) => !p.when || p.when(values));
  const settingValue = (p: StudioParam) =>
    values[p.key] ?? ("default" in p ? p.default : null);
  const known = new Set(sections.map((s) => s.id));
  const field = (p: StudioParam) => {
    const v = settingValue(p);
    switch (p.type) {
      case "range":
        return (
          <RangeField
            key={p.key}
            label={p.label}
            max={p.max}
            min={p.min}
            onChange={(next) => onChange(p.key, next)}
            step={p.step}
            value={Number(v)}
          />
        );
      case "select":
        return (
          <div className="studio__field studio__field--select" key={p.key}>
            <span>{p.label}</span>
            <Select
              items={p.options}
              onValueChange={(next) => {
                if (next !== null) {
                  onChange(p.key, next);
                }
              }}
              value={String(v)}
            >
              <SelectTrigger aria-label={p.label} size="sm" tone="board">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {p.options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );
      case "color":
        return (
          <div className="studio__field" key={p.key}>
            <span>{p.label}</span>
            <ColorWell
              label={p.label}
              onChange={(c) => onChange(p.key, c)}
              value={String(
                v ||
                  p.auto?.(values, palette, brand) ||
                  (p.key === "bg" ? palette.at(-1) : palette[0]) ||
                  "#000000"
              )}
            />
            {p.auto ? (
              <Button
                disabled={!v}
                onClick={() => onChange(p.key, "")}
                size="xs"
                title="Back to the theme's color"
                variant="outline"
              >
                Auto
              </Button>
            ) : null}
          </div>
        );
      case "colors":
        return (
          <ColorsField
            key={p.key}
            label={p.label}
            max={p.max}
            onChange={(next) => onChange(p.key, next)}
            palette={palette}
            value={colorsOf(v, palette, p.count)}
          />
        );
      case "studio":
        return (
          <StudioPictureField
            key={p.key}
            label={p.label}
            onChange={(next) => onChange(p.key, next)}
            value={v}
          />
        );
      case "svg":
        return (
          <SvgCodeField
            key={p.key}
            label={p.label}
            onChange={(next) => onChange(p.key, next)}
            value={v}
          />
        );
      case "photos":
        return (
          <PhotosField
            key={p.key}
            label={p.label}
            max={p.max}
            onChange={(next) => onChange(p.key, next)}
            value={photoUrlsOf({ photos: v })}
          />
        );
      case "remap":
        return (
          <RemapField
            key={p.key}
            label={p.label}
            onChange={(next) => onChange(p.key, next)}
            sources={sources}
            value={v}
          />
        );
      case "tiles":
        return null;
      case "meshPoints":
        return (
          <MeshPointsField
            colors={paletteFor(params, values, palette)}
            key={p.key}
            onChange={onChange}
            values={values}
          />
        );
      case "font":
        return (
          <FontField
            brandFace={
              p.brandRole === "head" ? brand?.headFont : brand?.bodyFont
            }
            fallback={p.default}
            key={p.key}
            label={p.label}
            onChange={(ref) => onChange(p.key, ref)}
            value={v}
          />
        );
      case "text":
        return (
          <TextField
            brand={brand}
            key={p.key}
            onChange={(next) => onChange(p.key, next)}
            param={p}
            value={v}
            values={values}
          />
        );
      case "letters":
        return (
          <LettersField
            key={p.key}
            label={p.label}
            onChange={(next) => onChange(p.key, next)}
            text={String(values[p.of] ?? "")}
            value={String(v ?? "")}
          />
        );
      case "instances":
        return (
          <InstanceTabs
            count={Number(values.instanceCount) || 1}
            editing={Number(values.instance) || 1}
            key={p.key}
            label={p.label}
            max={p.max}
            onAction={(action) => onChange(p.key, action)}
          />
        );
      case "checkbox":
        return (
          <SwitchField
            checked={Boolean(v)}
            key={p.key}
            label={p.label}
            onChange={(next) => onChange(p.key, next)}
          />
        );
      case "seed":
        return (
          <div className="studio__field studio__field--seed" key={p.key}>
            <span>{p.label}</span>
            <input
              aria-label={p.label}
              className="studio__number"
              onChange={(e) => onChange(p.key, Number(e.target.value) || 1)}
              type="number"
              value={Number(v)}
            />
            <button
              aria-label="New seed"
              className="studio__icon"
              onClick={() => onChange(p.key, newSeed())}
              title="New variation"
              type="button"
            >
              <Dices size={15} />
            </button>
          </div>
        );
      default:
        return (
          <ImagePick
            current={image}
            fromFrame={fromFrame}
            key={p.key}
            label={p.label}
            onPick={onImage}
            selectedImage={selectedImage}
          />
        );
    }
  };
  return (
    <div className="studio__controls">
      {shown.filter((p) => !(p.section && known.has(p.section))).map(field)}
      {sections.map((s) => {
        const enable = s.enable
          ? params.find((p) => p.key === s.enable)
          : undefined;
        // A section with nothing for this layout is left out, not shown empty.
        if (!shown.some((p) => p.section === s.id)) {
          return null;
        }
        return (
          <SectionFold
            enabled={enable ? Boolean(settingValue(enable)) : true}
            key={s.id}
            onEnable={(next) => s.enable && onChange(s.enable, next)}
            section={s}
          >
            {shown
              .filter((p) => p.section === s.id && p.key !== s.enable)
              .map(field)}
          </SectionFold>
        );
      })}
    </div>
  );
}

/**
 * Recolor: each of the picture's main colors, and the color it becomes.
 * Untouched rows keep their color; the arrow back puts one row, or all of
 * them, back to the picture's own.
 */
function RemapField({
  label,
  onChange,
  sources,
  value,
}: {
  label: string;
  /** The replacements, comma-joined by position. */
  onChange: (next: string) => void;
  sources: string[];
  value: unknown;
}) {
  const swaps = replacementsOf(value, sources.length);
  const save = (i: number, next: string) =>
    onChange(swaps.map((was, j) => (j === i ? next : was)).join(","));
  if (sources.length === 0) {
    return (
      <div className="studio__field">
        <span>{label}</span>
        <small className="studio-pick__empty">
          Choose a picture to see its colors.
        </small>
      </div>
    );
  }
  return (
    <div className="studio__field studio-remap">
      <span>
        {label}
        {swaps.some(Boolean) ? (
          <button
            aria-label="Put every color back"
            className="studio__icon"
            onClick={() => onChange("")}
            title="Put every color back"
            type="button"
          >
            <RotateCcw size={13} />
          </button>
        ) : null}
      </span>
      <ul className="studio-remap__list">
        {sources.map((from, i) => (
          <li className="studio-remap__row" key={from}>
            <span
              className="studio-remap__from"
              style={{ background: from }}
              title={from}
            />
            <ArrowRight aria-hidden size={13} />
            <ColorWell
              label={`Swap ${from} for`}
              onChange={(next) => save(i, next)}
              value={swaps[i] || from}
            />
            {swaps[i] ? (
              <button
                aria-label={`Keep ${from}`}
                className="studio__icon"
                onClick={() => save(i, "")}
                title="Keep the original color"
                type="button"
              >
                <X size={12} />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
