import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCollections } from "../../hooks/useCollections";
import { collectionsApi } from "../../services/libraryService";
import type { CollectionItem } from "../../types";
import type { ExternalImage } from "./BoardInsertPanel";
import { CollectionSortSelect } from "./CollectionSortSelect";
import { useConfirm } from "./ConfirmProvider";

/**
 * A collection's pictures, to put on the board: pick a collection, click a
 * picture. Each comes onto the board as a reference, like an Unsplash find,
 * from the address it is kept at. Videos aren't listed: a board pins stills.
 *
 * The collections are managed here too, without leaving the board: a new
 * one, the chosen one renamed or deleted, and a picture taken out of it (the
 * picture itself is kept: it may be on a board or in another collection).
 */
export function CollectionsTab({
  onAdd,
}: {
  onAdd: (image: ExternalImage) => void;
}) {
  const { collections, isLoading, refresh } = useCollections();
  const { confirm, prompt } = useConfirm();
  const [id, setId] = useState<string | null>(null);
  const [images, setImages] = useState<CollectionItem[] | null>(null);
  const chosen =
    (id && collections.some((c) => c.id === id) ? id : null) ??
    collections[0]?.id ??
    null;
  const collection = collections.find((c) => c.id === chosen) ?? null;

  useEffect(() => {
    setImages(null);
    if (!chosen) {
      return;
    }
    let live = true;
    collectionsApi
      .get(chosen)
      .then(
        (c) =>
          live && setImages((c.items ?? []).filter((i) => i.kind === "image"))
      )
      .catch(() => live && setImages([]));
    return () => {
      live = false;
    };
  }, [chosen]);

  const create = async () => {
    const name = (
      await prompt({
        confirmLabel: "Create",
        placeholder: "Collection name",
        title: "New collection",
      })
    )?.trim();
    if (!name) {
      return;
    }
    try {
      const made = await collectionsApi.create(name);
      await refresh();
      setId(made.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't create it");
    }
  };

  const rename = async () => {
    if (!collection) {
      return;
    }
    const name = (
      await prompt({
        confirmLabel: "Rename",
        defaultValue: collection.name,
        title: "Rename collection",
      })
    )?.trim();
    if (!name || name === collection.name) {
      return;
    }
    try {
      await collectionsApi.update(collection.id, { name });
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't rename it");
    }
  };

  const remove = async () => {
    if (!collection) {
      return;
    }
    const ok = await confirm({
      confirmLabel: "Delete",
      description: `"${collection.name}" and its ${collection.itemCount ?? 0} pictures will be taken off the list. The pictures themselves are kept: they may be on a board or in another collection.`,
      destructive: true,
      title: "Delete this collection?",
    });
    if (!ok) {
      return;
    }
    try {
      await collectionsApi.remove(collection.id);
      setId(null);
      await refresh();
      toast.success(`Deleted "${collection.name}"`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete it");
    }
  };

  /** Takes one picture out, with a way to put it straight back. */
  const takeOut = async (image: CollectionItem) => {
    if (!collection) {
      return;
    }
    try {
      await collectionsApi.removeItem(collection.id, image.id);
      setImages((now) => now?.filter((i) => i.id !== image.id) ?? null);
      await refresh();
      toast.success(`Taken out of "${collection.name}"`, {
        action: {
          label: "Undo",
          onClick: () => {
            void collectionsApi
              .addItem(collection.id, {
                alt: image.alt,
                height: image.height,
                kind: "image",
                title: image.title,
                url: image.url,
                width: image.width,
              })
              .then((back) => {
                setImages((now) => (now ? [back, ...now] : now));
                return refresh();
              })
              .catch(() => toast.error("Couldn't put it back"));
          },
        },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't take it out");
    }
  };

  if (!isLoading && collections.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-board-ink/50 text-micro-md">
          No collections yet. Make one here, or save pictures to one from the
          browser extension or the Library.
        </p>
        <Button onClick={() => void create()} size="xs" variant="outline">
          <Plus aria-hidden size={14} /> New collection
        </Button>
      </div>
    );
  }

  const items = collections.map((c) => ({
    label: c.itemCount === undefined ? c.name : `${c.name} · ${c.itemCount}`,
    value: c.id,
  }));

  return (
    <div className="space-y-3">
      <Select
        items={items}
        onValueChange={(next) => next && setId(next)}
        value={chosen ?? ""}
      >
        <SelectTrigger aria-label="Collection" data-size="lg">
          <SelectValue placeholder="Pick a collection" />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex flex-wrap gap-1">
        <Button onClick={() => void create()} size="xs" variant="ghost">
          <Plus aria-hidden size={14} /> New
        </Button>
        <Button
          disabled={!collection}
          onClick={() => void rename()}
          size="xs"
          variant="ghost"
        >
          <Pencil aria-hidden size={14} /> Rename
        </Button>
        <Button
          disabled={!collection}
          onClick={() => void remove()}
          size="xs"
          variant="ghost"
        >
          <Trash2 aria-hidden size={14} /> Delete
        </Button>
        {collection && (images?.length ?? 0) > 1 ? (
          <CollectionSortSelect
            collectionId={collection.id}
            onSorted={(sorted) =>
              setImages((sorted.items ?? []).filter((i) => i.kind === "image"))
            }
          />
        ) : null}
      </div>
      {images === null && chosen ? (
        <p className="text-board-ink/50 text-micro-md">Loading…</p>
      ) : null}
      {images?.length === 0 ? (
        <p className="text-board-ink/50 text-micro-md">
          No pictures in this collection.
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        {(images ?? []).map((image) => (
          <div className="group relative" key={image.id}>
            <button
              className="w-full overflow-hidden rounded-control border border-board-ink/10 transition-colors hover:border-board-ink/50"
              onClick={() =>
                onAdd({
                  altText: image.alt,
                  creditName: null,
                  creditUrl: null,
                  imageUrl: image.url,
                  thumbUrl: image.url,
                })
              }
              title={image.title ?? "Add to board"}
              type="button"
            >
              <img
                alt={image.alt ?? image.title ?? ""}
                className="aspect-square w-full object-cover"
                height={160}
                loading="lazy"
                src={image.url}
                width={160}
              />
            </button>
            <button
              aria-label="Take out of this collection"
              className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-board-ink text-board-panel opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
              onClick={() => void takeOut(image)}
              type="button"
            >
              <X aria-hidden size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
