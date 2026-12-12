import { useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  DEFAULT_HERO_LAYOUT,
  DEFAULT_SECTION_LAYOUT,
  MAX_SECTION_WIDTH,
  type SectionFill,
  type SectionImage,
  type SectionLayout,
} from "../../../config/pageSectionStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import { ImagePickerDialog } from "../../components/admin/ImagePickerDialog";
import { ColorWell } from "../ColorWell";
import { ShaderDesignerDialog } from "../shaders/ShaderDesignerDialog";
import {
  PageNumber,
  PageOptionalNumber,
  PageSegmented,
  PageSelect,
} from "./PageFields";
import { SectionStudioField } from "./SectionStudioField";
import "./PageSectionStyleFields.css";

/**
 * A page section's look and layout: a fill (color or gradient), a picture
 * behind it (any image, or one made with the Studio's tools), a shader, and
 * where its words sit and how large they are.
 */

type Change = (patch: Partial<PageContentSection>) => void;

const MAX_STOPS = 4;

const options = (pairs: [string, string][]) =>
  pairs.map(([value, label]) => ({ label, value }));

function FillFields({
  fallback,
  fill,
  onChange,
}: {
  /** The color a new fill starts from. */
  fallback: string;
  fill?: SectionFill;
  onChange: (fill: SectionFill | undefined) => void;
}) {
  const kind = fill?.kind ?? "none";
  const colors = fill?.colors ?? [fallback];
  const gradient = kind === "linear" || kind === "radial";
  return (
    <>
      <PageSelect
        label="Section fill"
        onChange={(next) => {
          if (next === "none") {
            onChange(undefined);
            return;
          }
          const k = next as SectionFill["kind"];
          const stops =
            k === "color"
              ? colors.slice(0, 1)
              : [colors[0] ?? fallback, colors[1] ?? "#ffffff"];
          onChange({ angle: fill?.angle ?? 180, colors: stops, kind: k });
        }}
        options={options([
          ["none", "None"],
          ["color", "Color"],
          ["linear", "Linear gradient"],
          ["radial", "Radial gradient"],
        ])}
        value={kind}
      />
      {fill ? (
        <div className="section-style__row">
          {colors.map((color, i) => (
            <ColorWell
              bindPalette
              // biome-ignore lint/suspicious/noArrayIndexKey: a stop is its place in the list
              key={i}
              label={gradient ? `Gradient color ${i + 1}` : "Fill color"}
              onChange={(next) =>
                onChange({
                  ...fill,
                  colors: colors.map((c, j) => (j === i ? next : c)),
                })
              }
              value={color}
            />
          ))}
          {gradient && colors.length < MAX_STOPS ? (
            <button
              className="page-builder__button"
              onClick={() =>
                onChange({
                  ...fill,
                  colors: [...colors, colors.at(-1) ?? fallback],
                })
              }
              type="button"
            >
              Add color
            </button>
          ) : null}
          {gradient && colors.length > 2 ? (
            <button
              className="page-builder__button"
              onClick={() => onChange({ ...fill, colors: colors.slice(0, -1) })}
              type="button"
            >
              Remove last color
            </button>
          ) : null}
        </div>
      ) : null}
      {fill?.kind === "linear" ? (
        <PageNumber
          label="Gradient angle (°)"
          max={360}
          min={0}
          onChange={(angle) => onChange({ ...fill, angle })}
          value={fill.angle}
        />
      ) : null}
    </>
  );
}

function ImageFields({
  brandDoc,
  image,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  image?: SectionImage;
  onChange: (image: SectionImage | undefined) => void;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <>
      <div className="section-style__row">
        <button
          className="page-builder__button"
          onClick={() => setPicking(true)}
          type="button"
        >
          {image ? "Change background image" : "Add background image"}
        </button>
        <SectionStudioField image={image} onChange={onChange} />
        {image ? (
          <button
            className="page-builder__button"
            onClick={() => onChange(undefined)}
            type="button"
          >
            Remove image
          </button>
        ) : null}
      </div>
      {image ? (
        <>
          <PageSelect
            label="Image fit"
            onChange={(fit) =>
              onChange({
                ...image,
                fit: fit === "contain" ? "contain" : "cover",
              })
            }
            options={options([
              ["cover", "Fill the section"],
              ["contain", "Show it whole"],
            ])}
            value={image.fit}
          />
          <PageSelect
            label="Image position"
            onChange={(position) =>
              onChange({
                ...image,
                position: position as SectionImage["position"],
              })
            }
            options={options([
              ["top", "Top"],
              ["center", "Center"],
              ["bottom", "Bottom"],
            ])}
            value={image.position}
          />
          <PageNumber
            label="Image opacity (%)"
            max={100}
            min={0}
            onChange={(opacity) => onChange({ ...image, opacity })}
            value={image.opacity}
          />
        </>
      ) : null}
      <ImagePickerDialog
        brandDoc={brandDoc}
        current={image?.url}
        onClose={() => setPicking(false)}
        onPick={(url) =>
          onChange({
            fit: image?.fit ?? "cover",
            opacity: image?.opacity ?? 100,
            position: image?.position ?? "center",
            url,
          })
        }
        open={picking}
        title="Section background image"
      />
    </>
  );
}

function ShaderFields({
  brandDoc,
  change,
  section,
}: {
  brandDoc?: BrandKitDoc | null;
  change: Change;
  section: PageContentSection;
}) {
  const [designing, setDesigning] = useState(false);
  return (
    <>
      <button
        className="page-builder__button"
        onClick={() => setDesigning(true)}
        type="button"
      >
        {section.shader ? `Shader: ${section.shader.name}` : "Add a shader"}
      </button>
      {section.shader ? (
        <>
          <button
            className="page-builder__button"
            onClick={() =>
              change({ shader: undefined, shaderOpacity: undefined })
            }
            type="button"
          >
            Remove shader
          </button>
          <PageNumber
            label="Shader opacity (%)"
            max={100}
            min={0}
            onChange={(shaderOpacity) => change({ shaderOpacity })}
            value={section.shaderOpacity ?? 40}
          />
        </>
      ) : null}
      <ShaderDesignerDialog
        library={
          brandDoc ? { name: "Brand", shaders: brandDoc.shaders } : undefined
        }
        onClose={() => setDesigning(false)}
        onDone={(shader) => {
          change({ shader: shader ?? undefined });
          setDesigning(false);
        }}
        open={designing}
        shader={section.shader ?? null}
        title="Section shader"
      />
    </>
  );
}

const PX_PER_REM = 16;
/** Words that line up as the section sits. */
const SAME = "same";

/** Content widths by name, in rem: a column of words to the page's width. */
const WIDTHS = [
  { label: "Narrow", rem: 40, title: "640px: a column of words" },
  { label: "Medium", rem: 64, title: "1024px: words and pictures" },
  { label: "Wide", rem: 80, title: "1280px: a wide grid" },
  { label: "Full", rem: 0, title: "The page's whole width" },
] as const;

/**
 * How wide the section's words and components run, before its padding: a
 * named width at a press, or the number for any other.
 */
function ContentWidth({
  onChange,
  value,
}: {
  onChange: (rem: number) => void;
  value: number;
}) {
  const named = WIDTHS.find((w) => w.rem === value);
  return (
    <div className="size-field">
      <PageSegmented
        label="Content width"
        onChange={(choice) => {
          const width = WIDTHS.find((w) => w.label === choice);
          if (width) {
            onChange(width.rem);
          }
        }}
        options={WIDTHS.map((w) => ({
          label: w.label,
          title: w.title,
          value: w.label,
        }))}
        // A width of its own presses none: the number says it.
        value={named?.label ?? ""}
      />
      <PageNumber
        label="Content width (px, 0: full)"
        max={MAX_SECTION_WIDTH * PX_PER_REM}
        min={0}
        onChange={(px) => onChange(px / PX_PER_REM)}
        value={Math.round(value * PX_PER_REM)}
      />
    </div>
  );
}

function LayoutFields({
  layout,
  onChange,
}: {
  layout: SectionLayout;
  onChange: (layout: SectionLayout) => void;
}) {
  const set = (patch: Partial<SectionLayout>) =>
    onChange({ ...layout, ...patch });
  return (
    <>
      <ContentWidth
        onChange={(maxWidth) => set({ maxWidth })}
        value={layout.maxWidth}
      />
      <PageSelect
        label="Section position"
        onChange={(align) => set({ align: align as SectionLayout["align"] })}
        options={options([
          ["left", "Left"],
          ["center", "Center"],
          ["right", "Right"],
        ])}
        value={layout.align}
      />
      <PageSelect
        label="Text align"
        onChange={(textAlign) =>
          set({
            textAlign:
              textAlign === SAME
                ? undefined
                : (textAlign as SectionLayout["align"]),
          })
        }
        options={options([
          [SAME, "Same as the section"],
          ["left", "Left"],
          ["center", "Center"],
          ["right", "Right"],
        ])}
        value={layout.textAlign ?? SAME}
      />
      <PageSelect
        label="Vertical position"
        onChange={(valign) =>
          set({ valign: valign as SectionLayout["valign"] })
        }
        options={options([
          ["top", "Top"],
          ["center", "Middle"],
          ["bottom", "Bottom"],
        ])}
        value={layout.valign}
      />
      <PageSelect
        label="Heading size"
        onChange={(headingSize) =>
          set({ headingSize: headingSize as SectionLayout["headingSize"] })
        }
        options={options([
          ["small", "Small"],
          ["medium", "Medium"],
          ["large", "Large"],
          ["huge", "Huge"],
        ])}
        value={layout.headingSize}
      />
      <PageSelect
        label="Padding"
        onChange={(padding) =>
          set({ padding: padding as SectionLayout["padding"] })
        }
        options={options([
          ["none", "None"],
          ["compact", "Compact"],
          ["normal", "Normal"],
          ["spacious", "Spacious"],
        ])}
        value={layout.padding}
      />
      <PageOptionalNumber
        label="Side padding (px)"
        max={600}
        onChange={(paddingX) => set({ paddingX })}
        placeholder="Auto"
        value={layout.paddingX}
      />
      <PageOptionalNumber
        label="Top and bottom padding (px)"
        max={600}
        onChange={(paddingY) => set({ paddingY })}
        placeholder="Auto"
        value={layout.paddingY}
      />
      <PageNumber
        label="Least height (% of window)"
        max={100}
        min={0}
        onChange={(minHeight) => set({ minHeight })}
        value={layout.minHeight}
      />
      <PageNumber
        label="Fixed height (% of window, 0: grow)"
        max={100}
        min={0}
        onChange={(height) => set({ height })}
        value={layout.height ?? 0}
      />
    </>
  );
}

/** A section font with no alignment of its own: it follows Text position. */
const withoutAlign = (font: PageContentSection["bodyFont"]) => {
  if (!font) {
    return font;
  }
  const { textAlign: _, ...rest } = font;
  return Object.keys(rest).length ? rest : undefined;
};

export function PageSectionStyleFields({
  brandDoc,
  change,
  fallbackColor,
  section,
}: {
  brandDoc?: BrandKitDoc | null;
  change: Change;
  /** The page's own color, where a new fill starts. */
  fallbackColor: string;
  section: PageContentSection;
}) {
  const hero = section.placement === "hero";
  // The layout shown: the saved one, or the default it falls back to. Text
  // position is compared against this, so a change of something else on a
  // default layout keeps the fonts' alignment.
  const current =
    section.layout ?? (hero ? DEFAULT_HERO_LAYOUT : DEFAULT_SECTION_LAYOUT);
  return (
    <>
      <h4 className="section-style__heading">Layout</h4>
      <LayoutFields
        layout={current}
        onChange={(layout) =>
          change({
            layout,
            // Text position is the section's one alignment: a choice here
            // clears what its fonts carried, which otherwise won.
            ...(layout.align === current.align
              ? {}
              : {
                  bodyFont: withoutAlign(section.bodyFont),
                  headingFont: withoutAlign(section.headingFont),
                }),
          })
        }
      />
      <h4 className="section-style__heading">Background</h4>
      <FillFields
        fallback={fallbackColor}
        fill={section.fill}
        onChange={(fill) => change({ fill })}
      />
      <ImageFields
        brandDoc={brandDoc}
        image={section.image}
        onChange={(image) => change({ image })}
      />
      <ShaderFields brandDoc={brandDoc} change={change} section={section} />
    </>
  );
}
