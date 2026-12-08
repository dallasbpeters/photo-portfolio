import { Button } from "../../../components/ui/button";
import { safeName } from "./plan";
import { syncsKit, useKitSyncSettings } from "./useKitSyncSettings";

const WORDS: Record<KitSyncPart, { one: string; many: string }> = {
  Logos: { many: "logos", one: "logo" },
  Sounds: { many: "tracks", one: "track" },
};

/**
 * Opens one of the kit's folders (Logos, Sounds) in Finder. Only in the
 * desktop app, only when this person syncs this kit (KitSync), and for
 * Sounds only in a desktop build that syncs them.
 */
export function KitFolderButton({
  kitId,
  kitName,
  part = "Logos",
}: {
  kitId: string;
  kitName: string;
  part?: KitSyncPart;
}) {
  const sync = window.photosDesktop?.kitSync;
  const settings = useKitSyncSettings();
  const can = part === "Logos" || Boolean(sync?.parts);
  if (!(sync && can && settings?.enabled && syncsKit(settings, kitId))) {
    return null;
  }
  const { many, one } = WORDS[part];
  return (
    <p className="brand-kit__hint">
      These {many} are also files in {settings.folder}/{safeName(kitName)}/
      {part}. Edit one there and it updates here; drop a new file in to add a{" "}
      {one}.{" "}
      <Button
        onClick={() => {
          sync.reveal(safeName(kitName), part).catch(() => undefined);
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
