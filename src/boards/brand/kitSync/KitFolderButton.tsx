import { Button } from "../../../components/ui/button";
import { safeName } from "./plan";

/**
 * Opens the kit's Logos folder in ~/Brand Kits, in Finder. Only in the
 * desktop app, where the folder is kept in step (KitSync).
 */
export function KitFolderButton({ kitName }: { kitName: string }) {
  const sync = window.photosDesktop?.kitSync;
  if (!sync) {
    return null;
  }
  return (
    <p className="brand-kit__hint">
      These logos are also files in ~/Brand Kits/{safeName(kitName)}/Logos. Edit
      one there and it updates here; drop a new file in to add a logo.{" "}
      <Button
        onClick={() => {
          sync.reveal(safeName(kitName)).catch(() => undefined);
        }}
        size="xs"
        type="button"
        variant="outline"
      >
        Show in Finder
      </Button>
    </p>
  );
}
