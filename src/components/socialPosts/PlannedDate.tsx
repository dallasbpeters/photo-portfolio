import { useState } from "react";
import { toast } from "sonner";
import type { GuidePost } from "../../../config/guideSocialPosts.js";
import { fromLocalInput, toLocalInput } from "./calendar/localTime";

/**
 * When the post is meant to go out: a plan, saved as soon as it's picked,
 * shown on the calendar on that day. Nothing is sent until Post is pressed;
 * "Later" starts from this time.
 */
export function PlannedDate({
  onChange,
  post,
}: {
  onChange: (next: GuidePost) => Promise<void>;
  post: GuidePost;
}) {
  const [value, setValue] = useState(() =>
    post.plannedFor ? toLocalInput(new Date(post.plannedFor)) : ""
  );
  const [busy, setBusy] = useState(false);
  const id = `planned-${post.frameId}-${post.platform}`;

  const save = async (next: string) => {
    const iso = fromLocalInput(next);
    if (iso === (post.plannedFor ?? null)) {
      return;
    }
    setBusy(true);
    try {
      await onChange({ ...post, plannedFor: iso ?? undefined });
      toast.success(
        iso ? "Date saved: it's on the calendar" : "Date taken off"
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the date");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="social-row__field">
      <label className="social-row__label" htmlFor={id}>
        Date
      </label>
      <span className="social-row__date">
        <input
          className="social-row__text social-post__time"
          disabled={busy}
          id={id}
          onBlur={(e) => void save(e.target.value)}
          onChange={(e) => setValue(e.target.value)}
          type="datetime-local"
          value={value}
        />
        {value ? (
          <button
            className="social-row__clear"
            disabled={busy}
            onClick={() => {
              setValue("");
              void save("");
            }}
            type="button"
          >
            Clear
          </button>
        ) : null}
      </span>
    </div>
  );
}
