import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";
import type { KitSound } from "../../../config/kitSound.js";
import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

/**
 * A video post's sound track: one of its brand kit's tracks (licensed for
 * the brand), or none, with a button to hear it. The video is made with it.
 */

const NONE = "none";

export function SoundPicker({
  onChange,
  sounds,
  value,
}: {
  onChange: (url: string | undefined) => void;
  sounds: readonly KitSound[];
  value: string | undefined;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const chosen = sounds.find((s) => s.url === value);
  const items = [
    { label: "No sound", value: NONE },
    ...sounds.map((s) => ({ label: s.label, value: s.url })),
  ];

  /** A new track, or none, stops the one playing. */
  const pick = (url: string | undefined) => {
    audio.current?.pause();
    setPlaying(false);
    onChange(url);
  };

  if (sounds.length === 0) {
    return (
      <div className="social-row__field">
        <span className="social-row__label">Sound track</span>
        <p className="social-row__hint">
          No tracks in this brand kit yet. They're added on the kit's Sounds.
        </p>
      </div>
    );
  }

  const toggle = () => {
    const el = audio.current;
    if (!el) {
      return;
    }
    if (el.paused) {
      el.play().then(
        () => setPlaying(true),
        () => setPlaying(false)
      );
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  return (
    <div className="social-row__field">
      <span className="social-row__label">Sound track</span>
      <div className="social-row__sound">
        <Select
          items={items}
          onValueChange={(next) =>
            pick(next && next !== NONE ? next : undefined)
          }
          value={chosen ? chosen.url : NONE}
        >
          <SelectTrigger aria-label="Sound track" tone="board">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {chosen ? (
          <Button
            aria-label={
              playing ? `Pause ${chosen.label}` : `Play ${chosen.label}`
            }
            onClick={toggle}
            size="sm"
            variant="outline"
          >
            {playing ? (
              <Pause aria-hidden size={14} />
            ) : (
              <Play aria-hidden size={14} />
            )}
          </Button>
        ) : null}
      </div>
      {chosen ? (
        <audio
          onEnded={() => setPlaying(false)}
          preload="none"
          ref={audio}
          src={chosen.url}
        >
          <track kind="captions" />
        </audio>
      ) : null}
    </div>
  );
}
