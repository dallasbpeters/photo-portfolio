import { useId } from "react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import type { BrandKit } from "../../../services/brandKitService";
import { SHARED_FOLDER } from "./sharedSounds";
import { syncsKit, useKitSyncSettings } from "./useKitSyncSettings";
import "./KitSyncSettings.css";

/**
 * "Sync to this Mac": each person's own choice, in the desktop app only.
 * Off until turned on; then the folder (picked in Finder) and the kits
 * (all of them, or the ones ticked). Kept on this Mac, not on the site, so
 * everyone using the app sets their own.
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

  return (
    <section aria-labelledby="kit-sync-title" className="kit-sync">
      <label className="kit-sync__switch" htmlFor={`${uid}-on`}>
        <Checkbox
          checked={settings.enabled}
          id={`${uid}-on`}
          onChange={(e) => set({ enabled: e.target.checked })}
        />
        <span>
          <strong className="kit-sync__title" id="kit-sync-title">
            Sync brand kits to this Mac
          </strong>
          <span className="kit-sync__note">
            Each kit's logos and sounds as files, plus canvas deliverables as
            PDFs. Business cards and letterheads sync as CMYK PDFs with trim
            marks. Drop a PDF in Deliverables to import it as an editable canvas
            design.
          </span>
        </span>
      </label>
      {settings.enabled ? (
        <>
          <div className="kit-sync__row">
            <span className="kit-sync__folder" title={settings.folder}>
              {settings.folder}
            </span>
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
              variant="outline"
            >
              Change folder…
            </Button>
            <Button
              onClick={() => {
                sync.reveal().catch(() => undefined);
              }}
              size="xs"
              type="button"
              variant="ghost"
            >
              Show in Finder
            </Button>
          </div>
          <fieldset className="kit-sync__kits">
            <legend className="kit-sync__legend">Kits to sync</legend>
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
            <p className="kit-sync__shared">
              Sounds for every kit: drop a track in {settings.folder}/
              {SHARED_FOLDER}/Sounds and it is added to every brand kit. Take it
              out and it comes off them.{" "}
              <Button
                onClick={() => {
                  sync.reveal(SHARED_FOLDER, "Sounds").catch(() => undefined);
                }}
                size="xs"
                type="button"
                variant="outline"
              >
                Show in Finder
              </Button>
            </p>
          ) : (
            <p className="kit-sync__shared">
              Update the desktop app to sync canvas deliverables.
            </p>
          )}
        </>
      ) : null}
    </section>
  );
}
