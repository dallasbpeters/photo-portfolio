import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import type { BrandKit } from "../../../services/brandKitService";
import {
  addWaitingPdf,
  ignoreWaitingPdf,
  QUEUE_EVENT,
  waitingPdfs,
} from "./runDeliverablesSync";

interface Waiting {
  kit: BrandKit;
  name: string;
}

/**
 * New PDFs found in the kits' Deliverables folders. Nothing goes on a
 * canvas by itself: each waits here until you add it to a canvas or
 * ignore it. An ignored PDF waits again only if it changes.
 */
export function WaitingPdfs({
  kits,
  sync,
}: {
  kits: readonly BrandKit[];
  sync: KitSyncBridge;
}) {
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const found = await Promise.all(
      kits.map(async (kit) =>
        (await waitingPdfs(sync, kit).catch(() => [])).map((name) => ({
          kit,
          name,
        }))
      )
    );
    setWaiting(found.flat());
  }, [kits, sync]);

  useEffect(() => {
    load().catch(() => undefined);
    const again = () => {
      load().catch(() => undefined);
    };
    window.addEventListener(QUEUE_EVENT, again);
    return () => window.removeEventListener(QUEUE_EVENT, again);
  }, [load]);

  if (waiting.length === 0) {
    return null;
  }

  const act = async (one: Waiting, add: boolean) => {
    const key = `${one.kit.id}:${one.name}`;
    setBusy(key);
    try {
      if (add) {
        await addWaitingPdf(sync, one.kit, one.name);
        toast.success(`Added ${one.name} to a ${one.kit.name} canvas`);
      } else {
        await ignoreWaitingPdf(sync, one.kit, one.name);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't do that");
    } finally {
      setBusy(null);
      await load().catch(() => undefined);
    }
  };

  return (
    <section aria-labelledby="kit-sync-waiting" className="kit-sync__waiting">
      <h3 className="kit-sync__legend" id="kit-sync-waiting">
        New PDFs in Deliverables
      </h3>
      <ul className="kit-sync__queue">
        {waiting.map((one) => {
          const key = `${one.kit.id}:${one.name}`;
          return (
            <li className="kit-sync__queued" key={key}>
              <span className="kit-sync__file">
                {one.name}
                <span className="kit-sync__from">{one.kit.name}</span>
              </span>
              <span className="kit-sync__row">
                <Button
                  disabled={busy !== null}
                  onClick={() => void act(one, false)}
                  size="xs"
                  type="button"
                  variant="ghost"
                >
                  Ignore
                </Button>
                <Button
                  disabled={busy !== null}
                  onClick={() => void act(one, true)}
                  size="xs"
                  type="button"
                  variant="outline"
                >
                  {busy === key ? "Adding…" : "Add to a canvas"}
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
