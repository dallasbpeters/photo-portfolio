import { Sparkles, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import {
  MAX_SHOT_PROMPT,
  type PostShot,
  SHOT_SECONDS,
  type ShotSeconds,
} from "../../../../config/postShots.js";
import type { AiModel, BoardItem } from "../../../types";
import { Button } from "../../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { ShotStart } from "./ShotStart";
import { ShotStatus } from "./ShotStatus";
import type { ShotProgress } from "./useShotClip";
import { useWordsOverlay } from "./useWordsOverlay";

const AUTO = { id: "auto", label: "Default video model" };

const makeWord = (busy: boolean, made: boolean) => {
  if (busy) {
    return "Making the clip…";
  }
  return made ? "Make it again" : "Make the clip";
};

/**
 * One shot: the frame it starts from, what happens in it, which model makes
 * it and for how long, and the clip once made, played with the frame's
 * words over it as the video will show them.
 */
export function ShotCard({
  brandDoc,
  frames,
  index,
  items,
  models,
  onChange,
  onMake,
  onRemove,
  error,
  shot,
  status,
}: {
  /** Why its last clip failed, until it is tried again. */
  error: string | undefined;
  /** The kit's images, for a shot that starts from one. */
  brandDoc: BrandKitDoc | null;
  frames: BoardItem[];
  index: number;
  items: BoardItem[];
  models: AiModel[];
  onChange: (next: PostShot) => void;
  onMake: () => void;
  onRemove: () => void;
  shot: PostShot;
  /** Where its clip is, while one is being made. */
  status: ShotProgress | undefined;
}) {
  const [prompt, setPrompt] = useState(shot.prompt);
  useEffect(() => setPrompt(shot.prompt), [shot.prompt]);
  const frame = frames.find((f) => f.id === shot.frameId);
  const overlay = useWordsOverlay(frame, items);
  const choices = [AUTO, ...models];
  const modelItems = choices.map((m) => ({ label: m.label, value: m.id }));
  const secondItems = SHOT_SECONDS.map((s) => ({ label: `${s} s`, value: s }));
  const busy = status !== undefined;

  /** The prompt as typed, saved with whatever else changes. */
  const withPrompt = (next: Partial<PostShot>) =>
    onChange({ ...shot, prompt: prompt.trim(), ...next });

  return (
    <li className="post-shot">
      <div className="post-shot__view">
        {shot.clip ? (
          <>
            <video
              autoPlay
              className="post-shot__clip"
              loop
              muted
              playsInline
              src={shot.clip}
            >
              <track kind="captions" />
            </video>
            {overlay ? (
              <img
                alt=""
                className="post-shot__words"
                height={frame?.height}
                src={overlay}
                width={frame?.width}
              />
            ) : null}
          </>
        ) : (
          <>
            {shot.imageUrl ? (
              <img
                alt=""
                className="post-shot__clip"
                height={frame?.height}
                src={shot.imageUrl}
                width={frame?.width}
              />
            ) : null}
            {shot.imageUrl ? null : (
              <p className="post-shot__empty">
                {status ? "Working…" : "No clip yet"}
              </p>
            )}
          </>
        )}
      </div>
      <div className="post-shot__edit">
        <div className="post-shot__head">
          <span className="social-row__label">Shot {index + 1}</span>
          <Button
            aria-label={`Remove shot ${index + 1}`}
            disabled={busy}
            onClick={onRemove}
            size="sm"
            variant="ghost"
          >
            <Trash2 aria-hidden size={14} />
          </Button>
        </div>
        <ShotStart
          brandDoc={brandDoc}
          frames={frames}
          onChange={(next) => withPrompt(next)}
          shot={shot}
        />
        <label className="social-row__field">
          <span className="social-row__label">What happens</span>
          <textarea
            className="social-row__text"
            maxLength={MAX_SHOT_PROMPT}
            onBlur={() => {
              if (prompt.trim() !== shot.prompt) {
                withPrompt({});
              }
            }}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="The leaves unfurl and drift, light sweeps across, the camera pushes in slowly"
            rows={3}
            value={prompt}
          />
        </label>
        <div className="post-shot__row">
          <Select
            items={modelItems}
            onValueChange={(id) => id && withPrompt({ model: id })}
            value={shot.model}
          >
            <SelectTrigger aria-label="Video model" tone="board">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {modelItems.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={secondItems}
            onValueChange={(s) =>
              s && withPrompt({ duration: s as ShotSeconds })
            }
            value={shot.duration}
          >
            <SelectTrigger aria-label="Seconds" tone="board">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {secondItems.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          disabled={busy || !frame}
          onClick={() => {
            withPrompt({});
            onMake();
          }}
          size="sm"
          variant="outline"
        >
          <Sparkles aria-hidden size={14} />
          {makeWord(busy, Boolean(shot.clip))}
        </Button>
        <ShotStatus error={error} progress={status} />
      </div>
    </li>
  );
}
