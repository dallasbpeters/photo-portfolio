import { toast } from "sonner";
import { downloadPhotos } from "../../lib/photoDownload";
import posthog from "../../lib/posthog";

/**
 * Saves Library files to this computer: one as its own file, several as one
 * ZIP. The file is the stored original, at full size, with a toast that says
 * how it went.
 */
export const exportAssets = async (
  assets: { title: string; url: string }[]
): Promise<void> => {
  if (assets.length === 0) {
    return;
  }
  const many = assets.length > 1;
  const id = toast.loading(
    many ? `Exporting ${assets.length} files…` : "Exporting…"
  );
  try {
    const saved = await downloadPhotos(assets, "library");
    posthog.capture("library_exported", { asset_count: saved });
    toast.success(
      many ? `Exported ${saved} files as library.zip` : "File exported",
      { id }
    );
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "Export failed", {
      id,
    });
  }
};
