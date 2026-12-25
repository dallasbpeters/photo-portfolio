import useSWR from "swr";
import { Link } from "@/lib/nextRouterCompat";
import { EMPTY_FILTERS, filtersToParams } from "../../config/assetLibrary";
import { brandTag } from "../../config/brandTags";
import { assetLibraryApi } from "../../services/assetLibraryApi";
import { optimizedImageSrc } from "../OptimizedImage";

/**
 * The Library files in this brand: every file tagged with it (Add to brand,
 * in the Library), and the collections they sit in. A file belongs to a
 * brand by its tag (config/brandTags.ts), so it can be in several brands and
 * any collection at once.
 */

/** As many as a glance takes in; the Library has the rest. */
const SHOWN = 24;

/**
 * The smallest width the site's image service gives (vercel.json, images.sizes).
 * A width not on that list is refused, and the picture shows as broken.
 */
const THUMB_WIDTH = 256;

export function BrandKitFiles({ kitId }: { kitId: string }) {
  const tag = brandTag(kitId);
  const { data, error, isLoading } = useSWR(
    ["asset-library", "brand-files"],
    () => assetLibraryApi.list(),
    { revalidateOnFocus: true }
  );
  const files = (data?.assets ?? []).filter((asset) =>
    asset.tags.includes(tag)
  );
  const collections = [
    ...new Map(
      files
        .flatMap((asset) => asset.places)
        .filter((place) => place.kind === "collection")
        .map((place) => [place.id, place.label])
    ).entries(),
  ];
  const libraryLink = (more: Partial<typeof EMPTY_FILTERS> = {}) =>
    `/admin/library?${filtersToParams({ ...EMPTY_FILTERS, tags: [tag], ...more }).toString()}`;

  if (isLoading) {
    return <p className="brand-kit__hint">Loading the brand's files…</p>;
  }
  if (error) {
    return <p className="brand-kit__hint">The Library couldn't be read.</p>;
  }
  return (
    <div className="stack stack--snug">
      <p className="brand-kit__hint">
        {files.length === 0
          ? "No Library files are in this brand yet. In the Library, select files and pick this brand from Add to brand."
          : `${files.length} ${files.length === 1 ? "file" : "files"} in the Library. `}
        {files.length > 0 ? (
          <Link to={libraryLink()}>Open them in the Library</Link>
        ) : null}
      </p>
      {files.length > 0 ? (
        <div className="brand-kit__library">
          {files
            .slice(0, SHOWN)
            .map((asset) =>
              asset.kind === "video" ? (
                <video
                  aria-label={asset.title}
                  height={96}
                  key={asset.url}
                  muted
                  playsInline
                  preload="metadata"
                  src={asset.url}
                  title={asset.title}
                  width={96}
                />
              ) : (
                <img
                  alt={asset.alt ?? ""}
                  height={96}
                  key={asset.url}
                  loading="lazy"
                  src={optimizedImageSrc(asset.url, THUMB_WIDTH)}
                  title={asset.title}
                  width={96}
                />
              )
            )}
        </div>
      ) : null}
      {collections.length > 0 ? (
        <p className="brand-kit__hint">
          In collections:{" "}
          {collections.map(([id, name], i) => (
            <span key={id}>
              {i > 0 ? ", " : null}
              <Link to={libraryLink({ collection: id })}>{name}</Link>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}
