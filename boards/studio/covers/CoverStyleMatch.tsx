import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { portfolioService } from "../../../services/portfolioService";
import { ImagePick } from "../ImagePick";

/** A picture from this computer, stored so the model can be sent its address. */
const storePicture = async (local: string): Promise<string> => {
  const blob = await (await fetch(local)).blob();
  const file = new File([blob], "cover-style", {
    type: blob.type || "image/png",
  });
  const { url } = await portfolioService.uploadImageFile(
    file,
    undefined,
    "boards/uploads"
  );
  return url;
};

/**
 * A picture whose drawing style new covers take: one made here, one from a
 * collection, or an upload. This is how a set stays a set.
 */
export function CoverStyleMatch({
  onPick,
  url,
}: {
  onPick: (url: string | null) => void;
  url: string | null;
}) {
  const [storing, setStoring] = useState(false);
  const pick = async (local: string, source?: string) => {
    if (source) {
      onPick(source);
      return;
    }
    setStoring(true);
    try {
      onPick(await storePicture(local));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't upload it");
    } finally {
      setStoring(false);
    }
  };
  return (
    <div className="cover-match">
      {url ? (
        <p className="cover-match__now">
          <img alt="" height={40} src={url} width={64} />
          <span>New covers match this picture's style.</span>
          <button
            aria-label="Stop matching it"
            className="studio__icon"
            onClick={() => onPick(null)}
            title="Stop matching it"
            type="button"
          >
            <X size={14} />
          </button>
        </p>
      ) : null}
      <ImagePick
        current={url}
        label={storing ? "Uploading…" : "Match a picture"}
        onPick={(local, source) => void pick(local, source)}
      />
    </div>
  );
}
