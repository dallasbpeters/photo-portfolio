import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { ClientRecipes, ClientRun } from "../../../config/clientRecipes";
import { clientRecipesApi } from "../../services/clientRecipesApi";

/** How long to wait when another tab has the run, or the network dropped. */
const WAIT_MS = 4000;
const MAX_MISSES = 3;

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const withRun = (
  list: ClientRecipes | null,
  run: ClientRun
): ClientRecipes | null =>
  list && {
    ...list,
    recipes: list.recipes.map((recipe) => {
      if (recipe.id !== run.recipeId) {
        return recipe;
      }
      const isKnown = recipe.runs.some((r) => r.id === run.id);
      return {
        ...recipe,
        runs: isKnown
          ? recipe.runs.map((r) => (r.id === run.id ? run : r))
          : [run, ...recipe.runs],
      };
    }),
  };

/**
 * One step of a run: "over" when it has ended, otherwise whether the request
 * was missed. Waits before answering when there is a reason to ask later.
 */
const stepOnce = async (
  runId: string,
  onRun: (run: ClientRun) => void
): Promise<"over" | boolean> => {
  try {
    const { busy, run } = await clientRecipesApi.step(runId);
    onRun(run);
    if (run.status !== "running") {
      return "over";
    }
    if (busy) {
      await wait(WAIT_MS);
    }
    return false;
  } catch {
    await wait(WAIT_MS);
    return true;
  }
};

/**
 * The recipes shared with this client, and driving their runs.
 *
 * The server makes one picture per request, so the page asks again until a run
 * is over. A run left unfinished (the page closed) goes on when it is opened
 * again; the server lets only one tab work on it at a time.
 */
export const useClientRecipes = (enabled = true) => {
  const [list, setList] = useState<ClientRecipes | null>(null);
  const alive = useRef<boolean>(true);
  const driving = useRef(new Set<string>());

  const refresh = useCallback(async (): Promise<ClientRecipes | null> => {
    try {
      const next = await clientRecipesApi.list();
      if (alive.current) {
        setList(next);
      }
      return next;
    } catch (e) {
      // The rest of the page still works without its recipes.
      toast.error(
        e instanceof Error ? e.message : "Could not load your recipes"
      );
      setList((current) => current ?? { libraries: [], recipes: [] });
      return null;
    }
  }, []);

  const drive = useCallback(
    async (runId: string) => {
      if (driving.current.has(runId)) {
        return;
      }
      driving.current.add(runId);
      const next = async (misses: number): Promise<void> => {
        const missed = await stepOnce(runId, (run) =>
          setList((current) => withRun(current, run))
        );
        if (missed === "over" || !alive.current) {
          return;
        }
        const count = missed ? misses + 1 : 0;
        if (count >= MAX_MISSES) {
          toast.error("The connection was lost. Reload the page to go on.");
          return;
        }
        return await next(count);
      };
      await next(0);
      driving.current.delete(runId);
      // Read again for what is left of the month.
      await refresh();
    },
    [refresh]
  );

  useEffect(() => {
    alive.current = true;
    if (!enabled) {
      return;
    }
    void refresh().then((loaded) => {
      const unfinished = (loaded?.recipes ?? [])
        .flatMap((recipe) => recipe.runs)
        .filter((run) => run.status === "running");
      for (const run of unfinished) {
        void drive(run.id);
      }
    });
    return () => {
      alive.current = false;
    };
  }, [enabled, refresh, drive]);

  const start = async (recipeId: string, inputs: Record<string, string>) => {
    const { run } = await clientRecipesApi.start(recipeId, inputs);
    setList((current) => withRun(current, run));
    void drive(run.id);
  };

  const save = async (run: ClientRun, url: string, collectionId?: string) => {
    const { library } = await clientRecipesApi.save({
      collectionId,
      runId: run.id,
      url,
    });
    await refresh();
    return library;
  };

  return { list, save, start };
};
