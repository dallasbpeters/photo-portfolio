import { Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { newItemId } from "../../../config/proposal.js";
import type { ReviewScreen } from "../../../config/review.js";
import { type ReviewSummary, reviewsApi } from "../../services/reviewService";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";

/**
 * "Copy screens from…": picks screens out of another review (an app scan,
 * usually) and adds them, with their notes, to the end of this one. The
 * other review is only read.
 *
 * Copies get new ids, the screen's and each note's, so the two reviews never
 * share a note: decisions and comments are keyed by note id.
 */

export const copyScreen = (screen: ReviewScreen): ReviewScreen => ({
  ...screen,
  id: newItemId(),
  pins: screen.pins.map((pin) => ({ ...pin, id: newItemId() })),
});

/** An empty screen, for "Add screen". */
export const blankScreen = (): ReviewScreen => ({
  id: newItemId(),
  image: null,
  marks: [],
  note: "",
  pins: [],
  sourceUrl: "",
  title: "",
  viewport: "desktop",
});

export function CopyScreensDialog({
  currentSlug,
  onAdd,
}: {
  currentSlug: string;
  onAdd: (screens: ReviewScreen[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reviews, setReviews] = useState<ReviewSummary[]>([]);
  const [from, setFrom] = useState<string>("");
  const [screens, setScreens] = useState<ReviewScreen[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    reviewsApi
      .list()
      .then((all) => setReviews(all.filter((r) => r.slug !== currentSlug)))
      .catch((err: unknown) =>
        toast.error(
          err instanceof Error ? err.message : "Couldn't load reviews"
        )
      );
  }, [open, currentSlug]);

  const choose = async (slug: string) => {
    setFrom(slug);
    setScreens([]);
    setPicked(new Set());
    setLoading(true);
    try {
      const review = await reviewsApi.get(slug);
      setScreens(review.doc.screens);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't open it");
    } finally {
      setLoading(false);
    }
  };

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

  const add = () => {
    const chosen = screens.filter((s) => picked.has(s.id)).map(copyScreen);
    onAdd(chosen);
    toast.success(
      `Added ${chosen.length} screen${chosen.length === 1 ? "" : "s"} at the end`
    );
    setOpen(false);
    setFrom("");
    setScreens([]);
    setPicked(new Set());
  };

  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="ghost">
        <Copy size={14} /> Copy screens from…
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Copy screens from another review</DialogTitle>
            <DialogDescription>
              The screens you pick are added to the end of this review with
              their notes. The other review is not changed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {reviews.map((r) => (
              <Button
                aria-pressed={from === r.slug}
                key={r.slug}
                onClick={() => void choose(r.slug)}
                type="button"
                variant={from === r.slug ? "default" : "outline"}
              >
                {r.title} ({r.counts.screens})
              </Button>
            ))}
          </div>
          {loading ? <p className="text-sm text-white/60">Loading…</p> : null}
          {screens.length > 0 ? (
            <ul className="max-h-96 space-y-2 overflow-y-auto">
              {screens.map((s) => (
                <li key={s.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-md border border-white/10 p-2">
                    <input
                      checked={picked.has(s.id)}
                      onChange={() => toggle(s.id)}
                      type="checkbox"
                    />
                    {s.image ? (
                      <img
                        alt=""
                        className="h-12 w-20 rounded object-cover object-top"
                        height={48}
                        src={s.image.url}
                        width={80}
                      />
                    ) : null}
                    <span className="min-w-0 flex-1 text-sm">
                      {s.title || "Untitled screen"}
                      <span className="block truncate text-white/50 text-xs">
                        {s.viewport} · {s.pins.length} notes · {s.sourceUrl}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : null}
          <Button disabled={picked.size === 0} onClick={add} type="button">
            Add {picked.size || ""} screen{picked.size === 1 ? "" : "s"}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
