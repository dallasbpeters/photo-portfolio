import { useMemo } from "react";
import useSWR from "swr";
import { CLIENT_UPLOAD_PREFIX } from "../../../config/clientPortal";
import { FixedBrand } from "../../boards/brand/ActiveBrand";
import type { StudioTarget } from "../../boards/studio/ImageToolView";
import { StudioImagePick } from "../../boards/studio/StudioImagePick";
import type { StudioRecipe } from "../../boards/studio/types";
import type { BrandKit } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { portfolioService } from "../../services/portfolioService";
import { ClientRecipes } from "../admin/ClientRecipes";
import "../../boards/studio/Studio.css";

const SAVE: StudioTarget = { label: "Save to the Library", where: "Library" };

/**
 * Where a client makes pictures: the recipes shared with them, and the
 * Studio's picture tools in the brand's colors. A picture is downloaded, or
 * kept among the brand's files, where the studio sees it too.
 */
export function MakePictures({
  kit,
  own = true,
  tools = null,
}: {
  kit: BrandKit;
  /**
   * The client's own account. The admin looking at their page has no
   * recipes of a client's own, so that part is left out.
   */
  own?: boolean;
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

  return (
    <div className="admin-page__member">
      {own ? <ClientRecipes /> : null}
      {tools?.length === 0 ? null : (
        <section className="client-area__section">
          <header className="client-area__head">
            <h2 className="client-area__title">Picture tools</h2>
            <p className="client-portal__note">
              In your brand's colors. Download what you make, or save it to the
              Library.
            </p>
          </header>
          <FixedBrand kit={kit} pictures={pictures}>
            <div className="board-fixed client-tools">
              <StudioImagePick
                only={tools}
                onPick={keep}
                store={store}
                target={SAVE}
              />
            </div>
          </FixedBrand>
        </section>
      )}
    </div>
  );
}
