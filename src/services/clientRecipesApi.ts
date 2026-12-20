import type {
  ClientRecipes,
  ClientRun,
  FieldSetting,
  RecipeClient,
  RecipeSetup,
} from "../../config/clientRecipes";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";
import type { ShareEmail } from "./sharingService";

/**
 * Recipes a client may run (api/_lib/clientRecipes.ts): the admin's setup and
 * sharing, and the client's own page. The client's calls go to the collections
 * route with the rest of the portal (the project is at Vercel's function
 * limit).
 */

const call = async <T>(
  path: string,
  fallback: string,
  init: { body?: Record<string, unknown>; method?: string } = {}
): Promise<T> => {
  const res = await fetch(`${apiBase()}/api/${path}`, {
    body: init.body ? JSON.stringify(init.body) : undefined,
    headers: jsonHeaders(),
    method: init.method ?? "GET",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

const setupPath = (recipeId: string, extra = ""): string =>
  `recipes/${encodeURIComponent(recipeId)}?part=clients${extra}`;

/** The admin's side: one recipe's fields, limit and clients. */
export const recipeSetupApi = {
  load: (recipeId: string) =>
    call<RecipeSetup>(setupPath(recipeId), "Could not load the setup"),
  save: (recipeId: string, setup: { fields: FieldSetting[]; limit: number }) =>
    call<RecipeSetup>(setupPath(recipeId), "Could not save the setup", {
      body: setup,
      method: "PATCH",
    }),
  share: (recipeId: string, email: string) =>
    call<{ clients: RecipeClient[]; emailed?: ShareEmail }>(
      setupPath(recipeId),
      "Could not share it",
      { body: { email }, method: "POST" }
    ),
  unshare: (recipeId: string, userId: string) =>
    call<{ clients: RecipeClient[] }>(
      setupPath(recipeId, `&userId=${encodeURIComponent(userId)}`),
      "Could not take it back",
      { method: "DELETE" }
    ),
};

/** The client's side. */
export const clientRecipesApi = {
  list: () =>
    call<ClientRecipes>(
      "collections?portal=recipes",
      "Could not load your recipes"
    ),
  /** The admin's preview: the recipes shared with one brand's clients. */
  preview: (kitId: string) =>
    call<ClientRecipes>(
      `collections?portal=recipes&kit=${encodeURIComponent(kitId)}`,
      "Could not load the brand's recipes"
    ),
  save: (input: { collectionId?: string; runId: string; url: string }) =>
    call<{ library: { id: string; name: string } }>(
      "collections",
      "Could not add the picture",
      { body: { action: "portal.recipeSave", ...input }, method: "POST" }
    ),
  start: (recipeId: string, inputs: Record<string, string>) =>
    call<{ run: ClientRun }>("collections", "Could not start", {
      body: { action: "portal.recipeStart", inputs, recipeId },
      method: "POST",
    }),
  /** One picture further. Called again until the run is over. */
  step: (runId: string) =>
    call<{ busy: boolean; run: ClientRun }>("collections", "Could not go on", {
      body: { action: "portal.recipeStep", runId },
      method: "POST",
    }),
};
