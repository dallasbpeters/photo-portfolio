import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import RepeatIcon from "@hugeicons-pro/core-stroke-standard/RepeatIcon";
import UserMultipleIcon from "@hugeicons-pro/core-stroke-standard/UserMultipleIcon";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { type Recipe, recipesApi } from "../../services/recipes";
import {
  AdminEmpty,
  AdminList,
  AdminListNote,
  AdminListPage,
  AdminListRow,
  AdminRowAction,
} from "./AdminList";
import { useConfirm } from "./ConfirmProvider";
import { RecipeSetupForm } from "./RecipeSetupForm";

/**
 * Every recipe saved from a board, and opening one to clients: which parts
 * they fill in, the base prompt they never see, how many pictures they may
 * make, and who they are.
 */
export function RecipesPanel() {
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const { confirm } = useConfirm();

  useEffect(() => {
    recipesApi
      .list()
      .then(setRecipes)
      .catch((e: unknown) => {
        setRecipes([]);
        setError(e instanceof Error ? e.message : "Could not load recipes");
      });
  }, []);

  const toggle = (id: string) =>
    setOpenId((current) => (current === id ? null : id));

  // Boards built from it keep their nodes and results: recipe_uses lets go of
  // the recipe rather than going with it. Clients lose it from their page.
  const remove = async (recipe: Recipe) => {
    const ok = await confirm({
      confirmLabel: "Delete",
      description: `"${recipe.name}" will be removed from the library, and clients it was shared with will no longer see it. Boards that use it keep their nodes. This cannot be undone.`,
      destructive: true,
      title: "Delete recipe?",
    });
    if (!ok) {
      return;
    }
    try {
      await recipesApi.remove(recipe.id);
      setRecipes((prev) => prev?.filter((r) => r.id !== recipe.id) ?? prev);
      setOpenId((current) => (current === recipe.id ? null : current));
      toast.success("Recipe deleted");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete that recipe"
      );
    }
  };

  return (
    <AdminListPage icon={RepeatIcon} title="Recipes">
      {recipes === null ? <AdminListNote>Loading…</AdminListNote> : null}
      {error ? <AdminListNote tone="warn">{error}</AdminListNote> : null}
      {recipes?.length === 0 && !error ? (
        <AdminEmpty>
          No recipes yet. On a board, select some nodes, right-click, and choose
          “Save as a recipe”.
        </AdminEmpty>
      ) : null}
      {recipes?.length ? (
        <AdminList>
          {recipes.map((recipe) => (
            <AdminListRow
              actions={
                <>
                  <AdminRowAction
                    icon={UserMultipleIcon}
                    label={`Clients of ${recipe.name}`}
                    onClick={() => toggle(recipe.id)}
                    pressed={openId === recipe.id}
                  />
                  <AdminRowAction
                    danger
                    icon={Delete02Icon}
                    label={`Delete ${recipe.name}`}
                    onClick={() => void remove(recipe)}
                  />
                </>
              }
              below={
                openId === recipe.id ? (
                  <RecipeSetupForm recipeId={recipe.id} />
                ) : undefined
              }
              key={recipe.id}
              meta={`${recipe.nodeCount} ${recipe.nodeCount === 1 ? "node" : "nodes"}${recipe.unverified ? " · Not run yet" : ""}`}
              onOpen={() => toggle(recipe.id)}
              title={recipe.name}
            />
          ))}
        </AdminList>
      ) : null}
    </AdminListPage>
  );
}
