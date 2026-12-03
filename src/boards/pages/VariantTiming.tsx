import {
  MOTION_EASING_LABELS,
  MOTION_EASINGS,
  type MotionEasing,
} from "../../../config/componentMotion.js";
import {
  DEFAULT_DELAY,
  DEFAULT_DURATION,
  type StateTrigger,
} from "../../../config/componentTriggers.js";
import { PageNumber, PageSelect } from "./PageFields";

export function VariantTiming({
  trigger,
  onChange,
  layer = false,
}: {
  trigger: StateTrigger;
  onChange: (trigger: StateTrigger) => void;
  layer?: boolean;
}) {
  return (
    <>
      <PageNumber
        label={layer ? "Layer transition (ms)" : "Transition (ms)"}
        max={2000}
        onChange={(duration) => onChange({ ...trigger, duration })}
        value={trigger.duration ?? DEFAULT_DURATION}
      />
      {(trigger.on === "delay" || trigger.on === "click") && (
        <PageNumber
          label={layer ? "Layer delay (ms)" : "Delay (ms)"}
          max={30_000}
          onChange={(delay) => onChange({ ...trigger, delay })}
          value={trigger.delay ?? (trigger.on === "delay" ? DEFAULT_DELAY : 0)}
        />
      )}
      <PageSelect
        label={layer ? "Layer easing" : "Easing"}
        onChange={(value) =>
          onChange({ ...trigger, easing: value as MotionEasing })
        }
        options={MOTION_EASINGS.map((value) => ({
          label: MOTION_EASING_LABELS[value],
          value,
        }))}
        value={trigger.easing ?? "easeOut"}
      />
    </>
  );
}
