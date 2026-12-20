import { AlertTriangle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { ShotProgress } from "./useShotClip";

/**
 * Where a shot's clip is, in words, with the time it has taken: a clip
 * runs for minutes, and a button that only greys out looks broken. A
 * failure stays here, in words, until the shot is tried again.
 */

const WORDS: Record<ShotProgress["step"], string> = {
  drawing: "Drawing the picture",
  making: "The model is making the clip (usually 1–5 minutes)",
  queued: "Waiting in the model's queue",
  saving: "Saving the clip",
  sending: "Sending it to the model",
};

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const ordinal = (n: number) => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) {
    return `${n}th`;
  }
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
};

export function ShotStatus({
  error,
  progress,
}: {
  error: string | undefined;
  progress: ShotProgress | undefined;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!progress) {
      return;
    }
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [progress]);

  if (progress) {
    const place =
      progress.step === "queued" && progress.queue !== null
        ? `, ${ordinal(progress.queue + 1)} in line`
        : "";
    return (
      <p className="post-shot__status" role="status">
        <Loader2 aria-hidden className="post-shot__spin" size={14} />
        <span>
          {WORDS[progress.step]}
          {place} · {clock(now - progress.startedAt)}
        </span>
      </p>
    );
  }
  if (error) {
    return (
      <p className="post-shot__error" role="alert">
        <AlertTriangle aria-hidden size={14} />
        <span>{error}</span>
      </p>
    );
  }
  return null;
}
