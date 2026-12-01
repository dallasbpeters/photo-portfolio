import { useState } from "react";
import { toast } from "sonner";
import type { ReviewScreen } from "../../../config/review.js";
import { screenAuditPins } from "../../../config/reviewAudit.js";
import type { ScreenUpdate } from "./ReviewScreenEditor";
import { deepAudit } from "./useReviewAudit";

/**
 * The model's review of one screen: run after a capture or an upload, or from
 * "Review this screen". Its findings land as notes on that screen alone; the
 * review's summary, sections and other screens are left as they are.
 */
export function useScreenReview(onChange: ScreenUpdate) {
  const [reviewing, setReviewing] = useState(false);
  const review = async (screen: ReviewScreen) => {
    if (!screen.image) {
      return;
    }
    setReviewing(true);
    try {
      const { audit } = await deepAudit({
        brief: "",
        screens: [screen],
        title: screen.title || "Screen",
      });
      const pins = screenAuditPins(audit, screen.id);
      onChange((prev) => ({ ...prev, pins: [...prev.pins, ...pins] }));
      toast.success(
        pins.length === 0
          ? `Reviewed “${screen.title || "the screen"}”: nothing to add.`
          : `Reviewed “${screen.title || "the screen"}”: ${pins.length} ${pins.length === 1 ? "note" : "notes"} added.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `Couldn't review the screen: ${err.message}`
          : "Couldn't review the screen"
      );
    } finally {
      setReviewing(false);
    }
  };
  return { review, reviewing };
}
