import { Link2, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  cleanKitSounds,
  type KitSound,
  MAX_SOUNDS,
} from "../../../config/kitSound.js";
import { AUDIO_ACCEPT } from "../../../config/uploads.js";
import { KitFolderButton } from "../../boards/brand/kitSync/KitFolderButton";
import { uploadSound } from "../../boards/io/uploadSound";
import { Button } from "../ui/button";

const EXTENSION = /\.[^.]+$/;

/**
 * The kit's sound tracks: music licensed for this brand, which its clients
 * pick from for their TikTok and Instagram Story videos. Added by upload, by
 * address, or by dropping the file into the kit's Sounds folder on the Mac.
 */
export function BrandKitSounds({
  doc,
  kitId,
  kitName,
  onChange,
}: {
  doc: BrandKitDoc;
  kitId: string;
  kitName: string;
  onChange: (next: BrandKitDoc) => void;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const [address, setAddress] = useState("");
  const input = useRef<HTMLInputElement>(null);
  // Uploads can outlast other edits; save onto the latest document.
  const latest = useRef(doc);
  latest.current = doc;
  const sounds = doc.sounds ?? [];
  const full = sounds.length >= MAX_SOUNDS;

  const keep = (next: KitSound[]) =>
    onChange({ ...latest.current, sounds: cleanKitSounds(next) });

  const change = (i: number, patch: Partial<KitSound>) =>
    keep(sounds.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const upload = async (files: File[]) => {
    for (const file of files) {
      if ((latest.current.sounds ?? []).length >= MAX_SOUNDS) {
        toast.error(`A kit holds ${MAX_SOUNDS} tracks at most.`);
        return;
      }
      setProgress(0);
      try {
        // biome-ignore lint/performance/noAwaitInLoops: one upload at a time.
        const { url } = await uploadSound(file, kitId, setProgress);
        keep([
          ...(latest.current.sounds ?? []),
          {
            credit: "",
            label: file.name.replace(EXTENSION, "").slice(0, 80),
            url,
          },
        ]);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't upload it");
      } finally {
        setProgress(null);
      }
    }
  };

  const addAddress = () => {
    const url = address.trim();
    const label = decodeURIComponent(url.split("/").pop() ?? "")
      .replace(EXTENSION, "")
      .slice(0, 80);
    const before = sounds.length;
    const next = cleanKitSounds([...sounds, { credit: "", label, url }]);
    if (next.length === before) {
      toast.error("Paste a web address (https://…) to an MP3, M4A or WAV.");
      return;
    }
    onChange({ ...latest.current, sounds: next });
    setAddress("");
  };

  return (
    <div className="stack stack--tight">
      <p className="brand-kit__hint">
        Music licensed for this brand. Clients pick from these for their TikTok
        and Instagram Story videos, and only these. Note where each licence came
        from. Files dropped into the kit's Sounds folder on your Mac are added
        here too.
      </p>
      {sounds.map((sound, i) => (
        <div className="brand-kit__reference stack stack--snug" key={sound.url}>
          <audio
            aria-label={sound.label}
            className="brand-kit__sound"
            controls
            preload="none"
            src={sound.url}
          >
            <track kind="captions" />
          </audio>
          <div className="row row--snug">
            <input
              aria-label="Track name"
              className="admin-control brand-kit__reference-title"
              maxLength={80}
              onChange={(e) => change(i, { label: e.target.value })}
              placeholder="Name"
              value={sound.label}
            />
            <Button
              aria-label={`Remove ${sound.label}`}
              onClick={() => keep(sounds.filter((_, j) => j !== i))}
              type="button"
              variant="ghost"
            >
              <Trash2 size={14} />
            </Button>
          </div>
          <input
            aria-label="Licence"
            className="admin-control"
            maxLength={160}
            onChange={(e) => change(i, { credit: e.target.value })}
            placeholder="Licence: Envato Elements, licensed for this client"
            value={sound.credit}
          />
        </div>
      ))}
      <div className="row row--snug">
        <Button
          disabled={progress !== null || full}
          onClick={() => input.current?.click()}
          type="button"
          variant="ghost"
        >
          <Upload size={14} />
          {progress === null ? "Upload tracks" : `Uploading ${progress}%`}
        </Button>
        <KitFolderButton kitId={kitId} kitName={kitName} part="Sounds" />
      </div>
      <div className="row row--snug">
        <input
          aria-label="Track address"
          className="admin-control"
          disabled={full}
          onChange={(e) => setAddress(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addAddress();
            }
          }}
          placeholder="Or paste a track's address: https://…/track.mp3"
          type="url"
          value={address}
        />
        <Button
          disabled={!address.trim() || full}
          onClick={addAddress}
          type="button"
          variant="ghost"
        >
          <Link2 size={14} />
          Add
        </Button>
      </div>
      <input
        accept={AUDIO_ACCEPT}
        hidden
        multiple
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) {
            void upload(files);
          }
        }}
        ref={input}
        type="file"
      />
    </div>
  );
}
