import { useRef, useState } from "react";
import type {
  ComponentMotion,
  MotionTransition,
  VariantInteraction,
} from "../../../../config/componentMotion";
import type { BoardItem } from "../../../types";
import type { BrandComponent } from "../../components/model";
import {
  addState,
  basesOf,
  enterState,
  type Geometry,
  leaveState,
  removeState,
} from "./motionStates";

interface Shown {
  items: BoardItem[];
  motion: ComponentMotion | null;
}

/**
 * The states of the component open on its own screen (motionStates.ts):
 * which one the layers show, and the states and transition as they'll be
 * saved. `settled` is the layers back in the first state with the shown
 * state kept, which is what Done saves.
 */
export const useMotionStates = ({
  editing,
  items,
  onChange,
}: {
  editing: { component: BrandComponent; instance: BoardItem } | null;
  items: BoardItem[];
  onChange: (next: BoardItem[]) => void;
}) => {
  const instanceId = editing?.instance.id ?? null;
  const [forId, setForId] = useState(instanceId);
  const [motion, setMotion] = useState<ComponentMotion | null>(
    editing?.component.placement.motion ?? null
  );
  const [active, setActive] = useState(0);
  const bases = useRef<Map<string, Geometry> | null>(null);
  // A different component opened: its own states, from the first.
  if (forId !== instanceId) {
    setForId(instanceId);
    setMotion(editing?.component.placement.motion ?? null);
    setActive(0);
    bases.current = null;
  }

  const settled = (): Shown =>
    motion && instanceId && active > 0 && bases.current
      ? leaveState(items, instanceId, motion, active, bases.current)
      : { items, motion };

  const show = (from: Shown, index: number) => {
    if (!instanceId) {
      return;
    }
    const state = from.motion?.states[index];
    if (state && index > 0) {
      bases.current = basesOf(from.items, instanceId);
      onChange(enterState(from.items, instanceId, state, bases.current));
    } else {
      bases.current = null;
      onChange(from.items);
    }
    setMotion(from.motion);
    setActive(state ? index : 0);
  };

  const setTransition = (patch: Partial<MotionTransition>) =>
    setMotion((was) =>
      was
        ? {
            ...was,
            transitions: was.transitions.map((t, i) =>
              i === 0 ? { ...t, ...patch } : t
            ),
          }
        : was
    );

  return {
    active,
    add: () => {
      const now = settled();
      const next = addState(now.motion ?? undefined, active);
      show({ ...now, motion: next }, next.states.length - 1);
    },
    motion,
    remove: (index: number) => {
      const now = settled();
      const next = now.motion ? removeState(now.motion, index) : null;
      show({ ...now, motion: next }, 0);
    },
    rename: (index: number, name: string) =>
      setMotion((was) =>
        was
          ? {
              ...was,
              states: was.states.map((s, i) =>
                i === index ? { ...s, name: name.slice(0, 40) } : s
              ),
            }
          : was
      ),
    setInteraction: (
      source: string | undefined,
      to: string | null,
      timing?: Pick<VariantInteraction, "duration" | "delay" | "easing">
    ) => {
      setMotion((was) => {
        const from = was?.states[active]?.id;
        if (!(was && from)) {
          return was;
        }
        const interactions = (was.interactions ?? []).filter(
          (r) => r.from !== from || r.source !== source
        );
        if (to) {
          const existing = was.interactions?.find(
            (r) => r.from === from && r.source === source
          );
          interactions.push({
            ...existing,
            ...timing,
            from,
            to,
            ...(source ? { source } : {}),
          });
        }
        return { ...was, interactions };
      });
    },
    setTransition,
    settled,
    show: (index: number) => show(settled(), index),
  };
};

export type MotionStates = ReturnType<typeof useMotionStates>;
