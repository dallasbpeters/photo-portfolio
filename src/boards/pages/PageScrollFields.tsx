import type {
  EffectPose,
  ScrollEffect,
} from "../../../config/conceptEffects.js";
import { PageNumber, PageSelect } from "./PageFields";

const POSE = [
  ["opacity", "opacity %", 0, 100, 100],
  ["scale", "scale", 0, 5, 1],
  ["rotate", "rotate °", -360, 360, 0],
  ["x", "x", -2000, 2000, 0],
  ["y", "y", -2000, 2000, 0],
] as const;

function ScrollPose({
  label,
  onChange,
  pose,
}: {
  label: string;
  onChange: (pose: EffectPose) => void;
  pose: EffectPose;
}) {
  return (
    <div className="page-builder__numbers">
      {POSE.map(([key, name, min, max, rest]) => (
        <PageNumber
          key={key}
          label={`${label} ${name}`}
          max={max}
          min={min}
          onChange={(value) => onChange({ ...pose, [key]: value })}
          value={pose[key] ?? rest}
        />
      ))}
    </div>
  );
}

const OFF = "off";

/**
 * Scroll effects, Framer style: a speed against the page (parallax), a move
 * from one pose to another as the layer crosses the window, and sticking
 * at a top offset for a distance.
 */
export function PageScrollFields({
  onChange,
  scroll,
}: {
  onChange: (scroll: ScrollEffect | undefined) => void;
  scroll: ScrollEffect | undefined;
}) {
  const current = scroll ?? {};
  const set = (patch: Partial<ScrollEffect>) => {
    const next = Object.fromEntries(
      Object.entries({ ...current, ...patch }).filter(
        ([, value]) => value !== undefined
      )
    ) as ScrollEffect;
    onChange(Object.keys(next).length ? next : undefined);
  };
  const moving = Boolean(current.from || current.to);
  return (
    <>
      <PageNumber
        label="Scroll speed %"
        max={300}
        min={-200}
        onChange={(speed) => set({ speed: speed === 100 ? undefined : speed })}
        value={current.speed ?? 100}
      />
      <PageSelect
        label="While scrolling"
        onChange={(next) =>
          set(
            next === OFF
              ? { from: undefined, to: undefined }
              : { from: { opacity: 0, y: 80 }, to: { opacity: 100, y: 0 } }
          )
        }
        options={[
          { label: "Stays as designed", value: OFF },
          { label: "Moves between two poses", value: "on" },
        ]}
        value={moving ? "on" : OFF}
      />
      {moving ? (
        <>
          <ScrollPose
            label="Entering"
            onChange={(from) => set({ from })}
            pose={current.from ?? {}}
          />
          <ScrollPose
            label="Leaving"
            onChange={(to) => set({ to })}
            pose={current.to ?? {}}
          />
        </>
      ) : null}
      <PageSelect
        label="Sticky"
        onChange={(next) =>
          set({
            sticky: next === OFF ? undefined : { distance: 400, top: 0 },
          })
        }
        options={[
          { label: "Scrolls with the page", value: OFF },
          { label: "Sticks while scrolling", value: "on" },
        ]}
        value={current.sticky ? "on" : OFF}
      />
      {current.sticky ? (
        <div className="page-builder__numbers">
          <PageNumber
            label="Stick at top"
            max={2000}
            min={-2000}
            onChange={(top) =>
              set({
                sticky: { distance: current.sticky?.distance ?? 400, top },
              })
            }
            value={current.sticky.top}
          />
          <PageNumber
            label="Stick for px"
            max={20_000}
            onChange={(distance) =>
              set({ sticky: { distance, top: current.sticky?.top ?? 0 } })
            }
            value={current.sticky.distance}
          />
        </div>
      ) : null}
    </>
  );
}
