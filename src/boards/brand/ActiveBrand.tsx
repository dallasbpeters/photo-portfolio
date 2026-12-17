import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  paletteIds,
  paletteProperties,
  paletteToken,
  parsePaletteToken,
} from "../../../config/paletteBinding.js";
import { useBrandKits } from "../../hooks/useBrandKits";
import type { BrandKit } from "../../services/brandKitService";

/**
 * The brand a board is being worked in.
 *
 * Chosen in the Brand panel and remembered per board in this browser, so
 * opening the Bird Creek board brings Bird Creek's colors back to every color
 * picker without a step. It is a working preference rather than part of the
 * board: a board can hold work for several brands, and switching shouldn't
 * write a save.
 */

interface ActiveBrandValue {
  /**
   * Set in a client's own area: the tools leave out what only the studio may
   * use (its collections and presets, changing the kit, paid writing), and
   * offer these, the brand's files, as pictures to work with.
   */
  client?: { pictures: string[] };
  kit: BrandKit | null;
  kits: BrandKit[];
  setKitId: (id: string | null) => void;
}

const ActiveBrandContext = createContext<ActiveBrandValue | null>(null);

const storageKey = (boardId: string) => `board-brand:${boardId}`;

const readStored = (boardId: string): string | null => {
  try {
    return localStorage.getItem(storageKey(boardId));
  } catch {
    return null;
  }
};

/** Has a board open with this brand chosen: one just made for it. */
export const rememberBrand = (boardId: string, kitId: string) => {
  try {
    localStorage.setItem(storageKey(boardId), kitId);
  } catch {
    // Private windows can refuse storage; the brand is then picked by hand.
  }
};

export function ActiveBrandProvider({
  boardId,
  children,
}: {
  boardId: string;
  children: ReactNode;
}) {
  const { kits } = useBrandKits();
  const [kitId, setKitIdState] = useState<string | null>(() =>
    readStored(boardId)
  );
  const setKitId = useCallback(
    (id: string | null) => {
      setKitIdState(id);
      try {
        if (id) {
          localStorage.setItem(storageKey(boardId), id);
        } else {
          localStorage.removeItem(storageKey(boardId));
        }
      } catch {
        // Private windows can refuse storage; the choice still holds for now.
      }
    },
    [boardId]
  );
  const value = useMemo<ActiveBrandValue>(
    () => ({
      kit: kits.find((k) => k.id === kitId) ?? null,
      kits,
      setKitId,
    }),
    [kits, kitId, setKitId]
  );
  const variables = useMemo(
    () =>
      Object.assign(
        {},
        ...kits.map((k) => paletteProperties(k.resolvedDoc.palette, `${k.id}-`))
      ),
    [kits]
  );
  return (
    <ActiveBrandContext.Provider value={value}>
      <div
        data-board-palette=""
        style={{ display: "contents", ...variables } as CSSProperties}
      >
        {children}
      </div>
    </ActiveBrandContext.Provider>
  );
}

/**
 * One brand, with no choosing: a page that is about that brand (the client
 * area), whose tools then work in its colors, faces and logos.
 */
export function FixedBrand({
  children,
  kit,
  pictures,
}: {
  children: ReactNode;
  kit: BrandKit;
  /** For a client's own tools: the brand's files, to make pictures from. */
  pictures?: string[];
}) {
  const value = useMemo<ActiveBrandValue>(
    () => ({
      client: pictures ? { pictures } : undefined,
      kit,
      kits: [kit],
      setKitId: () => undefined,
    }),
    [kit, pictures]
  );
  const variables = useMemo(
    () => paletteProperties(kit.resolvedDoc.palette, `${kit.id}-`),
    [kit]
  );
  return (
    <ActiveBrandContext.Provider value={value}>
      <div
        data-board-palette=""
        style={{ display: "contents", ...variables } as CSSProperties}
      >
        {children}
      </div>
    </ActiveBrandContext.Provider>
  );
}

/** The board's brand, or null outside a board (ColorWell is used elsewhere). */
export const useActiveBrand = (): ActiveBrandValue | null =>
  useContext(ActiveBrandContext);

export const paletteSwatches = (
  palette?: BrandKit["resolvedDoc"]["palette"],
  prefix?: string
) => {
  const ids = prefix === undefined ? [] : paletteIds(palette ?? []);
  return palette?.map((entry, i) => ({
    color: entry.value,
    title: [entry.name, entry.role].filter(Boolean).join(" · ") || entry.value,
    ...(prefix === undefined
      ? {}
      : { token: paletteToken(prefix + ids[i], entry.value) }),
  }));
};

export const useBrandSwatches = (bind = false, value = "") => {
  const brand = useActiveBrand();
  const active = paletteSwatches(
    brand?.kit?.resolvedDoc.palette,
    bind && brand?.kit ? `${brand.kit.id}-` : undefined
  );
  const id = bind && parsePaletteToken(value)?.[1];
  if (!(id && brand) || (brand.kit && id.startsWith(`${brand.kit.id}-`))) {
    return active;
  }
  const owner = brand.kits.find((kit) => id.startsWith(`${kit.id}-`));
  if (!owner) {
    return active;
  }
  const assigned = paletteSwatches(
    owner.resolvedDoc.palette,
    `${owner.id}-`
  )?.find((s) => s.token && parsePaletteToken(s.token)?.[1] === id);
  return assigned
    ? [
        ...(active ?? []),
        { ...assigned, title: `${owner.name} · ${assigned.title}` },
      ]
    : active;
};
