import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import type { CmsContent } from "../../../../config/cmsBinding.js";
import type { CmsCollection, CmsItem } from "../../../../config/cmsModel.js";
import {
  type NewCollection,
  type NewItem,
  siteCmsApi,
} from "../../../services/siteCmsService";

/**
 * The board's CMS, loaded once the site builder first asks for it and kept
 * while the board is open, so every page frame reads the same content.
 */
export interface SiteCmsValue {
  content: CmsContent | null;
  deleteCollection: (id: string) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  error: string | null;
  saveCollection: (collection: NewCollection) => Promise<CmsCollection | null>;
  saveItem: (item: NewItem) => Promise<CmsItem | null>;
}

interface Store extends SiteCmsValue {
  boardId: string;
  load: () => void;
}

const SiteCmsContext = createContext<Store | null>(null);

const EMPTY: CmsContent = { collections: [], items: [] };

const fail = (error: unknown, fallback: string) => {
  toast.error(error instanceof Error ? error.message : fallback);
};

export function SiteCmsProvider({
  boardId,
  children,
}: {
  boardId: string;
  children: ReactNode;
}) {
  const [content, setContent] = useState<CmsContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  // Read again when the window comes back into view: fields and items added
  // elsewhere (Sanity, another tab, an agent) then show in the pickers.
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!asked) {
      return;
    }
    const again = () => {
      if (document.visibilityState === "visible") {
        setRound((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("focus", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("focus", again);
    };
  }, [asked]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: round asks for a fresh read
  useEffect(() => {
    if (!asked) {
      return;
    }
    let live = true;
    siteCmsApi
      .load(boardId)
      .then((loaded) => live && setContent(loaded))
      .catch((e: unknown) => {
        if (live) {
          setError(e instanceof Error ? e.message : "Couldn't load the CMS");
          // A failed re-read keeps what was loaded.
          setContent((now) => now ?? EMPTY);
        }
      });
    return () => {
      live = false;
    };
  }, [asked, boardId, round]);
  const load = useCallback(() => setAsked(true), []);
  const value = useMemo<Store>(
    () => ({
      boardId,
      content,
      deleteCollection: async (id) => {
        try {
          await siteCmsApi.deleteCollection(boardId, id);
          setContent((c) =>
            c
              ? {
                  collections: c.collections.filter((x) => x.id !== id),
                  items: c.items.filter((x) => x.collectionId !== id),
                }
              : c
          );
        } catch (e) {
          fail(e, "Couldn't delete the collection");
        }
      },
      deleteItem: async (id) => {
        try {
          await siteCmsApi.deleteItem(boardId, id);
          setContent((c) =>
            c ? { ...c, items: c.items.filter((x) => x.id !== id) } : c
          );
        } catch (e) {
          fail(e, "Couldn't delete the item");
        }
      },
      error,
      load,
      saveCollection: async (collection) => {
        try {
          const saved = await siteCmsApi.saveCollection(boardId, collection);
          setContent((c) => {
            const list = c?.collections ?? [];
            return {
              collections: list.some((x) => x.id === saved.id)
                ? list.map((x) => (x.id === saved.id ? saved : x))
                : [...list, saved],
              items: c?.items ?? [],
            };
          });
          return saved;
        } catch (e) {
          fail(e, "Couldn't save the collection");
          return null;
        }
      },
      saveItem: async (item) => {
        try {
          const saved = await siteCmsApi.saveItem(boardId, item);
          setContent((c) => {
            const list = c?.items ?? [];
            return {
              collections: c?.collections ?? [],
              items: list.some((x) => x.id === saved.id)
                ? list.map((x) => (x.id === saved.id ? saved : x))
                : [...list, saved],
            };
          });
          return saved;
        } catch (e) {
          fail(e, "Couldn't save the item");
          return null;
        }
      },
    }),
    [boardId, content, error, load]
  );
  return (
    <SiteCmsContext.Provider value={value}>{children}</SiteCmsContext.Provider>
  );
}

/**
 * The board's CMS, loading it on first use. Null outside a board (a page
 * opened on its own), where there is no site to read.
 */
export const useSiteCms = (): SiteCmsValue | null => {
  const store = useContext(SiteCmsContext);
  useEffect(() => {
    store?.load();
  }, [store]);
  return store;
};

/** The open board's id, without loading its CMS; null outside a board. */
export const useCmsBoardId = (): string | null =>
  useContext(SiteCmsContext)?.boardId ?? null;
