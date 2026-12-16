import { HugeiconsIcon } from "@hugeicons/react";
import Cancel01Icon from "@hugeicons-pro/core-stroke-standard/Cancel01Icon";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Download01Icon from "@hugeicons-pro/core-stroke-standard/Download01Icon";
import StarIcon from "@hugeicons-pro/core-stroke-standard/StarIcon";
import Upload01Icon from "@hugeicons-pro/core-stroke-standard/Upload01Icon";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ASSET_STATUS_LABELS,
  ASSET_STATUSES,
  type AssetChange,
  type AssetVersion,
  type LibraryAsset,
} from "../../../config/assetLibrary";
import { brandTag } from "../../../config/brandTags";
import { parseTagInput } from "../../../config/frameInventory";
import { useBrandKits } from "../../hooks/useBrandKits";
import { useTagLabel } from "../../hooks/useTagLabel";
import { assetLibraryApi } from "../../services/assetLibraryApi";
import { portfolioService } from "../../services/portfolioService";
import { optimizedImageSrc } from "../OptimizedImage";
import { OptionSelect } from "../ui/option-select";
import { AssetComments } from "./AssetComments";
import { exportAssets } from "./assetExport";

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** A picture's pixel size, read before it is uploaded. */
const sizeOf = async (
  file: File
): Promise<{ height: number | null; width: number | null }> => {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { height: bitmap.height, width: bitmap.width };
    bitmap.close();
    return size;
  } catch {
    return { height: null, width: null };
  }
};

/**
 * One asset, open beside the grid: what it is, where it lives, and the
 * decisions about it, all edited in place. Each change saves as it is made.
 */
export function AssetDetail({
  asset,
  knownTags,
  onChange,
  onClose,
  onDelete,
  onOpenComments,
  onVersion,
}: {
  asset: LibraryAsset;
  knownTags: string[];
  onChange: (change: AssetChange) => void;
  onClose: () => void;
  /** Asks first, then deletes this file. */
  onDelete: () => void;
  /** Its open comment threads, as they change. */
  onOpenComments: (open: number) => void;
  /** The asset's file changed: a new version, or an old one brought back. */
  onVersion: (oldUrl: string, newUrl: string) => void;
}) {
  const [tagText, setTagText] = useState("");
  const { kits } = useBrandKits();
  const label = useTagLabel();
  const [notes, setNotes] = useState(asset.notes ?? "");
  const [versions, setVersions] = useState<AssetVersion[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNotes(asset.notes ?? "");
  }, [asset.notes]);

  useEffect(() => {
    if (asset.versions < 2) {
      setVersions([]);
      return;
    }
    let cancelled = false;
    setVersions(null);
    assetLibraryApi
      .versions(asset.url)
      .then((list) => {
        if (!cancelled) {
          setVersions(list);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVersions([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [asset.url, asset.versions]);

  const addTags = () => {
    const tags = parseTagInput(tagText).filter(
      (tag) => !asset.tags.includes(tag)
    );
    setTagText("");
    if (tags.length > 0) {
      onChange({ addTags: tags });
    }
  };

  const saveNotes = () => {
    if (notes.trim() !== (asset.notes ?? "")) {
      onChange({ notes: notes.trim() || null });
    }
  };

  const makeCurrent = async (version: AssetVersion) => {
    try {
      await assetLibraryApi.setVersion({
        height: version.height,
        newUrl: version.url,
        url: asset.url,
        width: version.width,
      });
      onVersion(asset.url, version.url);
      toast.success("Earlier version restored");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not restore");
    }
  };

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setUploading(true);
    try {
      const [{ url }, size] = await Promise.all([
        portfolioService.uploadImageFile(file, undefined, "library/versions"),
        sizeOf(file),
      ]);
      await assetLibraryApi.setVersion({
        ...size,
        newUrl: url,
        note: file.name,
        url: asset.url,
      });
      onVersion(asset.url, url);
      toast.success("New version uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <aside aria-label={asset.title} className="asset-detail">
      <header className="asset-detail__header">
        <h3 className="asset-detail__title">{asset.title}</h3>
        <Button
          aria-label="Export this file"
          onClick={() => void exportAssets([asset])}
          size="icon-sm"
          title="Export"
          variant="ghost"
        >
          <HugeiconsIcon icon={Download01Icon} />
        </Button>
        <Button
          aria-label="Delete this file"
          onClick={onDelete}
          size="icon-sm"
          title="Delete"
          variant="ghost"
        >
          <HugeiconsIcon icon={Delete02Icon} />
        </Button>
        <Button
          aria-label="Close"
          onClick={onClose}
          size="icon-sm"
          variant="ghost"
        >
          <HugeiconsIcon icon={Cancel01Icon} />
        </Button>
      </header>

      <AssetComments asset={asset} onOpenCount={onOpenComments} />

      <section className="asset-detail__section">
        <h4 className="asset-detail__label">Status</h4>
        <div className="asset-detail__statuses">
          {ASSET_STATUSES.map((status) => (
            <button
              aria-pressed={asset.status === status}
              className="asset-detail__status"
              key={status}
              onClick={() => onChange({ status })}
              type="button"
            >
              {ASSET_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      </section>

      <section className="asset-detail__section">
        <h4 className="asset-detail__label">Rating</h4>
        <div className="asset-detail__stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              aria-label={asset.rating === n ? "Clear rating" : `${n} out of 5`}
              aria-pressed={(asset.rating ?? 0) >= n}
              className="asset-detail__star"
              key={n}
              onClick={() => onChange({ rating: asset.rating === n ? 0 : n })}
              type="button"
            >
              <HugeiconsIcon icon={StarIcon} size={18} />
            </button>
          ))}
        </div>
      </section>

      <section className="asset-detail__section">
        <h4 className="asset-detail__label">Tags</h4>
        <div className="asset-detail__tags">
          {asset.tags.map((tag) => (
            <button
              aria-label={`Remove ${label(tag)}`}
              className="admin-chip admin-chip--plain asset-detail__tag"
              key={tag}
              onClick={() => onChange({ removeTags: [tag] })}
              type="button"
            >
              {label(tag)}
              <HugeiconsIcon icon={Cancel01Icon} size={10} />
            </button>
          ))}
        </div>
        <input
          aria-label="Add tags"
          className="admin-field"
          list="asset-library-tags"
          onBlur={addTags}
          onChange={(e) => setTagText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTags();
            }
          }}
          placeholder="Add tags, separated by commas"
          value={tagText}
        />
        {kits.length > 0 ? (
          <OptionSelect
            aria-label="Add to a brand"
            onValueChange={(next) => onChange({ addTags: [next] })}
            options={kits
              .filter((kit) => !asset.tags.includes(brandTag(kit.id)))
              .map((kit) => ({ label: kit.name, value: brandTag(kit.id) }))}
            placeholder="Add to brand"
            value=""
            width="fit"
          />
        ) : null}
        <datalist id="asset-library-tags">
          {knownTags.map((tag) => (
            <option key={tag} value={tag} />
          ))}
        </datalist>
      </section>

      <section className="asset-detail__section">
        <h4 className="asset-detail__label">Notes</h4>
        <textarea
          aria-label="Notes"
          className="admin-field asset-detail__notes"
          onBlur={saveNotes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Usage rights, who it's for, what to change"
          rows={3}
          value={notes}
        />
      </section>

      <section className="asset-detail__section">
        <h4 className="asset-detail__label">Used in</h4>
        <ul className="asset-detail__places">
          {asset.places.map((place) => (
            <li key={`${place.kind}-${place.itemId ?? place.id}`}>
              <Link
                className="asset-detail__place"
                to={place.kind === "photo" ? "/admin" : "/admin/collections"}
              >
                {place.kind === "photo" ? "Portfolio" : "Collection"} ·{" "}
                {place.label}
                {place.published === false ? " · Hidden" : ""}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="asset-detail__section">
        <div className="asset-detail__row">
          <h4 className="asset-detail__label">
            Versions{asset.versions > 1 ? ` · ${asset.versions}` : ""}
          </h4>
          <Button
            disabled={uploading || asset.kind === "video"}
            onClick={() => fileInput.current?.click()}
            size="xs"
            variant="ghost"
          >
            <HugeiconsIcon icon={Upload01Icon} />
            {uploading ? "Uploading…" : "New version"}
          </Button>
          <input
            accept="image/*"
            hidden
            onChange={upload}
            ref={fileInput}
            type="file"
          />
        </div>
        {versions === null ? (
          <p className="asset-detail__meta">Loading…</p>
        ) : null}
        {versions && versions.length > 0 ? (
          <ul className="asset-detail__versions">
            {versions.map((version, i) => {
              const current = version.url === asset.url;
              return (
                <li className="asset-detail__version" key={version.id}>
                  <img
                    alt=""
                    height={48}
                    loading="lazy"
                    src={optimizedImageSrc(version.url, 256)}
                    width={48}
                  />
                  <div className="asset-detail__version-text">
                    <p>
                      v{versions.length - i}
                      {current ? " · Current" : ""}
                    </p>
                    <p className="asset-detail__meta">
                      {formatDate(version.createdAt)}
                      {version.note ? ` · ${version.note}` : ""}
                    </p>
                  </div>
                  {current ? null : (
                    <Button
                      onClick={() => makeCurrent(version)}
                      size="xs"
                      variant="ghost"
                    >
                      Restore
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
        {versions && versions.length === 0 ? (
          <p className="asset-detail__meta">
            Only the original. A new version replaces the file everywhere it's
            used and keeps this one to go back to.
          </p>
        ) : null}
      </section>

      <section className="asset-detail__section">
        <h4 className="asset-detail__label">Details</h4>
        <p className="asset-detail__meta">
          {asset.width && asset.height
            ? `${asset.width} × ${asset.height} · `
            : ""}
          Added {formatDate(asset.createdAt)}
        </p>
        {asset.colors.length > 0 ? (
          <div className="asset-detail__colors">
            {asset.colors.map((color) => (
              <span
                className="asset-detail__swatch"
                key={color}
                style={{ background: color }}
                title={color}
              />
            ))}
          </div>
        ) : null}
        {asset.description ? (
          <p className="asset-detail__meta">{asset.description}</p>
        ) : null}
      </section>
    </aside>
  );
}
