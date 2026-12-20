import { useMemo } from "react";
import useSWR from "swr";
import { CLIENT_UPLOAD_PREFIX } from "../../../config/clientPortal";
import { FixedBrand } from "../../boards/brand/ActiveBrand";
import type { StudioTarget } from "../../boards/studio/ImageToolView";
import {
  type PickExtra,
  StudioImagePick,
} from "../../boards/studio/StudioImagePick";
import type { StudioRecipe } from "../../boards/studio/types";
import type { BrandKit } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { portfolioService } from "../../services/portfolioService";
import { RecipeView, useRecipeList } from "../admin/ClientRecipes";
import "../../boards/studio/Studio.css";

const SAVE: StudioTarget = { label: "Save to the Library", where: "Library" };

/**
 * Where a client makes pictures: the recipes shared with them, and the
 * Studio's picture tools in the brand's colors. A picture is downloaded, or
 * kept among the brand's files, where the studio sees it too.
 */
export function MakePictures({
  kit,
  preview,
  tools = null,
}: {
  kit: BrandKit;
  /** The admin looking at this brand: its clients' recipes, Generate off. */
  preview?: string;
  /** The picture tools open to this client; all of them when null. */
  tools?: string[] | null;
}) {
  const { data: files, mutate } = useSWR(["client-brand-files", kit.id], () =>
    clientBrandsApi.files(kit.id)
  );
  const pictures = useMemo(
    () =>
      (files ?? [])
        .filter((file) => file.kind === "image")
        .map((file) => file.url),
    [files]
  );

  const { libraries, recipes, save, start } = useRecipeList(preview);
  const extras: PickExtra[] = (recipes ?? []).map((recipe) => ({
    id: `recipe:${recipe.id}`,
    name: recipe.name,
    title: "A recipe shared with you",
    view: (
      <RecipeView
        libraries={libraries}
        onSave={save}
        onStart={(inputs) => start(recipe.id, inputs)}
        preview={Boolean(preview)}
        recipe={recipe}
      />
    ),
  }));

  const store = async (file: File) =>
    (
      await portfolioService.uploadImageFile(
        file,
        undefined,
        `${CLIENT_UPLOAD_PREFIX}/${kit.id}`
      )
    ).url;

  const keep = async (url: string, { size, tool }: StudioRecipe) => {
    await clientBrandsApi.made(kit.id, {
      height: size.h,
      title: `Made with ${tool.replaceAll("-", " ")}`,
      url,
      width: size.w,
    });
    await mutate();
  };

  // Wait for the recipes, so the first one is open when the card is drawn.
  if (recipes === null) {
    return null;
  }
  if (tools?.length === 0 && extras.length === 0) {
    return preview ? <NoRecipes /> : null;
  }
  return (
    <div className="admin-page__member">
      {preview && extras.length === 0 ? <NoRecipes /> : null}
      <FixedBrand kit={kit} pictures={pictures}>
        <div className="board-fixed client-tools">
          <StudioImagePick
            extras={extras}
            only={tools}
            onPick={keep}
            store={store}
            target={SAVE}
          />
        </div>
      </FixedBrand>
    </div>
  );
}

function NoRecipes() {
  return (
    <p className="client-portal__note">
      No recipe is shared with this brand's clients yet. Share one from a
      recipe's Clients setup.
    </p>
  );
}
