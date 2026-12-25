import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react";
import { toast } from "sonner";
import { useConfirm } from "../../components/admin/ConfirmProvider";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "../brand/ActiveBrand";
import { componentsApi } from "../creative/components/componentsApi";
import { FilterLayerProvider } from "../filters/FilterLayerContext";
import { blockOf } from "../stack/stackTree";
import { ComponentEditorHost } from "./ComponentEditorHost";
import { openComponentEditor } from "./componentEditorEvents";
import { draftFrom, instanceOf, newInstance } from "./model";
import { startingProps } from "./startingProps";
import { rememberComponents } from "./store";

/**
 * Make component straight on the board, as Framer does on its canvas: the
 * selected texts, pictures and drawings are saved to the active brand as a
 * component and replaced by a copy of it where they were. From the
 * right-click menu, or Option-Command-K. Its states and transitions are then
 * set on its own screen (Edit component).
 */

/** What a component can hold (api/_lib/brandComponents.ts). */
const LAYER_KINDS = new Set(["text", "note", "reference", "photo", "drawing"]);

export const canMakeComponent = (chosen: BoardItem[]) =>
  chosen.length > 0 && chosen.every((i) => LAYER_KINDS.has(i.kind));

/** A copy on the board opens its component's own screen. */
export const openerOf = (item: BoardItem) => {
  const componentId = instanceOf(item)?.component;
  return componentId ? () => openComponentEditor({ componentId }) : undefined;
};

type Make = (chosen: BoardItem[]) => void;

const MakeContext = createContext<Make | null>(null);

/** Making a component from board items, or null off the board. */
export const useMakeBoardComponent = () => useContext(MakeContext);

const ORIGIN = { height: 0, width: 0, x: 0, y: 0 };

const useMake = (items: BoardItem[], onChange: (next: BoardItem[]) => void) => {
  const { prompt } = useConfirm();
  const kit = useActiveBrand()?.kit ?? null;
  const latest = useRef(items);
  latest.current = items;
  return useCallback(
    async (picked: BoardItem[]) => {
      // An auto layout brings the layers it holds, at every level.
      const wanted = new Set(
        picked.flatMap((l) => blockOf(latest.current, l.id))
      );
      const chosen = latest.current.filter((l) => wanted.has(l.id));
      if (!canMakeComponent(chosen)) {
        toast.error(
          "A component can hold text, notes, pictures and drawings. Leave frames, nodes and other components out."
        );
        return;
      }
      if (!kit) {
        toast.error("Choose a brand for this board first.");
        return;
      }
      const name = (
        await prompt({
          confirmLabel: "Make component",
          defaultValue: "",
          placeholder: "Clouds",
          title: `New ${kit.name} component`,
        })
      )?.trim();
      if (!name) {
        return;
      }
      try {
        const plain = draftFrom(chosen, ORIGIN, name);
        const draft = { ...plain, props: startingProps(plain) };
        const saved = await componentsApi.save({ ...draft, kitId: kit.id });
        rememberComponents([saved]);
        const ids = new Set(chosen.map((l) => l.id));
        const instance = {
          ...newInstance(
            saved,
            { x: draft.placement.x ?? 0, y: draft.placement.y ?? 0 },
            []
          ),
          z: Math.min(...chosen.map((l) => l.z)),
        };
        onChange([...latest.current.filter((i) => !ids.has(i.id)), instance]);
        toast.success(
          `${name} saved to ${kit.name}. Double-click it to add states and transitions.`
        );
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save it");
      }
    },
    [kit, onChange, prompt]
  );
};

/** Typing in a field keeps its own keys. */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName));

/**
 * The providers round the board's canvas that act on its items, and the
 * screen a component opens on.
 */
export function BoardLayerProviders({
  children,
  items,
  onChange,
  selectionRef,
}: {
  children: ReactNode;
  items: BoardItem[];
  onChange: (next: BoardItem[]) => void;
  selectionRef: RefObject<string[]>;
}) {
  const make = useMake(items, onChange);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const open = document.querySelector("[data-frame-editor]");
      if (
        !(e.altKey && (e.metaKey || e.ctrlKey) && e.code === "KeyK") ||
        open ||
        typing(e.target)
      ) {
        return;
      }
      const ids = new Set(selectionRef.current);
      const chosen = items.filter((i) => ids.has(i.id));
      if (chosen.length > 0) {
        e.preventDefault();
        void make(chosen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, make, selectionRef]);
  return (
    <MakeContext.Provider value={(chosen) => void make(chosen)}>
      <FilterLayerProvider items={items} onChange={onChange}>
        {children}
      </FilterLayerProvider>
      <ComponentEditorHost />
    </MakeContext.Provider>
  );
}
