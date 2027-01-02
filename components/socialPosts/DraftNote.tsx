import { useState } from "react";
import { toast } from "sonner";
import type { GuidePost } from "../../config/guideSocialPosts";
import { Button } from "../ui/button";

/**
 * On a draft, which only the owner sees: that it is one, and the press that
 * ends it. Posting to an account doesn't: what goes out on a network and what
 * a brand guide shows are two decisions.
 */
export function DraftNote({
  onChange,
  post,
}: {
  onChange: (next: GuidePost) => Promise<void>;
  post: GuidePost;
}) {
  const [busy, setBusy] = useState(false);
  if (!post.draft) {
    return null;
  }
  const show = async () => {
    setBusy(true);
    try {
      await onChange({ ...post, draft: undefined });
      toast.success("It shows on the brand guide and the client's page now");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't change the post");
      setBusy(false);
    }
  };
  return (
    <div className="social-row__draft">
      <p>
        <strong>Draft.</strong> Only you see it. It isn't on the brand guide or
        the client's page.
      </p>
      <Button
        disabled={busy}
        onClick={() => void show()}
        size="sm"
        variant="outline"
      >
        Show it there
      </Button>
    </div>
  );
}
