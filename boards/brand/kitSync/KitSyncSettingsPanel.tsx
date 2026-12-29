import { useId } from "react";
import { toast } from "sonner";
import { Accordion } from "../../../components/ui/accordion";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import type { BrandKit } from "../../../services/brandKitService";
import { SHARED_FOLDER } from "./sharedSounds";
import { syncsKit, useKitSyncSettings } from "./useKitSyncSettings";
import { WaitingPdfs } from "./WaitingPdfs";
import "./KitSyncSettings.css";

/**
 * "Sync to this Mac": each person's own choice, in the desktop app only.
 * Off until turned on; then the kits (all of them, or the ones ticked) and
 * the folder, opened or changed in Finder. Its path is not shown. Kept on
 * this Mac, not on the site, so everyone using the app sets their own.
 */
export function KitSyncSettingsPanel({ kits }: { kits: readonly BrandKit[] }) {
  const settings = useKitSyncSettings();
  const uid = useId();
  const sync = window.photosDesktop?.kitSync;
  const save = sync?.set;
  const chooseFolder = sync?.chooseFolder;
  if (!(settings && sync && save && chooseFolder)) {
    return null;
  }
  const set = (change: { enabled?: boolean; kits?: "all" | string[] }) => {
    save(change).catch((e: unknown) => {
      toast.error(e instanceof Error ? e.message : "Couldn't save that");
    });
  };
  const chosen = settings.kits === "all" ? null : settings.kits;
  const toggleKit = (id: string, on: boolean) => {
    const current = chosen ?? kits.map((k) => k.id);
    set({
      kits: on
        ? [...new Set([...current, id])]
        : current.filter((k) => k !== id),
    });
  };

  const reveal = (...path: string[]) => {
    sync.reveal(...path).catch(() => undefined);
  };

  return (
    <Accordion aria-labelledby="kit-sync-title" title="Sync brand kits">
      <label className="kit-sync__switch" htmlFor={`${uid}-on`}>
        <Checkbox
          checked={settings.enabled}
          id={`${uid}-on`}
          onChange={(e) => set({ enabled: e.target.checked })}
        />
        <strong className="kit-sync__title" id="kit-sync-title">
          Sync to this Mac
        </strong>
      </label>
      {settings.enabled ? (
        <>
          <fieldset className="kit-sync__kits">
            <legend className="kit-sync__legend">Kits</legend>
            <label className="kit-sync__kit" htmlFor={`${uid}-all`}>
              <Checkbox
                checked={settings.kits === "all"}
                id={`${uid}-all`}
                onChange={(e) =>
                  set({
                    kits: e.target.checked ? "all" : kits.map((k) => k.id),
                  })
                }
              />
              All kits
            </label>
            {settings.kits === "all"
              ? null
              : kits.map((kit) => (
                  <label
                    className="kit-sync__kit"
                    htmlFor={`${uid}-${kit.id}`}
                    key={kit.id}
                  >
                    <Checkbox
                      checked={syncsKit(settings, kit.id)}
                      id={`${uid}-${kit.id}`}
                      onChange={(e) => toggleKit(kit.id, e.target.checked)}
                    />
                    {kit.name}
                  </label>
                ))}
          </fieldset>
          {sync.parts ? (
            <WaitingPdfs
              kits={kits.filter((kit) => syncsKit(settings, kit.id))}
              sync={sync}
            />
          ) : null}
          {sync.parts ? null : (
            <p className="kit-sync__note">
              Update the desktop app to sync canvas deliverables.
            </p>
          )}
          <div className="kit-sync__row">
            <Button
              onClick={() => {
                chooseFolder().catch((e: unknown) => {
                  toast.error(
                    e instanceof Error
                      ? `Couldn't open the folder picker: ${e.message}`
                      : "Couldn't open the folder picker."
                  );
                });
              }}
              size="xs"
              type="button"
              variant="ghost"
            >
              Change folder…
            </Button>
            {sync.parts ? (
              <Button
                onClick={() => reveal(SHARED_FOLDER, "Sounds")}
                size="xs"
                type="button"
                variant="outline"
              >
                Shared sounds
              </Button>
            ) : null}
            <Button
              onClick={() => reveal()}
              size="xs"
              type="button"
              variant="outline"
            >
              Show in Finder
            </Button>
          </div>
        </>
      ) : null}
    </Accordion>
  );
}
