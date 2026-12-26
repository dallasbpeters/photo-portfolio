import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useProofBoard } from "../../../boards/brand/useProofBoard";
import type { BrandKitDoc } from "../../../config/brandKit";
import { kitPromptText, sanitizeKitDoc } from "../../../config/brandKit";
import { inheritedParts, resolveKitDoc } from "../../../config/brandKitInherit";
import { withLinkedPalette } from "../../../config/kitComponentLink";
import type { BrandKit } from "../../../services/brandKitService";
import { usePaletteSource } from "../BrandKitPaletteLink";
import { type KitSaveState, useKitAutosave } from "../useKitAutosave";

/**
 * The kit being edited, shared by every section page under
 * /admin/brand-kits/[kitId] (KitEditorLayout.tsx). The layout stays mounted
 * as the sections change, so an edit on one page is still there on the next
 * and saves itself the same way (useKitAutosave): a moment after each
 * change, and on the way out.
 */
export interface KitEditorValue {
  doc: BrandKitDoc;
  /** What the kit means as edited: the parent's parts where this one has none. */
  effective: BrandKitDoc;
  flush: () => Promise<boolean>;
  /** The parts taken from the parent, from what is on screen. */
  inheriting: string[];
  kit: BrandKit;
  name: string;
  /** What the kit adds to a generation (kitPromptText). */
  prompt: string;
  proofHandlerFor: ReturnType<typeof useProofBoard>["proofHandlerFor"];
  setDoc: Dispatch<SetStateAction<BrandKitDoc>>;
  setName: (name: string) => void;
  state: KitSaveState;
}

const KitEditorContext = createContext<KitEditorValue | null>(null);

export const useKitEditor = (): KitEditorValue => {
  const value = useContext(KitEditorContext);
  if (!value) {
    throw new Error("useKitEditor is used outside a kit's pages");
  }
  return value;
};

export function KitEditorProvider({
  children,
  kit,
  onSaved,
  parentDoc,
}: {
  children: ReactNode;
  kit: BrandKit;
  onSaved: () => void;
  /** The parent's resolved document, when this kit is a sub-brand. */
  parentDoc: BrandKitDoc | null;
}) {
  const { proofHandlerFor } = useProofBoard();
  const [doc, setDoc] = useState<BrandKitDoc>(kit.doc);
  const [name, setName] = useState(kit.name);
  const { flush, state } = useKitAutosave({ doc, kit, name, onSaved });
  const pending = state !== "saved";

  // The browser's own guard for a reload or a closed tab mid-save.
  useEffect(() => {
    if (!pending) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Safari and older Chrome need returnValue set as well.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);

  const own = sanitizeKitDoc(doc);
  const inheritedFrom = kit.parentId ? parentDoc : null;
  // A palette followed from another kit shows through as it would saved.
  const paletteSource = usePaletteSource(own, kit.id);
  const effective = withLinkedPalette(
    own,
    resolveKitDoc(own, inheritedFrom),
    paletteSource?.doc ?? null
  );
  const inheriting = inheritedParts(own, inheritedFrom);
  const prompt = kitPromptText(effective);

  const value = useMemo<KitEditorValue>(
    () => ({
      doc,
      effective,
      flush,
      inheriting,
      kit,
      name,
      prompt,
      proofHandlerFor,
      setDoc,
      setName,
      state,
    }),
    [
      doc,
      effective,
      flush,
      inheriting,
      kit,
      name,
      proofHandlerFor,
      prompt,
      state,
    ]
  );
  return (
    <KitEditorContext.Provider value={value}>
      {children}
    </KitEditorContext.Provider>
  );
}
