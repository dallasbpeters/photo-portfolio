import { createElement, useEffect, useRef } from "react";
import type { BoardItem } from "../../../types";
import {
  openComponentEditor,
  useComponentScreenOpen,
} from "../../components/componentEditorEvents";
import { instanceOf } from "../../components/model";
import { MotionStatesBar } from "./MotionStatesBar";
import { editLinkOf, type useComponents } from "./useComponents";
import { useMotionStates } from "./useMotionStates";

/**
 * The frame editor as a component's own screen (ComponentEditorHost), or as
 * the frame editor with that screen able to open over it.
 *
 * As the screen: the copy it was given is opened for editing as soon as it
 * mounts, Done and Esc save the component, and the screen closes when the
 * editing ends. As a frame editor: a copy opens in the screen, and the keys
 * are left to the screen while it is open.
 */

/** A component's own screen: the layers rail and the artboard, no brand panel. */
const SCREEN_COLUMNS = { gridTemplateColumns: "15rem minmax(0, 1fr) 0" };

/** A copy's component, opened in its own screen. */
const openScreenFor = (item: BoardItem) => {
  const componentId = instanceOf(item)?.component;
  if (componentId) {
    openComponentEditor({ componentId });
  }
};

export const useComponentScreen = ({
  comps,
  copyId,
  items,
  onChange,
  onClose,
  panels,
  selected,
}: {
  comps: ReturnType<typeof useComponents>;
  /** The copy this editor opens, when it is a component's own screen. */
  copyId: string | undefined;
  items: BoardItem[];
  onChange: (next: BoardItem[]) => void;
  onClose: () => void;
  selected: BoardItem | null;
  panels: { className: string; style: Record<string, string> };
}) => {
  const started = useRef<boolean>(false);
  const screenOpen = useComponentScreenOpen();
  // Its states and transition, on its own screen only.
  const states = useMotionStates({
    editing: copyId ? comps.editing : null,
    items,
    onChange,
  });
  useEffect(() => {
    if (!copyId) {
      return;
    }
    if (started.current) {
      if (!comps.editing) {
        onClose();
      }
      return;
    }
    const copy = items.find((i) => i.id === copyId);
    if (copy && comps.lookup(instanceOf(copy)?.component ?? "")) {
      started.current = true;
      comps.startEdit(copy);
    }
  }, [comps, copyId, items, onClose]);

  if (!copyId) {
    return {
      bar: null,
      className: panels.className,
      finish: onClose,
      open: openScreenFor,
      paused: screenOpen,
      style: panels.style,
    };
  }
  return {
    bar: createElement(MotionStatesBar, {
      editing: comps.editing,
      source: selected ? editLinkOf(selected)?.l : undefined,
      sourceName: selected?.body || selected?.kind,
      states,
    }),
    className: `${panels.className} creative--side-hidden`,
    finish: () => {
      const now = states.settled();
      void comps.finishEdit(true, now);
    },
    open: comps.startEdit,
    paused: false,
    style: SCREEN_COLUMNS,
  };
};
