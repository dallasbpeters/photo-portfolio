import { Download } from "lucide-react";
import { packPreviewFor } from "../../../boards/studio/packPreview";
import { SocialPreview } from "../../../boards/studio/SocialPreview";
import type { PackFile } from "../../../config/socialPack";

export type PackView = "posted" | "files";

/** A blob address that downloads rather than opens a tab. */
export const downloadUrl = (url: string): string =>
  `${url}${url.includes("?") ? "&" : "?"}download=1`;

/** One size: the picture, what it is for, and its own download. */
export function PackCard({
  file,
  onOpen,
  view,
}: {
  file: PackFile;
  onOpen: () => void;
  view: PackView;
}) {
  const preview = view === "posted" ? packPreviewFor(file) : null;
  const picture = (
    <img
      alt={`${file.group} ${file.label}`}
      decoding="async"
      height={file.h}
      loading="lazy"
      src={file.url}
      width={file.w}
    />
  );
  return (
    <li className="pack-card">
      <button
        aria-label={`View ${file.group} ${file.label} larger`}
        className="pack-card__view"
        onClick={onOpen}
        type="button"
      >
        {preview ? (
          <SocialPreview
            mediaAspectRatio={preview.aspect}
            platform={preview.platform}
          >
            {picture}
          </SocialPreview>
        ) : (
          <span className="pack-card__file">{picture}</span>
        )}
      </button>
      <div className="pack-card__meta">
        <span className="pack-card__label">{file.label}</span>
        <span className="pack-card__size">
          {file.w} × {file.h}
        </span>
        <a
          aria-label={`Download ${file.group} ${file.label}`}
          className="pack-card__download"
          download
          href={downloadUrl(file.url)}
        >
          <Download aria-hidden size={14} />
        </a>
      </div>
    </li>
  );
}
