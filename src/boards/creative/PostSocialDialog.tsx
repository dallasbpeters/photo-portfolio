import { ExternalLink, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  networkOf,
  type PinBoard,
  SOCIAL_NETWORKS,
  type SocialAccount,
  type SocialPost,
  sizesForNetwork,
} from "../../../config/socialPost";
import { Button } from "../../components/ui/button";
import { Checkbox } from "../../components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { socialPostsApi } from "../../services/socialPostService";
import type { BoardItem } from "../../types";
import { type PostChoice, type PostStep, usePostSocial } from "./usePostSocial";
import "./PostSocialDialog.css";

/**
 * Posts a design to the owner's linked accounts, now or at a time: each
 * network gets the design at its own size. The board's posts are listed
 * under it, with their state, a link to the live post, and Cancel while one
 * is still scheduled.
 */

const STATUS_WORD: Record<SocialPost["status"], string> = {
  cancelled: "Cancelled",
  error: "Failed",
  pending: "Sending",
  posted: "Posted",
  scheduled: "Scheduled",
};

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

/** The local time an hour from now, as a datetime-local field takes it. */
const anHourOn = (): string => {
  const at = new Date(Date.now() + 60 * 60 * 1000);
  at.setSeconds(0, 0);
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

const progressOf = (step: PostStep): string | null => {
  if (step.kind === "drawing") {
    return `Drawing size ${Math.min(step.done + 1, step.total)} of ${step.total}…`;
  }
  if (step.kind === "uploading") {
    return `Uploading ${step.done} of ${step.total}…`;
  }
  return step.kind === "sending" ? "Sending to the networks…" : null;
};

function PostRow({
  onCancel,
  post,
}: {
  onCancel: (id: string) => void;
  post: SocialPost;
}) {
  const label = networkOf(post.network)?.label ?? post.network;
  const time = post.scheduledFor ?? post.createdAt;
  return (
    <li className="post-social__sent" data-status={post.status}>
      <span className="post-social__sent-name">
        {label} · {STATUS_WORD[post.status]} · {when(time)}
      </span>
      {post.error ? (
        <span className="post-social__sent-error">{post.error}</span>
      ) : null}
      {post.postUrl ? (
        <Button
          onClick={() => window.open(post.postUrl ?? "", "_blank", "noopener")}
          size="xs"
          variant="ghost"
        >
          <ExternalLink aria-hidden /> Open
        </Button>
      ) : null}
      {post.status === "scheduled" ? (
        <Button
          onClick={() => onCancel(post.id)}
          size="xs"
          tone="danger"
          variant="ghost"
        >
          Cancel
        </Button>
      ) : null}
    </li>
  );
}

/** A Pinterest account's boards, read once the row shows. */
const usePinBoards = (boardId: string | undefined, account: SocialAccount) => {
  const [boards, setBoards] = useState<PinBoard[] | null>(null);
  const pins = account.network === "pinterest";
  useEffect(() => {
    if (!(pins && boardId)) {
      return;
    }
    let live = true;
    socialPostsApi
      .boards(boardId, account.id)
      .then((all) => live && setBoards(all))
      .catch((e: Error) => {
        if (live) {
          setBoards([]);
          toast.error(e.message);
        }
      });
    return () => {
      live = false;
    };
  }, [pins, boardId, account.id]);
  return pins ? boards : null;
};

function AccountRow({
  account,
  boardId,
  choice,
  onChange,
}: {
  account: SocialAccount;
  boardId: string | undefined;
  choice: PostChoice | undefined;
  onChange: (next: PostChoice | undefined) => void;
}) {
  const boards = usePinBoards(boardId, account);
  const network = networkOf(account.network);
  // A pin with no board yet goes on the first one.
  const firstBoard = boards?.[0]?.id;
  useEffect(() => {
    if (choice && firstBoard && !choice.boardId) {
      onChange({ ...choice, boardId: firstBoard });
    }
  }, [choice, firstBoard, onChange]);
  if (!network) {
    return null;
  }
  const sizes = sizesForNetwork(network);
  const id = `post-social-${account.id}`;
  const base = { accountId: account.id, network: network.id };
  return (
    <div className="post-social__account">
      <Checkbox
        checked={Boolean(choice)}
        id={id}
        onChange={() =>
          onChange(
            choice
              ? undefined
              : { ...base, boardId: firstBoard, sizeId: network.defaultSize }
          )
        }
      />
      <label htmlFor={id}>
        {network.label}
        <small>{account.name}</small>
      </label>
      <select
        aria-label={`${network.label} size`}
        className="post-social__size"
        disabled={!choice}
        onChange={(e) =>
          choice && onChange({ ...choice, sizeId: e.target.value })
        }
        value={choice?.sizeId ?? network.defaultSize}
      >
        {sizes.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label} {s.w}×{s.h}
          </option>
        ))}
      </select>
      {boards ? (
        <select
          aria-label="Pinterest board"
          className="post-social__size post-social__board"
          disabled={!choice || boards.length === 0}
          onChange={(e) =>
            choice && onChange({ ...choice, boardId: e.target.value })
          }
          value={choice?.boardId ?? firstBoard ?? ""}
        >
          {boards.length === 0 ? (
            <option value="">No boards: make one on Pinterest</option>
          ) : null}
          {boards.map((b) => (
            <option key={b.id} value={b.id}>
              Board: {b.name}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}

/** What to say when there is nothing to post to yet. */
function NotReady({ configured }: { configured: boolean }) {
  return configured ? (
    <p className="post-social__note">
      No accounts are connected yet. Connect them at{" "}
      <a href="https://zernio.com" rel="noopener" target="_blank">
        zernio.com
      </a>
      , then open this again.
    </p>
  ) : (
    <p className="post-social__note">
      Posting is not set up on this site. Add the Zernio API key as
      ZERNIO_API_KEY in the Vercel project, then deploy.
    </p>
  );
}

export function PostSocialDialog({
  boardId,
  frame,
  items,
  onClose,
}: {
  boardId: string | undefined;
  frame: BoardItem;
  items: BoardItem[];
  onClose: () => void;
}) {
  const { post, step } = usePostSocial({ boardId, frame, items });
  const [accounts, setAccounts] = useState<SocialAccount[] | null>(null);
  const [configured, setConfigured] = useState(true);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [chosen, setChosen] = useState<Record<string, PostChoice>>({});
  const [caption, setCaption] = useState("");
  const [later, setLater] = useState(false);
  const [at, setAt] = useState(anHourOn);
  const busy = step.kind !== "idle";

  useEffect(() => {
    if (!boardId) {
      return;
    }
    let live = true;
    socialPostsApi
      .accounts(boardId)
      .then((out) => {
        if (!live) {
          return;
        }
        setConfigured(out.configured);
        setAccounts(out.accounts);
        setChosen(
          Object.fromEntries(
            out.accounts.flatMap((a) => {
              const n = networkOf(a.network);
              return n
                ? [
                    [
                      a.id,
                      {
                        accountId: a.id,
                        network: n.id,
                        sizeId: n.defaultSize,
                      },
                    ],
                  ]
                : [];
            })
          )
        );
      })
      .catch((e: Error) => {
        if (live) {
          setAccounts([]);
          toast.error(e.message);
        }
      });
    socialPostsApi
      .list(boardId)
      .then((all) => live && setPosts(all))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [boardId]);

  const picked = Object.values(chosen);
  // A pin needs its board before it can be sent.
  const unready = picked.some((c) => c.network === "pinterest" && !c.boardId);
  // The tightest limit among the networks picked (X's 280, say).
  const limit = Math.min(
    ...picked.map(
      (c) => networkOf(c.network)?.captionMax ?? Number.POSITIVE_INFINITY
    )
  );
  const tooLong = Number.isFinite(limit) && caption.length > limit;

  const send = async () => {
    try {
      const sent = await post(
        picked,
        caption,
        later ? new Date(at).toISOString() : null
      );
      setPosts((all) => [...sent, ...all]);
      const failed = sent.filter((p) => p.status === "error").length;
      if (failed > 0) {
        toast.error(`${failed} of ${sent.length} didn't post`);
      } else {
        toast.success(later ? "Scheduled" : "Posted");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't post");
    }
  };

  const cancel = async (id: string) => {
    if (!boardId) {
      return;
    }
    try {
      const { post: done } = await socialPostsApi.cancel(boardId, id);
      setPosts((all) => all.map((p) => (p.id === id ? done : p)));
      toast.success("Cancelled");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't cancel it");
    }
  };

  const linked = (accounts ?? []).filter((a) => networkOf(a.network));
  const progress = progressOf(step);

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!(next || busy)) {
          onClose();
        }
      }}
      open
    >
      <DialogContent layout="form" size="lg">
        <DialogHeader>
          <DialogTitle>Post to your accounts</DialogTitle>
          <DialogDescription>
            This design goes to each account at the size that network shows
            best. Post it now, or pick a time.
          </DialogDescription>
        </DialogHeader>

        {accounts === null ? (
          <p className="post-social__note">Reading the linked accounts…</p>
        ) : null}
        {accounts !== null && linked.length === 0 ? (
          <NotReady configured={configured} />
        ) : null}

        {linked.length > 0 ? (
          <>
            <fieldset className="post-social__accounts">
              <legend>Accounts · {picked.length} picked</legend>
              {linked.map((account) => (
                <AccountRow
                  account={account}
                  boardId={boardId}
                  choice={chosen[account.id]}
                  key={account.id}
                  onChange={(next) =>
                    setChosen((now) => {
                      const { [account.id]: _gone, ...rest } = now;
                      return next ? { ...rest, [account.id]: next } : rest;
                    })
                  }
                />
              ))}
            </fieldset>
            <label className="post-social__field">
              <span>
                Caption
                <small data-over={tooLong || undefined}>
                  {caption.length}
                  {Number.isFinite(limit) ? ` / ${limit}` : ""}
                </small>
              </span>
              <textarea
                className="post-social__input"
                onChange={(e) => setCaption(e.target.value)}
                rows={4}
                value={caption}
              />
            </label>
            <div className="post-social__when">
              <Checkbox
                checked={later}
                id="post-social-later"
                onChange={() => setLater((v) => !v)}
              />
              <label htmlFor="post-social-later">Post later</label>
              {later ? (
                <input
                  aria-label="Time to post"
                  className="post-social__input post-social__time"
                  onChange={(e) => setAt(e.target.value)}
                  type="datetime-local"
                  value={at}
                />
              ) : null}
            </div>
            {progress ? (
              <p aria-live="polite" className="post-social__note">
                {progress}
              </p>
            ) : null}
          </>
        ) : null}

        {posts.length > 0 ? (
          <section className="post-social__posts">
            <h3>Posts from this board</h3>
            <ul>
              {posts.map((p) => (
                <PostRow
                  key={p.id}
                  onCancel={(id) => void cancel(id)}
                  post={p}
                />
              ))}
            </ul>
          </section>
        ) : null}

        <DialogFooter>
          <Button
            disabled={
              busy || picked.length === 0 || tooLong || unready || !boardId
            }
            onClick={() => void send()}
            size="sm"
            variant="default"
          >
            <Send aria-hidden /> {later ? "Schedule" : "Post now"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Every network this app can post to, for the hint under the button. */
export const POSTABLE = SOCIAL_NETWORKS.map((n) => n.label).join(", ");
