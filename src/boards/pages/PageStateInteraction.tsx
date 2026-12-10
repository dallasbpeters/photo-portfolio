import { layerText } from "../../../config/conceptKinds.js";
import { withStep } from "../../../config/conceptSteps.js";
import { PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";

const NONE = "none";

const ANIMATIONS = [
  "fade",
  "rise",
  "drop",
  "from-right",
  "from-left",
  "pop",
] as const;

/** What moves a page from one state to the next, and how the next comes in. */
export function StateInteraction({
  editor,
}: {
  editor: ReturnType<typeof usePageCanvas>;
}) {
  const { resolved, concept, step, steps, all, at, write } = editor;
  if (!step || steps.length < 2) {
    return null;
  }
  const save = (next: typeof step) =>
    write({ ...resolved, concept: withStep(concept, at, next) });
  const options = all.map((el) => ({
    label: `${el.kind} · ${layerText(el) || "Untitled"}`,
    value: el.id,
  }));
  return (
    <PageSection title={`State ${at + 1} interaction`}>
      <PageSelect
        label="Click to next state"
        onChange={(id) =>
          save({ ...step, trigger: id === NONE ? undefined : id })
        }
        options={[{ label: "Use Next", value: NONE }, ...options]}
        value={step.trigger ?? NONE}
      />
      <PageSelect
        label="Animate in"
        onChange={(id) =>
          save({
            ...step,
            enter:
              id === NONE
                ? undefined
                : { animation: step.enter?.animation ?? "fade", element: id },
          })
        }
        options={[{ label: "No animation", value: NONE }, ...options]}
        value={step.enter?.element ?? NONE}
      />
      {step.enter ? (
        <PageSelect
          label="Animation"
          onChange={(animation) =>
            save({
              ...step,
              enter: {
                animation: animation as (typeof ANIMATIONS)[number],
                element: step.enter?.element ?? "",
              },
            })
          }
          options={ANIMATIONS.map((a) => ({ label: a, value: a }))}
          value={step.enter.animation}
        />
      ) : null}
    </PageSection>
  );
}
