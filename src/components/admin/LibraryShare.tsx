import { useState } from "react";
import { toast } from "sonner";
import type { LibraryAsset } from "../../../config/assetLibrary";
import { collectionsApi } from "../../services/libraryService";
import type { Collection } from "../../types";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { OptionSelect } from "../ui/option-select";
import { CollectionClients } from "./CollectionClients";
import { GalleryLinks } from "./GalleryLinks";

/**
 * Files from the Library, shared with a client.
 *
 * A client sees a collection: a link they open with no sign-in (picks,
 * downloads, a password if set; GalleryLinks), or their own sign-in that
 * shows what is shared with them (CollectionClients). So the chosen files go
 * into a collection, a new one named for the client or one already there,
 * and the same two ways of sharing open on it. The files are the Library's
 * own: their tags, status and notes stay one record.
 */

const NEW = "new";

const today = () =>
  new Date().toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function LibraryShare({
  assets: all,
  collections,
  onClose,
  onShared,
  open,
  selected,
}: {
  assets: LibraryAsset[] | null;
  collections: Collection[];
  onClose: () => void;
  /** After the files are in the collection: the Library reads again. */
  onShared: () => void;
  open: boolean;
  /** The files chosen, by url. */
  selected: ReadonlySet<string>;
}) {
  if (!open) {
    return null;
  }
  return (
    <ShareDialog
      assets={(all ?? []).filter((asset) => selected.has(asset.url))}
      collections={collections}
      onClose={onClose}
      onShared={onShared}
    />
  );
}

function ShareDialog({
  assets,
  collections,
  onClose,
  onShared,
}: {
  assets: LibraryAsset[];
  collections: Collection[];
  onClose: () => void;
  onShared: () => void;
}) {
  const [target, setTarget] = useState(NEW);
  const [name, setName] = useState(`Shared ${today()}`);
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState<Collection | null>(null);

  const share = async () => {
    setBusy(true);
    try {
      const collection =
        target === NEW
          ? await collectionsApi.create(name.trim() || `Shared ${today()}`)
          : collections.find((c) => c.id === target);
      if (!collection) {
        throw new Error("That collection is gone");
      }
      const results = await Promise.allSettled(
        assets.map((asset) =>
          collectionsApi.addItem(collection.id, {
            alt: asset.alt,
            height: asset.height,
            kind: asset.kind,
            title: asset.title,
            url: asset.url,
            width: asset.width,
          })
        )
      );
      const failed = results.filter((r) => r.status === "rejected").length;
      if (failed > 0) {
        toast.error(`${failed} couldn't be added to ${collection.name}`);
      }
      setShared(await collectionsApi.get(collection.id));
      onShared();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't share those");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog onOpenChange={(isOpen) => (isOpen ? undefined : onClose())} open>
      <DialogContent layout="form" size="lg">
        <DialogTitle>
          {shared
            ? `Share ${shared.name}`
            : `Share ${assets.length} ${assets.length === 1 ? "file" : "files"} with a client`}
        </DialogTitle>
        {shared ? (
          <>
            <p className="asset-skills__hint">
              Make a link the client opens with no sign-in, or give a client
              their own sign-in. They see everything in {shared.name}.
            </p>
            <GalleryLinks
              collectionId={shared.id}
              collectionName={shared.name}
              items={shared.items ?? []}
              onShowPicks={() => undefined}
            />
            <CollectionClients collectionId={shared.id} />
            <div className="asset-skills__actions">
              <Button onClick={onClose} size="sm" type="button">
                Done
              </Button>
            </div>
          </>
        ) : (
          <form
            className="asset-skills__form"
            onSubmit={(e) => {
              e.preventDefault();
              void share();
            }}
          >
            <p className="asset-skills__hint">
              Clients see a collection. Put these files in a new one for this
              client, or add them to one you already share.
            </p>
            <OptionSelect
              aria-label="Which collection"
              onValueChange={setTarget}
              options={[
                { label: "A new collection", value: NEW },
                ...collections.map((c) => ({ label: c.name, value: c.id })),
              ]}
              value={target}
            />
            {target === NEW ? (
              <input
                aria-label="The new collection's name"
                className="asset-skills__field"
                onChange={(e) => setName(e.target.value)}
                placeholder="Who it is for, like Acme spring shoot"
                value={name}
              />
            ) : null}
            <div className="asset-skills__actions">
              <Button onClick={onClose} size="sm" type="button" variant="ghost">
                Cancel
              </Button>
              <Button disabled={busy} size="sm" type="submit">
                {busy ? "Adding…" : "Next: how to share"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
