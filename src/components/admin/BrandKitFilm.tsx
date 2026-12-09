import { Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { VIDEO_UPLOAD_TYPES } from "../../../config/uploads.js";
import { uploadClip } from "../../boards/io/uploadClip";
import { Button } from "../ui/button";
import { BrandKitFilmRender } from "./BrandKitFilmRender";

const EXTENSION = /\.[^.]+$/;

const uploadLabel = (progress: number | null, has: boolean) => {
  if (progress !== null) {
    return `Uploading ${progress}%`;
  }
  return has ? "Replace film" : "Upload film";
};

/**
 * The kit's film: one video (a brand film, a sizzle reel) that plays in the
 * brand guide's hero and opens full screen from there. Optional; without one
 * the hero shows the cover picture.
 */
export function BrandKitFilm({
  doc,
  kit,
  onChange,
}: {
  doc: BrandKitDoc;
  /** For a kit whose film can be rendered again (config/kitFilms.ts). */
  kit?: { id: string; name: string };
  onChange: (next: BrandKitDoc) => void;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // The upload can outlast other edits; save onto the latest document.
  const latest = useRef(doc);
  latest.current = doc;
  const film = doc.film ?? null;

  const upload = async (file: File) => {
    setProgress(0);
    try {
      const { url } = await uploadClip(file, setProgress);
      const label =
        latest.current.film?.label ||
        file.name.replace(EXTENSION, "").slice(0, 80);
      onChange({ ...latest.current, film: { label, url } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload the film");
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="stack stack--tight">
      <p className="brand-kit__hint">
        A brand film or sizzle reel. It plays in the brand guide's hero, and
        opens full screen from there. Leave it empty to show the cover picture.
      </p>
      {film ? (
        <div className="brand-kit__reference stack stack--snug">
          <video
            aria-label={film.label || "Brand film"}
            className="brand-kit__film"
            controls
            muted
            playsInline
            preload="metadata"
            src={film.url}
          />
          <div className="row row--snug">
            <input
              aria-label="Film name"
              className="admin-control brand-kit__reference-title"
              maxLength={80}
              onChange={(e) =>
                onChange({ ...doc, film: { ...film, label: e.target.value } })
              }
              placeholder="Name"
              value={film.label}
            />
            <Button
              aria-label="Remove the film"
              onClick={() => onChange({ ...doc, film: null })}
              type="button"
              variant="ghost"
            >
              <Trash2 size={14} />
            </Button>
          </div>
        </div>
      ) : null}
      <div className="row row--snug">
        <Button
          disabled={progress !== null}
          onClick={() => input.current?.click()}
          type="button"
          variant="ghost"
        >
          <Upload size={14} />
          {uploadLabel(progress, film !== null)}
        </Button>
      </div>
      {kit ? (
        <BrandKitFilmRender
          currentUrl={film?.url ?? null}
          kitId={kit.id}
          kitName={kit.name}
          onDone={(next) =>
            onChange({
              ...latest.current,
              film: {
                label: latest.current.film?.label || next.label,
                url: next.url,
              },
            })
          }
        />
      ) : null}
      <input
        accept={VIDEO_UPLOAD_TYPES.join(",")}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) {
            void upload(file);
          }
        }}
        ref={input}
        type="file"
      />
    </div>
  );
}
