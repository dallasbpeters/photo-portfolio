import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { DrawTool } from "../../../boards/drawing/drawing";
import { followFilterLayers } from "../../../boards/filters/filterLayers";
import { shadersShapedToFrames } from "../../../boards/geometry/shaderShape";
import type { useBoardHistory } from "../../../boards/hooks/useBoardHistory";
import { looksLikePicture } from "../../../boards/io/looksLikePicture";
import { layoutStacks } from "../../../config/stackLayout";
import { useBeforeSiteReload } from "../../../hooks/beforeSiteReload";
import type { BoardComment } from "../../../services/comments";
import { commentsApi } from "../../../services/comments";
import {
  authStorage,
  boardsApi,
  portfolioService,
} from "../../../services/portfolioService";
import type {
  Board,
  BoardItem,
  BoardSource,
  BoardWire,
  Photo,
} from "../../../types";
import { useConfirm } from "../ConfirmProvider";
import { dropComposites } from "./placement";
import {
  type Arrangement,
  arrangementOf,
  recoverPageEdits,
} from "./recoverPageEdits";
import { useBoardVersion } from "./useBoardVersion";
import { useBoardWindowEvents } from "./useBoardWindowEvents";
import { useCollectionImageFollow } from "./useCollectionImageFollow";
import { useKitLogoFollow } from "./useKitLogoFollow";

/** How long after the last change before the board saves itself. */
const AUTOSAVE_DELAY_MS = 1200;

/**
 * Whether the board on screen is still the one a save just wrote.
 *
 * Compared by identity: every edit makes a new array, so a different array
 * means something changed after the snapshot was taken.
 */
export const isSnapshotCurrent = (
  now: { items: BoardItem[]; wires: BoardWire[] },
  items: BoardItem[],
  wires: BoardWire[]
): boolean => now.items === items && now.wires === wires;

/**
 * The board document: loading it, saving it, and every edit that dirties it.
 *
 * Lifted out of BoardEditor.tsx, which had no room left to grow. Everything
 * here is one concern — the arrangement, and keeping the server's copy of it
 * honest — and three rules in it are easy to lose and expensive to rediscover.
 *
 * Saves are **serialised**. A save replaces the whole arrangement, so two in
 * flight can land out of order and let the older snapshot win, resetting
 * positions or deleting an item added in between. Each save waits for the last.
 *
 * A save **refuses to write a board it has not read**. Without that, the first
 * debounce after any early edit replaces the stored arrangement with the empty
 * one this component starts with.
 *
 * The response is deliberately **not** adopted back into state. The canvas is
 * the source of truth while it is open, and taking the server's items would
 * discard anything typed or dragged while the request was in flight. Run
 * results are safe in the other direction too: a save never writes them, so a
 * generation landing mid-request cannot be clobbered by the copy it carried.
 */
export interface BoardDocumentDeps {
  board: Board | null;
  boardId: string;
  history: ReturnType<typeof useBoardHistory>;
  isDirty: boolean;
  isLoaded: boolean;
  items: BoardItem[];
  setBoard: React.Dispatch<React.SetStateAction<Board | null>>;
  setComments: React.Dispatch<React.SetStateAction<BoardComment[]>>;
  setDrawTool: React.Dispatch<React.SetStateAction<DrawTool | null>>;
  setIsDirty: React.Dispatch<React.SetStateAction<boolean>>;
  setIsInserting: React.Dispatch<React.SetStateAction<boolean>>;
  setIsLoaded: React.Dispatch<React.SetStateAction<boolean>>;
  setIsPublishing: React.Dispatch<React.SetStateAction<boolean>>;
  setIsSaving: React.Dispatch<React.SetStateAction<boolean>>;
  setItems: React.Dispatch<React.SetStateAction<BoardItem[]>>;
  setPhotos: React.Dispatch<React.SetStateAction<Photo[]>>;
  setSources: React.Dispatch<React.SetStateAction<BoardSource[]>>;
  setWires: React.Dispatch<React.SetStateAction<BoardWire[]>>;
  sources: BoardSource[];
  wires: BoardWire[];
}

export const useBoardDocument = (deps: BoardDocumentDeps) => {
  const { prompt } = useConfirm();
  const {
    flushArrangement,
    isStale,
    resume,
    saveArrangement,
    updateDetails,
    version,
  } = useBoardVersion(deps.boardId);
  const {
    board,
    boardId,
    history,
    isDirty,
    isLoaded,
    items,
    setBoard,
    setComments,
    setDrawTool,
    setIsDirty,
    setIsInserting,
    setIsLoaded,
    setIsPublishing,
    setIsSaving,
    setItems,
    setPhotos,
    setSources,
    setWires,
    sources,
    wires,
  } = deps;

  useKitLogoFollow(isLoaded, setItems, setIsDirty);
  useCollectionImageFollow(setItems, setIsDirty);
  const savedArrangement = useRef<Arrangement | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [loaded, photoList, commentList] = await Promise.all([
          boardsApi.get(boardId),
          portfolioService.getPhotos(),
          commentsApi.list(boardId),
        ]);
        if (cancelled) {
          return;
        }
        savedArrangement.current = arrangementOf(loaded);
        version.current = loaded.updatedAt;
        setBoard(loaded);
        setItems(loaded.items ?? []);
        setWires(loaded.wires ?? []);
        setSources(loaded.sources ?? []);
        setIsLoaded(true);
        setPhotos(photoList);
        setComments(commentList);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Could not load this board"
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    boardId,
    setBoard,
    setComments,
    setIsLoaded,
    setItems,
    setPhotos,
    setSources,
    setWires,
    version,
  ]);

  // Latest state, readable from listeners that must not re-subscribe on every
  // drag frame — re-registering pagehide hundreds of times during a drag would
  // be its own problem.
  const pending = useRef<{
    isDirty: boolean;
    isLoaded: boolean;
    items: BoardItem[];
    wires: BoardWire[];
  }>({
    isDirty,
    isLoaded,
    items,
    wires,
  });
  pending.current = { isDirty, isLoaded, items, wires };
  const sourcesNow = useRef(sources);
  sourcesNow.current = sources;

  // Serialises board saves. A save replaces the whole arrangement (the server
  // deletes and re-inserts every item), so two in flight can land out of order
  // and the older snapshot would win — resetting positions to an earlier state,
  // or deleting an item added in the meantime. Each save waits for the last.
  const saveChain = useRef<Promise<void>>(Promise.resolve());

  const save = useCallback(
    /**
     * `override` is for a caller that has just computed the items and cannot
     * wait for React to re-render with them — rendering masks before a run is
     * the case, and so is a node created the same moment it is run. Without it
     * that save would write the state from before the masks were attached (or
     * the node was added), and the run would read a board that lacks them.
     */
    async (override?: { items?: BoardItem[]; wires?: BoardWire[] }) => {
      // Refuses to write a board it has not read. Without this the first
      // debounce after any early edit replaces the stored arrangement with the
      // empty one this component starts with.
      if (!isLoaded) {
        return;
      }
      const saving = override?.items ?? items;
      const savingWires = override?.wires ?? wires;
      const savingSources = sources;
      // The first image on the board becomes its cover, so the list has
      // something to show without asking anyone to choose.
      // A pasted web address is a picture item too, broken; a stored file
      // or an address that names a picture is chosen before it.
      const pictured = saving.filter(
        (i) => (i.kind === "photo" || i.kind === "reference") && i.imageUrl
      );
      const coverUrl =
        (pictured.find((i) => looksLikePicture(i.imageUrl)) ?? pictured[0])
          ?.imageUrl ?? undefined;
      const run = saveChain.current.then(async () => {
        setIsSaving(true);
        try {
          const saved = await saveArrangement({
            coverUrl,
            items: saving,
            sources: savingSources,
            wires: savingWires,
          });
          // An out-of-date copy stays unsaved: useBoardVersion has said so.
          if (!saved) {
            return;
          }
          savedArrangement.current = {
            items: saving,
            sources: savingSources,
            wires: savingWires,
          };
          // The response can arrive after another edit. Only clear the dirty
          // flag if the snapshot we sent is still the one on screen.
          if (
            isSnapshotCurrent(pending.current, saving, savingWires) &&
            sourcesNow.current === savingSources
          ) {
            setIsDirty(false);
          }
        } catch (err) {
          toast.error(
            err instanceof Error ? err.message : "Could not save board"
          );
        } finally {
          setIsSaving(false);
        }
      });
      saveChain.current = run;
      await run;
    },
    [isLoaded, items, saveArrangement, sources, wires, setIsSaving, setIsDirty]
  );

  useEffect(() => {
    if (!isDirty || isStale) {
      return;
    }
    const timer = setTimeout(() => void save(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isDirty, isStale, save]);

  // A stale page edit can be replayed against a newer board if its fields do
  // not overlap. Compare again after loading, including any edits just typed.
  useEffect(() => {
    if (!(isStale && savedArrangement.current)) {
      return;
    }
    let cancelled = false;
    const recover = async () => {
      const remote = await boardsApi.get(boardId);
      const base = savedArrangement.current;
      if (cancelled || !base) {
        return;
      }
      const fresh = arrangementOf(remote);
      const merged = recoverPageEdits(
        base,
        { ...pending.current, sources: sourcesNow.current },
        fresh
      );
      if (!merged) {
        return;
      }
      savedArrangement.current = fresh;
      pending.current = {
        ...pending.current,
        items: merged.items,
        wires: merged.wires,
      };
      sourcesNow.current = merged.sources;
      setItems(merged.items);
      setWires(merged.wires);
      setSources(merged.sources);
      setBoard(remote);
      resume(remote.updatedAt);
      setIsDirty(true);
    };
    void recover().catch((error: unknown) => {
      if (!cancelled) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Couldn't recover the page changes"
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    isStale,
    boardId,
    resume,
    setItems,
    setWires,
    setSources,
    setBoard,
    setIsDirty,
  ]);

  useBoardWindowEvents({
    boardId,
    flushArrangement,
    history,
    pending,
    setDrawTool,
    setIsDirty,
    setIsInserting,
    setItems,
    setWires,
  });

  /**
   * Records the state about to be replaced.
   *
   * Taken from the setters rather than passed in, so a caller cannot forget —
   * and read inside the updater so it is the state React actually holds rather
   * than whatever this closure captured.
   */
  const remember = useCallback(() => {
    const { items: currentItems, wires: currentWires } = pending.current;
    history.record({ items: currentItems, wires: currentWires });
  }, [history]);

  const change = useCallback(
    (next: BoardItem[]) => {
      remember();
      // Filter layers kept on their pictures in the copy that is saved, as
      // setItems keeps them in the one that is drawn (useStackedItems).
      const kept = layoutStacks(
        followFilterLayers(pending.current.items, dropComposites(next))
      );
      // Held now, so an undo before the re-render sees this edit.
      pending.current = { ...pending.current, items: kept };
      setItems(kept);
      setIsDirty(true);
    },
    [remember, setIsDirty, setItems]
  );

  const changeWires = useCallback(
    (next: BoardWire[]) => {
      remember();
      const before = pending.current.wires;
      pending.current = { ...pending.current, wires: next };
      setWires(next);
      // Rewiring changes what a composite is made of, so it invalidates one
      // just as surely as moving a picture does. A shader newly fed a frame
      // takes the frame's shape, so none of the design is cut off.
      setItems((current) =>
        shadersShapedToFrames(dropComposites(current), before, next)
      );
      setIsDirty(true);
    },
    [
      remember,
      setWires, // Rewiring changes what a composite is made of, so it invalidates one
      // just as surely as moving a picture does.
      setItems,
      setIsDirty,
    ]
  );

  /**
   * Remembers a place this board pulls references from.
   *
   * Keyed by URL rather than id: attaching the same Pinterest board twice is
   * the same source, not a second one, and the database says so too.
   */
  const attachSource = useCallback(
    (source: BoardSource) => {
      setSources((current) =>
        current.some((existing) => existing.url === source.url)
          ? current
          : [...current, source]
      );
      setIsDirty(true);
    },
    [setSources, setIsDirty]
  );

  const detachSource = useCallback(
    (id: string) => {
      setSources((current) => current.filter((source) => source.id !== id));
      setIsDirty(true);
    },
    [setSources, setIsDirty]
  );

  /**
   * One node's settings, changed.
   *
   * Through dropComposites like every other edit, which it was not: a halftone
   * is a picture of its settings, and changing them left the render it had
   * already made sitting in `renderUrl`. The run short-circuits on that URL, so
   * the node came back with the picture it drew before the change and the
   * settings appeared to do nothing at all — the color picker most visibly,
   * because a color is the change you expect to see immediately.
   *
   * Safe against the run's own write-back, which stores `renderUrl` through
   * setItems directly rather than through here, so nothing wipes the URL in the
   * same breath as recording it.
   */
  const changeConfig = useCallback(
    (itemId: string, config: Record<string, unknown>) => {
      setItems((current) =>
        dropComposites(
          current.map((item) =>
            item.id === itemId ? { ...item, config } : item
          )
        )
      );
      setIsDirty(true);
    },
    [setItems, setIsDirty]
  );

  /**
   * Publishing mints the slug server-side, so the link only exists once the
   * response comes back — there is nothing to show optimistically.
   */
  const publish = async (isPublic: boolean) => {
    setIsPublishing(true);
    try {
      const saved = await updateDetails({ isPublic });
      setBoard((current) =>
        current
          ? {
              ...current,
              isPublic: saved.isPublic,
              slug: saved.slug,
              updatedAt: saved.updatedAt,
            }
          : saved
      );
      toast.success(isPublic ? "Board published" : "Board unpublished");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish");
    } finally {
      setIsPublishing(false);
    }
  };

  /**
   * Gives the board a new name.
   *
   * The name is asked for by the caller, which owns the dialog; this only
   * validates the answer and writes it, alongside the rest of the board-level
   * writes.
   *
   * Its own call rather than part of the debounced save: that save replaces the
   * arrangement wholesale and knows nothing about the title, so folding a
   * rename into it would make naming a board wait on the canvas being idle.
   *
   * A blank name, and a name that has not changed, are both dropped: the title
   * is how a board is found again in the list, and a no-op still costs a
   * request and a toast saying something happened.
   */
  const rename = async () => {
    const next = await prompt({
      confirmLabel: "Rename",
      defaultValue: board?.title ?? "",
      placeholder: "Board name",
      title: "Rename board",
    });
    const title = next?.trim();
    if (!title || title === board?.title) {
      return;
    }
    try {
      const saved = await updateDetails({ title });
      setBoard((current) =>
        current
          ? { ...current, title: saved.title, updatedAt: saved.updatedAt }
          : saved
      );
      toast.success("Board renamed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not rename");
    }
  };

  /**
   * The board's color variables: shown at once, written as a detail (like a
   * rename) so it never waits on the canvas save.
   */
  const pendingColors = useRef<Board["colorVars"]>(undefined);
  const colorQueue = useRef(Promise.resolve(true));
  const flushColors = useCallback(() => {
    const write = async () => {
      const colors = pendingColors.current;
      if (!colors) {
        return true;
      }
      try {
        await updateDetails({ colorVars: colors });
        if (pendingColors.current === colors) {
          pendingColors.current = undefined;
        }
        return true;
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Couldn't save the colors"
        );
        return false;
      }
    };
    colorQueue.current = colorQueue.current.then(write);
    return colorQueue.current;
  }, [updateDetails]);
  const saveColorsBeforeReload = useCallback(async () => {
    while (pendingColors.current) {
      // biome-ignore lint/performance/noAwaitInLoops: reload must wait for edits made during the previous save.
      if (!(await flushColors())) {
        return false;
      }
    }
    return true;
  }, [flushColors]);
  useBeforeSiteReload(saveColorsBeforeReload);
  const saveColorVars = async (colorVars: NonNullable<Board["colorVars"]>) => {
    setBoard((b) => (b ? { ...b, colorVars } : b));
    pendingColors.current = colorVars;
    await flushColors();
  };

  const publicUrl =
    board?.isPublic && board.slug
      ? `${window.location.origin}/board/${board.slug}`
      : null;

  // Read once: the signed-in admin cannot change while the board is open.
  const [displayName] = useState(() => {
    const user = authStorage.getUser();
    return user ? user.displayName : "You";
  });

  /**
   * Leaves the board, but not before its work is safe.
   *
   * The debounce means the last second or so has not reached the server, and a
   * board has its own URL — so coming back to it looks exactly like the work
   * was saved.
   */
  const close = async (onClose: () => void) => {
    if (isDirty) {
      await save();
    }
    onClose();
  };

  return {
    attachSource,
    change,
    changeConfig,
    changeWires,
    close,
    detachSource,
    displayName,
    isStale,
    pending,
    publicUrl,
    publish,
    rename,
    save,
    saveColorVars,
  };
};
