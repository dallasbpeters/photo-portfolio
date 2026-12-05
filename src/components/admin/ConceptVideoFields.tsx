import { Film, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ConceptImageFit } from "../../../config/conceptKinds.js";
import {
  type ConceptVideo,
  VIDEO_PLAY_LABEL,
  videoPlayback,
} from "../../../config/conceptVideo.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { VIDEO_UPLOAD_TYPES } from "../../../config/uploads.js";
import { uploadClip } from "../../boards/io/uploadClip";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import {
  ConceptField,
  ConceptGroup,
  ConceptSelect,
  NumberField,
} from "./ConceptControls";
import { ImagePickerDialog } from "./ImagePickerDialog";

const FITS: { label: string; value: ConceptImageFit }[] = [
  { label: "Fill, cropped", value: "cover" },
  { label: "Fit inside", value: "contain" },
  { label: "Stretch", value: "fill" },
];

const SWITCHES: [
  keyof ConceptVideo,
  string,
  keyof ReturnType<typeof videoPlayback>,
][] = [
  ["videoAutoplay", "Plays on its own", "autoplay"],
  ["videoMuted", "Muted", "muted"],
  ["videoLoop", "Loops", "loop"],
  ["videoPlayButton", "Play button", "playButton"],
  ["videoControls", "Shows the browser's controls", "controls"],
];

const WEB = /^https:\/\//i;

/**
 * A video layer's clip: uploaded, or pasted as an address; a poster picture
 * to show before it plays; how it fits its box; and how it plays.
 */
export function ConceptVideoFields({
  brandDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const id = useId();
  const playback = videoPlayback(element);
  const upload = async (chosen: File | undefined) => {
    if (!chosen) {
      return;
    }
    setProgress(0);
    try {
      const { url } = await uploadClip(chosen, setProgress);
      onChange({ videoUrl: url });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't upload the clip");
    } finally {
      setProgress(null);
    }
  };
  return (
    <ConceptGroup name="Video">
      <div className="row row--snug">
        <Button
          disabled={progress !== null}
          onClick={() => file.current?.click()}
          size="sm"
          type="button"
          variant="outline"
        >
          <Film size={14} />
          {progress === null
            ? `${element.videoUrl ? "Replace" : "Upload"} clip`
            : `Uploading ${progress}%`}
        </Button>
        {element.videoUrl ? (
          <Button
            onClick={() => onChange({ videoUrl: undefined })}
            size="sm"
            type="button"
            variant="ghost"
          >
            <X size={14} />
            Remove
          </Button>
        ) : null}
      </div>
      <input
        accept={VIDEO_UPLOAD_TYPES.join(",")}
        aria-label="Video file"
        hidden
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = "";
          void upload(chosen);
        }}
        ref={file}
        type="file"
      />
      <ConceptField label="Clip address">
        <Input
          aria-label="Clip address"
          onBlur={() => {
            if (draft !== null && (draft === "" || WEB.test(draft.trim()))) {
              onChange({ videoUrl: draft.trim() || undefined });
            }
            setDraft(null);
          }}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="https://…/clip.mp4"
          value={draft ?? element.videoUrl ?? ""}
        />
      </ConceptField>
      <div className="row row--snug">
        <Button
          onClick={() => setPicking(true)}
          size="sm"
          type="button"
          variant="outline"
        >
          {element.videoPoster ? "Change poster" : "Add a poster picture"}
        </Button>
        {element.videoPoster ? (
          <Button
            onClick={() => onChange({ videoPoster: undefined })}
            size="sm"
            type="button"
            variant="ghost"
          >
            Remove poster
          </Button>
        ) : null}
      </div>
      <ImagePickerDialog
        brandDoc={brandDoc}
        current={element.videoPoster}
        onClose={() => setPicking(false)}
        onPick={(videoPoster: string) => {
          onChange({ videoPoster });
          setPicking(false);
        }}
        open={picking}
        title="Choose a poster picture"
      />
      <ConceptField label="Fit">
        <ConceptSelect
          label="Video fit"
          onChange={(value) => onChange({ videoFit: value as ConceptImageFit })}
          options={FITS}
          value={element.videoFit ?? "cover"}
        />
      </ConceptField>
      <NumberField
        label="Corners (px)"
        max={200}
        onChange={(radius) => onChange({ radius })}
        value={element.radius}
      />
      {SWITCHES.map(([key, label, played]) => (
        <label
          className="review-concepts__check"
          htmlFor={`${id}-${key}`}
          key={key}
        >
          <Checkbox
            checked={playback[played]}
            // A clip that plays on its own stays muted: browsers insist.
            disabled={key === "videoMuted" && playback.autoplay}
            id={`${id}-${key}`}
            onChange={(e) => onChange({ [key]: e.target.checked })}
          />
          <span>{label}</span>
        </label>
      ))}
      {playback.playButton && !playback.controls ? (
        <ConceptField label="Play button words">
          <Input
            aria-label="Play button words"
            maxLength={40}
            onChange={(e) =>
              onChange({ videoPlayLabel: e.target.value || undefined })
            }
            placeholder={VIDEO_PLAY_LABEL}
            value={element.videoPlayLabel ?? ""}
          />
        </ConceptField>
      ) : null}
    </ConceptGroup>
  );
}
