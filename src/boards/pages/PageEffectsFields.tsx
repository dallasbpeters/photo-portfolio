import {
  type AppearEffect,
  type AppearTrigger,
  BLEND_MODES,
  type BlendMode,
  type EffectEase,
  type EffectPose,
  type LayerEffects,
} from "../../../config/conceptEffects.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { PageNumber, PageSelect } from "./PageFields";
import { PageScrollFields } from "./PageScrollFields";
import { PageSection } from "./PageSection";

const NONE = "none";

const BLEND_OPTIONS = BLEND_MODES.map((mode) => ({
  label: mode === "normal" ? "Normal" : mode.replace("-", " "),
  value: mode,
}));

const EASE_OPTIONS: { label: string; value: EffectEase }[] = [
  { label: "Ease", value: "ease" },
  { label: "Ease out", value: "easeOut" },
  { label: "Linear", value: "linear" },
  { label: "Spring", value: "spring" },
  { label: "Bouncy", value: "bouncy" },
];

/** Starting poses for appear effects, as Framer's presets name them. */
const APPEAR_PRESETS: Record<string, EffectPose> = {
  blurIn: { blur: 12, opacity: 0 },
  fadeIn: { opacity: 0 },
  scaleIn: { opacity: 0, scale: 0.85 },
  slideLeft: { opacity: 0, x: 48 },
  slideUp: { opacity: 0, y: 40 },
};
const PRESET_OPTIONS = [
  { label: "Custom", value: NONE },
  { label: "Fade in", value: "fadeIn" },
  { label: "Slide up", value: "slideUp" },
  { label: "Slide in from right", value: "slideLeft" },
  { label: "Scale in", value: "scaleIn" },
  { label: "Blur in", value: "blurIn" },
];

const POSE_FIELDS = [
  ["opacity", "Opacity %", 0, 100],
  ["scale", "Scale", 0, 5],
  ["rotate", "Rotate °", -360, 360],
  ["x", "X", -2000, 2000],
  ["y", "Y", -2000, 2000],
  ["blur", "Blur", 0, 100],
] as const;

const DEFAULTS: Record<keyof EffectPose, number> = {
  blur: 0,
  opacity: 100,
  rotate: 0,
  scale: 1,
  x: 0,
  y: 0,
};

/** Drops unset keys, so clearing every effect leaves nothing stored. */
const settled = <T extends object>(value: T): T | undefined => {
  const kept = Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined)
  ) as T;
  return Object.keys(kept).length ? kept : undefined;
};

function PoseFields({
  label,
  onChange,
  pose,
  withBlur = false,
}: {
  label: string;
  onChange: (pose: EffectPose) => void;
  pose: EffectPose;
  withBlur?: boolean;
}) {
  return (
    <div className="page-builder__numbers">
      {POSE_FIELDS.filter(([key]) => withBlur || key !== "blur").map(
        ([key, name, min, max]) => (
          <PageNumber
            key={key}
            label={`${label} ${name.toLowerCase()}`}
            max={max}
            min={min}
            onChange={(value) => onChange({ ...pose, [key]: value })}
            value={pose[key] ?? DEFAULTS[key]}
          />
        )
      )}
    </div>
  );
}

function InteractionFields({
  effects,
  set,
}: {
  effects: LayerEffects;
  set: (patch: Partial<LayerEffects>) => void;
}) {
  return (
    <>
      {(["hover", "press"] as const).map((state) => (
        <div key={state}>
          <PageSelect
            label={state === "hover" ? "On hover" : "On press"}
            onChange={(next) =>
              set({
                [state]:
                  next === NONE
                    ? undefined
                    : { scale: state === "hover" ? 1.05 : 0.95 },
              })
            }
            options={[
              { label: "Nothing", value: NONE },
              { label: "Move", value: "on" },
            ]}
            value={effects[state] ? "on" : NONE}
          />
          {effects[state] ? (
            <PoseFields
              label={state === "hover" ? "Hover" : "Press"}
              onChange={(pose) => set({ [state]: pose })}
              pose={effects[state] ?? {}}
            />
          ) : null}
        </div>
      ))}
      {effects.hover || effects.press ? (
        <div className="page-builder__numbers">
          <PageNumber
            label="Transition ms"
            max={5000}
            onChange={(duration) =>
              set({
                transition: {
                  duration,
                  ease: effects.transition?.ease ?? "ease",
                },
              })
            }
            value={effects.transition?.duration ?? 200}
          />
          <PageSelect
            label="Curve"
            onChange={(ease) =>
              set({
                transition: {
                  duration: effects.transition?.duration ?? 200,
                  ease: ease as EffectEase,
                },
              })
            }
            options={EASE_OPTIONS}
            value={effects.transition?.ease ?? "ease"}
          />
        </div>
      ) : null}
    </>
  );
}

function AppearFields({
  appear,
  set,
}: {
  appear: AppearEffect | undefined;
  set: (appear: AppearEffect | undefined) => void;
}) {
  return (
    <>
      <PageSelect
        label="Appear"
        onChange={(trigger) =>
          set(
            trigger === NONE
              ? undefined
              : {
                  delay: appear?.delay ?? 0,
                  duration: appear?.duration ?? 600,
                  from: appear?.from ?? { opacity: 0, y: 40 },
                  trigger: trigger as AppearTrigger,
                }
          )
        }
        options={[
          { label: "No appear effect", value: NONE },
          { label: "On page load", value: "load" },
          { label: "When scrolled into view", value: "inView" },
        ]}
        value={appear?.trigger ?? NONE}
      />
      {appear ? (
        <>
          <PageSelect
            label="Appear preset"
            onChange={(preset) => {
              const from = APPEAR_PRESETS[preset];
              if (from) {
                set({ ...appear, from });
              }
            }}
            options={PRESET_OPTIONS}
            value={
              Object.entries(APPEAR_PRESETS).find(
                ([, pose]) =>
                  JSON.stringify(pose) === JSON.stringify(appear.from)
              )?.[0] ?? NONE
            }
          />
          <PoseFields
            label="Appear from"
            onChange={(from) => set({ ...appear, from })}
            pose={appear.from}
            withBlur
          />
          <div className="page-builder__numbers">
            <PageNumber
              label="Appear ms"
              max={10_000}
              onChange={(duration) => set({ ...appear, duration })}
              value={appear.duration}
            />
            <PageNumber
              label="Appear delay ms"
              max={10_000}
              onChange={(delay) => set({ ...appear, delay })}
              value={appear.delay}
            />
          </div>
        </>
      ) : null}
    </>
  );
}

/**
 * The selected layer's effects, Framer style: its look at rest, how it
 * moves under the pointer and when pressed, and how it appears.
 */
export function PageEffectsFields({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (effects: LayerEffects | undefined) => void;
}) {
  const effects = element.effects ?? {};
  const set = (patch: Partial<LayerEffects>) =>
    onChange(settled({ ...effects, ...patch }));
  return (
    <PageSection open={Boolean(element.effects)} title="Effects">
      <div className="page-builder__numbers">
        <PageNumber
          label="Opacity %"
          max={100}
          onChange={(opacity) =>
            set({ opacity: opacity === 100 ? undefined : opacity })
          }
          value={effects.opacity ?? 100}
        />
        <PageNumber
          label="Rotation °"
          max={360}
          min={-360}
          onChange={(rotate) => set({ rotate: rotate || undefined })}
          value={effects.rotate ?? 0}
        />
        <PageNumber
          label="Layer blur"
          max={100}
          onChange={(blur) => set({ blur: blur || undefined })}
          value={effects.blur ?? 0}
        />
        <PageNumber
          label="Background blur"
          max={100}
          onChange={(backdropBlur) =>
            set({ backdropBlur: backdropBlur || undefined })
          }
          value={effects.backdropBlur ?? 0}
        />
      </div>
      <PageSelect
        label="Blend"
        onChange={(blend) =>
          set({ blend: blend === "normal" ? undefined : (blend as BlendMode) })
        }
        options={BLEND_OPTIONS}
        value={effects.blend ?? "normal"}
      />
      <InteractionFields effects={effects} set={set} />
      <AppearFields appear={effects.appear} set={(appear) => set({ appear })} />
      <PageScrollFields
        onChange={(scroll) => set({ scroll })}
        scroll={effects.scroll}
      />
    </PageSection>
  );
}
