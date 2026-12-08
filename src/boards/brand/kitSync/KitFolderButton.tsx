import { Button } from "../../../components/ui/button";
import { safeName } from "./plan";
import { syncsKit, useKitSyncSettings } from "./useKitSyncSettings";

/**
 * Opens the kit's Logos folder in Finder. Only in the desktop app, and only
 * when this person syncs this kit (KitSync).
 */
export function KitFolderButton({
  kitId,
  kitName,
}: {
  kitId: string;
  kitName: string;
}) {
  const sync = window.photosDesktop?.kitSync;
  const settings = useKitSyncSettings();
  if (!(sync && settings?.enabled && syncsKit(settings, kitId))) {
    return null;
  }
  return (
    <p className="brand-kit__hint">
      These logos are also files in {settings.folder}/{safeName(kitName)}
      /Logos. Edit one there and it updates here; drop a new file in to add a
      logo.{" "}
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
