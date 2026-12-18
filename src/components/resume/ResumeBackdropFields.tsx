import "../../boards/studio/Studio.css";
import { Plus } from "lucide-react";
import {
  BACKDROP_EDGES,
  BACKDROP_RANGES,
  type BackdropArea,
  type BackdropEdge,
  GLOW_RANGES,
  MAX_GLOWS,
  newGlow,
  type ResumeBackdrop,
  type ResumeGlow,
} from "../../../config/resumeBackdrop";
import { studioPickOf } from "../../boards/studio/layouts/studioBackground";
import { StudioControls } from "../../boards/studio/StudioControls";
import { StudioPictureField } from "../../boards/studio/StudioPictureField";
import { setValue } from "../../boards/studio/setValue";
import { defaultsOf, IMAGE_TOOLS } from "../../boards/studio/tools";
import { Button } from "../ui/button";
import { ResumeChoice, ResumeColor, ResumeRange } from "./ResumeControls";

const AREA_LABELS: Record<BackdropArea, string> = {
  header: "Header",
  page: "Whole page",
  side: "Side column",
};

const EDGE_LABELS: Record<BackdropEdge, string> = {
  bottom: "Bottom",
  left: "Left",
  none: "None",
  right: "Right",
  top: "Top",
};

const percent = (v: number) => `${v}%`;
const points = (v: number) => `${v} pt`;

/** Drawn with no photo behind it, so a tool's photo setting is left out. */
const noPhoto = () => undefined;

function StudioPicture({
  onChange,
  palette,
  value,
}: {
  onChange: (next: string) => void;
  palette: string[];
  value: string;
}) {
  const pick = studioPickOf(value);
  const tool = IMAGE_TOOLS.find((t) => t.id === pick?.tool);
  const params = tool?.params.filter((p) => p.type !== "image") ?? [];
  return (
    <div className="cv-item__fields">
      <StudioPictureField
        editable
        label="Studio picture"
        onChange={onChange}
        value={value}
      />
      {tool && pick ? (
        <StudioControls
          image={null}
          onChange={(key, next) =>
            onChange(
              JSON.stringify({
                tool: tool.id,
                values: setValue(
                  tool.params,
                  { ...defaultsOf(tool.params), ...pick.values },
                  key,
                  next
                ),
              })
            )
          }
          onImage={noPhoto}
          palette={palette}
          params={params}
          sections={tool.sections}
          values={pick.values}
        />
      ) : null}
    </div>
  );
}

function Glow({
  glow,
  onChange,
  onRemove,
}: {
  glow: ResumeGlow;
  onChange: (glow: ResumeGlow) => void;
  onRemove: () => void;
}) {
  const range = (key: keyof typeof GLOW_RANGES, label: string) => (
    <ResumeRange
      format={percent}
      label={label}
      {...GLOW_RANGES[key]}
      onChange={(value) => onChange({ ...glow, [key]: value })}
      value={glow[key]}
    />
  );
  return (
    <div className="cv-item">
      <div className="cv-item__head">
        <ResumeColor
          label="Glow color"
          onChange={(color) => onChange({ ...glow, color })}
          value={glow.color}
        />
        <Button onClick={onRemove} size="xs" type="button" variant="ghost">
          Remove
        </Button>
      </div>
      <div className="cv-item__fields">
        {range("x", "Across")}
        {range("y", "Down")}
        {range("size", "Size")}
        {range("opacity", "Strength")}
      </div>
    </div>
  );
}

/**
 * What the resume is drawn over: a Studio picture with its own settings, soft
 * glows of color, and a gradient blur toward one edge.
 */
export function ResumeBackdropFields({
  backdrop,
  hasSide,
  onChange,
  palette,
}: {
  backdrop: ResumeBackdrop;
  hasSide: boolean;
  onChange: (backdrop: ResumeBackdrop) => void;
  palette: string[];
}) {
  const set = <K extends keyof ResumeBackdrop>(
    key: K,
    value: ResumeBackdrop[K]
  ) => onChange({ ...backdrop, [key]: value });
  const range = (
    key: keyof typeof BACKDROP_RANGES,
    label: string,
    format = percent
  ) => (
    <ResumeRange
      format={format}
      label={label}
      {...BACKDROP_RANGES[key]}
      onChange={(value) => set(key, value)}
      value={backdrop[key]}
    />
  );
  const areas: BackdropArea[] = hasSide
    ? ["page", "header", "side"]
    : ["page", "header"];
  const glowColor =
    palette[backdrop.glows.length % palette.length] ?? "#8f7bff";

  return (
    <section className="cv-group">
      <h3 className="cv-group__title">Background</h3>
      <ResumeChoice
        label="Behind"
        labels={AREA_LABELS}
        onChange={(area) => set("area", area)}
        options={areas}
        value={areas.includes(backdrop.area) ? backdrop.area : "page"}
      />

      <StudioPicture
        onChange={(picture) => set("picture", picture)}
        palette={palette}
        value={backdrop.picture}
      />
      {backdrop.picture ? range("pictureOpacity", "Picture strength") : null}

      <div className="cv-group__head">
        <h4 className="cv-field__label">Gradient glows</h4>
        {backdrop.glows.length < MAX_GLOWS ? (
          <Button
            onClick={() =>
              set("glows", [
                ...backdrop.glows,
                newGlow(backdrop.glows.length, glowColor),
              ])
            }
            size="xs"
            type="button"
            variant="ghost"
          >
            <Plus />
            Add glow
          </Button>
        ) : null}
      </div>
      {backdrop.glows.map((glow) => (
        <Glow
          glow={glow}
          key={glow.id}
          onChange={(next) =>
            set(
              "glows",
              backdrop.glows.map((g) => (g.id === glow.id ? next : g))
            )
          }
          onRemove={() =>
            set(
              "glows",
              backdrop.glows.filter((g) => g.id !== glow.id)
            )
          }
        />
      ))}
      {backdrop.glows.length > 0
        ? range("blur", "Glow softness", points)
        : null}

      <ResumeChoice
        label="Gradient blur toward"
        labels={EDGE_LABELS}
        onChange={(edge) => set("edge", edge)}
        options={BACKDROP_EDGES}
        value={backdrop.edge}
      />
      {backdrop.edge === "none" ? null : (
        <>
          {range("edgeBlur", "Blur", points)}
          {range("edgeReach", "Reach")}
          {range("wash", "Fade to paper")}
        </>
      )}
    </section>
  );
}
