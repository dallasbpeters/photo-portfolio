import { Check, Download, ExternalLink, ImageUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { GuidePost } from "../../../config/guideSocialPosts.js";
import {
  GBP_CATEGORIES,
  GBP_PHOTO_KIND,
  type GbpCategory,
  handStepFor,
  type SocialPost,
} from "../../../config/socialPost";
import { renderFrameAt } from "../../boards/io/frameRender";
import { kitSocialApi } from "../../services/socialPostService";
import type { BoardItem } from "../../types";
import { Button } from "../ui/button";
import { OptionSelect } from "../ui/option-select";
import { SentList, uploadFrame, useKitPosts } from "./PostToAccount";
import { AccountsNotReady, useKitSocial } from "./SocialAccounts";

/**
 * A row that is a profile picture, not a post (PostToAccount.tsx sends the
 * posts). A Google Business profile picture is sent to Google as the cover,
 * the profile picture or the logo. A LinkedIn banner, a Facebook cover and
 * the like can't be set by any app, so the row gives the PNG at the right
 * size, the page where it goes and what to click there, and a way to note
 * that it was done.
 */

const FILE_SAFE = /[^\w-]+/g;

const download = async (frame: BoardItem, items: BoardItem[], name: string) => {
  const blob = await renderFrameAt(frame, items, 1);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.replace(FILE_SAFE, "-").toLowerCase()}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

/** This row's history: what was sent or done for its frame and kind. */
const useSent = (kitId: string, post: GuidePost) => {
  const { data: posts, mutate } = useKitPosts(kitId);
  const sent = (posts ?? []).filter(
    (p) => p.frameId === post.frameId && p.kind === post.platform
  );
  const add = (made: SocialPost) =>
    mutate((all) => [made, ...(all ?? [])], { revalidate: false });
  return { add, sent };
};

function GbpPhoto({
  frame,
  items,
  kitId,
  post,
}: {
  frame: BoardItem | undefined;
  items: BoardItem[];
  kitId: string;
  post: GuidePost;
}) {
  const { data: social } = useKitSocial(kitId);
  const { add, sent } = useSent(kitId, post);
  const accounts = (social?.accounts ?? []).filter(
    (a) => a.network === "googlebusiness"
  );
  const [accountId, setAccountId] = useState<string | null>(null);
  const account = accounts.find((a) => a.id === accountId) ?? accounts[0];
  const [category, setCategory] = useState<GbpCategory>("COVER");
  const [busy, setBusy] = useState(false);

  if (!social?.configured) {
    return <AccountsNotReady kitId={kitId} />;
  }
  if (!account) {
    return (
      <div className="social-post">
        <p className="social-post__note">
          No Google Business account is connected. Connect one under Accounts at
          the top, or send the client the link there.
        </p>
        {sent.length > 0 ? <SentList kitId={kitId} sent={sent} /> : null}
      </div>
    );
  }

  const send = async () => {
    if (!frame) {
      return;
    }
    setBusy(true);
    try {
      const made = await kitSocialApi.photo(kitId, {
        accountId: account.id,
        boardId: post.boardId,
        category,
        frameId: post.frameId,
        imageUrl: await uploadFrame(frame, items, post.platform),
      });
      await add(made);
      if (made.status === "error") {
        toast.error(made.error ?? "Google didn't take it");
      } else {
        toast.success("Sent to Google Business");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send it");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="social-post">
      <span className="social-row__label">Google Business photo</span>
      <div className="social-post__controls">
        {accounts.length > 1 ? (
          <span className="social-post__select">
            <OptionSelect
              aria-label="Google Business account"
              onValueChange={setAccountId}
              options={accounts.map((a) => ({ label: a.name, value: a.id }))}
              tone="inherit"
              value={account.id}
            />
          </span>
        ) : null}
        <span className="social-post__select">
          <OptionSelect
            aria-label="Set as"
            onValueChange={(next) => setCategory(next as GbpCategory)}
            options={GBP_CATEGORIES.map((c) => ({
              label: `Set as ${c.label.toLowerCase()}`,
              value: c.id,
            }))}
            tone="inherit"
            value={category}
          />
        </span>
        <Button
          disabled={busy || !frame}
          onClick={() => void send()}
          size="sm"
          variant="default"
        >
          <ImageUp aria-hidden size={14} />
          {busy ? "Sending…" : "Send to Google"}
        </Button>
      </div>
      {sent.length > 0 ? <SentList kitId={kitId} sent={sent} /> : null}
    </div>
  );
}

function HandSteps({
  frame,
  items,
  kitId,
  post,
}: {
  frame: BoardItem | undefined;
  items: BoardItem[];
  kitId: string;
  post: GuidePost;
}) {
  const step = handStepFor(post.platform);
  const { add, sent } = useSent(kitId, post);
  const [busy, setBusy] = useState(false);
  if (!step) {
    return (
      <p className="social-post__note">
        No app can post this kind of picture to its network. Download it with
        the PNG button above and add it there by hand.
      </p>
    );
  }
  const where = step.label;

  const save = async () => {
    if (!frame) {
      return;
    }
    try {
      await download(frame, items, `${post.platform}-${frame.body ?? "image"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't draw it");
    }
  };

  const done = async () => {
    setBusy(true);
    try {
      await add(
        await kitSocialApi.handDone(kitId, {
          boardId: post.boardId,
          frameId: post.frameId,
          kind: post.platform,
        })
      );
      toast.success("Marked as done");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't mark it done");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="social-post">
      <span className="social-row__label">Set by hand on {where}</span>
      <p className="social-post__note">
        This one is done on {where} itself, not from here. {step.steps}
      </p>
      <div className="social-post__controls">
        <Button
          disabled={!frame}
          onClick={() => void save()}
          size="sm"
          variant="outline"
        >
          <Download aria-hidden size={14} /> 1. Download PNG
        </Button>
        <Button
          onClick={() => window.open(step.href, "_blank", "noopener")}
          size="sm"
          variant="outline"
        >
          <ExternalLink aria-hidden size={14} /> 2. Open {where}
        </Button>
        <Button
          disabled={busy}
          onClick={() => void done()}
          size="sm"
          variant="default"
        >
          <Check aria-hidden size={14} /> 3. Mark as done
        </Button>
      </div>
      {sent.length > 0 ? <SentList kitId={kitId} sent={sent} /> : null}
    </div>
  );
}

/** A profile picture's row: sent to Google, or set by hand elsewhere. */
export function ProfileImage(props: {
  frame: BoardItem | undefined;
  items: BoardItem[];
  kitId: string;
  post: GuidePost;
}) {
  return props.post.platform === GBP_PHOTO_KIND ? (
    <GbpPhoto {...props} />
  ) : (
    <HandSteps {...props} />
  );
}
