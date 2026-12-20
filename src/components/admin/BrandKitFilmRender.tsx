import { Clapperboard } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { kitFilmOf } from "../../../config/kitFilms.js";
import { brandKitsApi } from "../../services/brandKitService";
import {
  type FilmRenderJob,
  filmRenderApi,
} from "../../services/filmRenderService";
import { Button } from "../ui/button";

/**
 * Renders the kit's brand film again, in the cloud, with the kits' current
 * logos (api/brand-kits/film-render.ts). For a kit with a film recipe
 * (config/kitFilms.ts). When the render is done the new film goes in the
 * kit, through the editor, and replaces the old one wherever it was used.
 *
 * The job is kept in this browser, so a reload goes on watching it.
 */

const EVERY_MS = 5000;
const STAGES: Record<string, string> = {
  "opening-browser": "Opening the browser",
  "render-progress": "Rendering",
  "selecting-composition": "Loading the film",
  starting: "Starting",
  uploading: "Uploading",
};

const jobKey = (kitId: string) => `kit-film-render:${kitId}`;

const readJob = (kitId: string): FilmRenderJob | null => {
  try {
    const raw = localStorage.getItem(jobKey(kitId));
    return raw ? (JSON.parse(raw) as FilmRenderJob) : null;
  } catch {
    return null;
  }
};

const keepJob = (kitId: string, job: FilmRenderJob | null) => {
  try {
    if (job) {
      localStorage.setItem(jobKey(kitId), JSON.stringify(job));
    } else {
      localStorage.removeItem(jobKey(kitId));
    }
  } catch {
    // Not kept: a reload stops watching, the render still finishes.
  }
};

export function BrandKitFilmRender({
  currentUrl,
  kitId,
  kitName,
  onDone,
}: {
  /** The film the kit has now, replaced everywhere by the new one. */
  currentUrl: string | null;
  kitId: string;
  kitName: string;
  onDone: (film: { label: string; url: string }) => void;
}) {
  const [job, setJob] = useState<FilmRenderJob | null>(() => readJob(kitId));
  const [status, setStatus] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  // Read when the render ends, not when it started.
  const current = useRef(currentUrl);
  current.current = currentUrl;
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!job) {
      return;
    }
    let live = true;
    const finish = (message: string | null) => {
      keepJob(kitId, null);
      setJob(null);
      setStatus(null);
      if (message) {
        toast.error(message);
      }
    };
    const land = async (url: string) => {
      finish(null);
      done.current({ label: job.label, url });
      const old = current.current;
      if (old && old !== url) {
        await brandKitsApi.replaceLogo(old, url).catch(() => undefined);
      }
      toast.success("The new film is in the kit.");
    };
    const follow = async (
      p: Awaited<ReturnType<typeof filmRenderApi.progress>>
    ) => {
      if (p.stage === "done" && "url" in p) {
        await land(p.url);
      } else if (p.stage === "error" && "message" in p) {
        finish(`The render failed: ${p.message}`);
      } else if (p.stage === "expired") {
        finish("The render ran out of time.");
      } else if ("overallProgress" in p) {
        const label = STAGES[p.stage] ?? "Working";
        setStatus(`${label} · ${Math.round(p.overallProgress * 100)}%`);
      }
    };
    const check = async () => {
      try {
        const p = await filmRenderApi.progress(job);
        if (live) {
          await follow(p);
        }
      } catch {
        // A missed check; the next one tries again.
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), EVERY_MS);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [job, kitId]);

  if (!kitFilmOf(kitName)) {
    return null;
  }

  const start = async () => {
    setStarting(true);
    setStatus("Setting up the machine…");
    try {
      const made = await filmRenderApi.start(kitId);
      keepJob(kitId, made);
      setJob(made);
    } catch (e) {
      setStatus(null);
      toast.error(e instanceof Error ? e.message : "The render couldn't start");
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="row row--snug">
      <Button
        disabled={starting || job !== null}
        onClick={() => void start()}
        type="button"
        variant="ghost"
      >
        <Clapperboard size={14} />
        {job || starting ? "Rendering…" : "Render film with current logos"}
      </Button>
      {status ? (
        <span aria-live="polite" className="brand-kit__hint">
          {status}
        </span>
      ) : null}
    </div>
  );
}
