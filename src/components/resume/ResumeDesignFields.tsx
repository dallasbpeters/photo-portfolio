import {
  PAGE_SIZES,
  type ResumeDoc,
  type ResumePageSize,
  type ResumeStyle,
  STYLE_CHOICES,
  STYLE_RANGES,
} from "../../../config/resumePage";
import {
  RESUME_THEMES,
  resolveResumeStyle,
  withSetting,
} from "../../../config/resumeThemes";
import { Button } from "../ui/button";
import { ResumeBackdropFields } from "./ResumeBackdropFields";
import {
  ResumeChoice,
  ResumeColor,
  ResumeFont,
  ResumeRange,
} from "./ResumeControls";
import { ResumeThemeTiles } from "./ResumeThemeTiles";

const LABELS = {
  bullet: { dash: "Dash", dot: "Dot", none: "None" },
  contactPlace: { header: "Under the name", side: "Side column" },
  dateStyle: { below: "Under title", column: "Own column", right: "Right" },
  header: { band: "Color band", center: "Centered", left: "Left" },
  layout: {
    gutter: "Label gutter",
    "sidebar-left": "Side left",
    "sidebar-right": "Side right",
    single: "One column",
  },
  panel: { card: "Cards", glass: "Glass", none: "On the page" },
  photo: {
    circle: "Circle",
    none: "None",
    rounded: "Rounded",
    square: "Square",
  },
  skillStyle: { inline: "Inline", list: "List", tags: "Tags" },
  titleStyle: {
    bar: "Bar",
    caps: "Capitals",
    plain: "Plain",
    rule: "Underlined",
  },
} as const;

const COLOR_LABELS: [keyof ResumeStyle, string][] = [
  ["accent", "Accent"],
  ["ink", "Text"],
  ["muted", "Quiet text"],
  ["paper", "Paper"],
  ["sideFill", "Side column"],
  ["sideInk", "Side text"],
  ["bandFill", "Band"],
  ["bandInk", "Band text"],
];

const PAGE_LABELS: Record<ResumePageSize, string> = {
  a4: PAGE_SIZES.a4.label,
  letter: PAGE_SIZES.letter.label,
};

export function ResumeDesignFields({
  doc,
  onChange,
}: {
  doc: ResumeDoc;
  onChange: (doc: ResumeDoc) => void;
}) {
  const style = resolveResumeStyle(doc);
  const changed = Object.keys(doc.style).length;
  const set = <K extends keyof ResumeStyle>(key: K, value: ResumeStyle[K]) =>
    onChange({ ...doc, style: withSetting(doc, key, value) });
  const range = (key: keyof typeof STYLE_RANGES) => ({
    ...STYLE_RANGES[key],
    onChange: (value: number) => set(key, value),
    value: style[key],
  });
  const choice = <K extends keyof typeof STYLE_CHOICES>(key: K) => ({
    labels: LABELS[key] as Record<(typeof STYLE_CHOICES)[K][number], string>,
    onChange: (value: (typeof STYLE_CHOICES)[K][number]) =>
      set(key, value as ResumeStyle[K]),
    options: STYLE_CHOICES[key],
    value: style[key] as (typeof STYLE_CHOICES)[K][number],
  });
  const hasSide =
    style.layout === "sidebar-left" || style.layout === "sidebar-right";

  return (
    <div className="cv-panel">
      <section className="cv-group">
        <header className="cv-group__head">
          <h3 className="cv-group__title">Theme</h3>
          {changed > 0 ? (
            <Button
              onClick={() => onChange({ ...doc, style: {} })}
              size="xs"
              type="button"
              variant="ghost"
            >
              Reset {changed} {changed === 1 ? "change" : "changes"}
            </Button>
          ) : null}
        </header>
        <ResumeThemeTiles
          current={doc.theme}
          data={doc.data}
          onPick={(theme) => onChange({ ...doc, style: {}, theme })}
          pageSize={doc.page}
          themes={RESUME_THEMES}
        />
        <p className="cv-field__hint">
          Picking a theme clears your changes to the one before.
        </p>
      </section>

      <section className="cv-group">
        <h3 className="cv-group__title">Page and layout</h3>
        <ResumeChoice
          label="Paper"
          labels={PAGE_LABELS}
          onChange={(page) => onChange({ ...doc, page })}
          options={["letter", "a4"]}
          value={doc.page}
        />
        <ResumeChoice label="Layout" {...choice("layout")} />
        {style.layout === "single" ? null : (
          <ResumeRange
            format={(v) => `${v}%`}
            label={hasSide ? "Side column width" : "Gutter width"}
            {...range("sideWidth")}
          />
        )}
        <ResumeRange
          format={(v) => `${v.toFixed(2)} in`}
          label="Margins"
          {...range("margin")}
        />
        <ResumeChoice label="Header" {...choice("header")} />
        {hasSide ? (
          <ResumeChoice label="Contact details" {...choice("contactPlace")} />
        ) : null}
        <ResumeChoice label="Photo" {...choice("photo")} />
        {style.photo === "none" ? null : (
          <ResumeRange
            format={(v) => `${v.toFixed(2)} in`}
            label="Photo size"
            {...range("photoSize")}
          />
        )}
      </section>

      <ResumeBackdropFields
        backdrop={style.backdrop}
        hasSide={hasSide}
        onChange={(backdrop) => set("backdrop", backdrop)}
        palette={[style.accent, style.bandFill, style.sideFill, style.paper]}
      />

      <section className="cv-group">
        <h3 className="cv-group__title">Sections</h3>
        <ResumeChoice label="Panels" {...choice("panel")} />
        {style.panel === "none" ? null : (
          <>
            <ResumeRange
              format={(v) => `${v}%`}
              label="Panel fill"
              {...range("panelOpacity")}
            />
            <ResumeRange
              format={(v) => `${v} pt`}
              label="Corner rounding"
              {...range("radius")}
            />
          </>
        )}
      </section>

      <section className="cv-group">
        <h3 className="cv-group__title">Type</h3>
        <div className="cv-group__pair">
          <ResumeFont
            label="Headings"
            onChange={(v) => set("headingFont", v)}
            value={style.headingFont}
          />
          <ResumeFont
            label="Text"
            onChange={(v) => set("bodyFont", v)}
            value={style.bodyFont}
          />
        </div>
        <ResumeRange
          format={(v) => `${v} pt`}
          label="Name size"
          {...range("nameSize")}
        />
        <ResumeRange
          format={(v) => `${v} pt`}
          label="Text size"
          {...range("baseSize")}
        />
        <ResumeRange
          format={(v) => v.toFixed(2)}
          label="Line spacing"
          {...range("lineHeight")}
        />
        <ResumeRange label="Heading weight" {...range("headingWeight")} />
      </section>

      <section className="cv-group">
        <h3 className="cv-group__title">Colors</h3>
        <div className="cv-group__swatches">
          {COLOR_LABELS.map(([key, label]) => (
            <ResumeColor
              key={key}
              label={label}
              onChange={(v) => set(key, v)}
              value={String(style[key])}
            />
          ))}
        </div>
      </section>

      <section className="cv-group">
        <h3 className="cv-group__title">Details</h3>
        <ResumeRange
          format={(v) => `${Math.round(v * 100)}%`}
          label="Space between"
          {...range("spacing")}
        />
        <ResumeChoice label="Section titles" {...choice("titleStyle")} />
        <ResumeChoice label="Dates" {...choice("dateStyle")} />
        <ResumeChoice label="Skills" {...choice("skillStyle")} />
        <ResumeChoice label="Bullets" {...choice("bullet")} />
      </section>
    </div>
  );
}
