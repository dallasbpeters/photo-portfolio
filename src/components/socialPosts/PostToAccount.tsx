import { ExternalLink, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import type { GuidePost } from "../../../config/guideSocialPosts.js";
import {
  GBP_PHOTO_KIND,
  networkForKind,
  type SocialPost,
} from "../../../config/socialPost";
import { renderFrameAt } from "../../boards/io/frameRender";
import { portfolioService } from "../../services/portfolioService";
import { kitSocialApi } from "../../services/socialPostService";
import type { BoardItem } from "../../types";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { toLocalInput } from "./calendar/localTime";
import { ProfileImage } from "./ProfileImage";
import { postVideoBlob } from "./postVideoBlob";
import { AccountsNotReady, useKitSocial } from "./SocialAccounts";
import {
  type TikTokDraft,
  TikTokOptions,
  tiktokDraft,
  tiktokReady,
} from "./TikTokOptions";

/**
 * A post's own posting, in its row on the Social posts page: the kit's
 * account to send it to, now or at a time, and what became of each time it
 * was sent. The picture is the frame as it is now, drawn at its own size;
 * the caption is the row's saved caption.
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

/**
 * What a video post sends, in words, beside its Post button: its shots'
 * clips, or (with none made) its picture moving slowly, which reads as a
 * still. Said before it goes, not found out on the network after.
 */
export const videoWord = (post: GuidePost): string => {
  const shots = post.shots ?? [];
  const clips = shots.filter((shot) => shot.clip).length;
  if (clips === 0) {
    return shots.length > 0
      ? "Goes out as the picture with a slow zoom: no shot has its clip made yet. Make the clips under Shots first."
      : "Goes out as the picture with a slow zoom. Add shots and make their clips for real video.";
  }
  const left = shots.length - clips;
  const made = `Goes out as video: ${clips} ${clips === 1 ? "clip" : "clips"} with the words on top`;
  return left > 0
    ? `${made}. ${left} ${left === 1 ? "shot has" : "shots have"} no clip yet and ${left === 1 ? "is" : "are"} left out.`
    : `${made}.`;
};

function VideoNote({ post, video }: { post: GuidePost; video: boolean }) {
  return video ? <p className="social-post__note">{videoWord(post)}</p> : null;
}

/** A date planned for the post and still ahead: where "Later" starts. */
const plannedStart = (post: GuidePost): string | null =>
  post.plannedFor && Date.parse(post.plannedFor) > Date.now() + 60_000
    ? toLocalInput(new Date(post.plannedFor))
    : null;

/** The kit's posts, shared by every row. */
export const useKitPosts = (kitId: string) =>
  useSWR(["kit-posts", kitId], () => kitSocialApi.posts(kitId));

/** The boards a Pinterest account can pin to, once one is picked. */
const usePinBoards = (kitId: string, accountId: string | null) =>
  useSWR(accountId ? ["pin-boards", kitId, accountId] : null, () =>
    kitSocialApi.boards(kitId, accountId as string)
  );

/** The frame drawn at its own size, in the public store Zernio fetches from. */
export const uploadFrame = async (
  frame: BoardItem,
  items: BoardItem[],
  name: string
): Promise<string> => {
  const png = await renderFrameAt(frame, items, 1);
  const { url } = await portfolioService.uploadImageFile(
    new File([png], `${name}.png`, { type: "image/png" }),
    undefined,
    "boards/packs"
  );
  return url;
};

/**
 * A video post's MP4 (its frame, words and all, moving, with its track),
 * made in the browser and put in the public store Zernio fetches from.
 */
const uploadVideo = async (
  frame: BoardItem,
  items: BoardItem[],
  post: GuidePost,
  say: (step: string) => void
): Promise<string> => {
  say("Making the video…");
  const mp4 = await postVideoBlob(frame, items, post, (share) =>
    say(`Making the video… ${Math.round(share * 100)}%`)
  );
  // The clip uploader, not the picture one: that refuses an MP4.
  say("Uploading the video…");
  const { uploadClip } = await import("../../boards/io/uploadClip");
  const { url } = await uploadClip(
    new File([mp4], `${post.platform}.mp4`, { type: "video/mp4" }),
    (percent) => say(`Uploading the video… ${percent}%`),
    "boards/packs"
  );
  return url;
};

/** Draw the frame, put it in the public store, then post or schedule it. */
const uploadAndPost = async ({
  accountId,
  at,
  caption,
  frame,
  items,
  kitId,
  pinBoardId,
  post,
  say,
  tiktok,
  video,
}: {
  accountId: string;
  /** A datetime-local value, or null to post now. */
  at: string | null;
  caption: string;
  frame: BoardItem;
  items: BoardItem[];
  kitId: string;
  pinBoardId: string | undefined;
  post: GuidePost;
  /** Where it has got to, for the button and the message. */
  say: (step: string) => void;
  tiktok?: TikTokDraft;
  /** The network takes a video: the MP4, not the picture. */
  video: boolean;
}): Promise<SocialPost> => {
  const url = video
    ? await uploadVideo(frame, items, post, say)
    : await uploadFrame(frame, items, post.platform);
  say("Sending…");
  return kitSocialApi.post(kitId, {
    accountId,
    boardId: post.boardId,
    caption,
    frameId: post.frameId,
    imageUrl: url,
    kind: post.platform,
    pinBoardId,
    scheduledFor: at ? new Date(at).toISOString() : null,
    ...(tiktok && { tiktok }),
  });
};

/** What a post still lacks before it can go, in words, or null. */
const missingPart = (
  frame: BoardItem | undefined,
  accountId: string | undefined,
  label: string
): string | null => {
  if (!frame) {
    return "The post's frame hasn't loaded yet. Try again in a moment.";
  }
  return accountId ? null : `No ${label} account is picked.`;
};

/** How a finished post went, in words. */
const doneWords = (made: SocialPost, label: string, later: boolean) => {
  if (made.status === "pending") {
    return `Sent to ${label}. It can take a few minutes to appear; its status is below.`;
  }
  return later ? "Scheduled" : `Posted to ${label}`;
};

/**
 * Posts, with one message that follows it along (each step, the upload's
 * percent) and then says how it ended: a video post takes minutes, and a
 * button alone looked like nothing was happening. Null when it failed.
 */
const postWithNote = async (
  label: string,
  later: boolean,
  given: Omit<Parameters<typeof uploadAndPost>[0], "accountId" | "frame"> & {
    accountId: string | undefined;
    frame: BoardItem | undefined;
  }
): Promise<SocialPost | null> => {
  const { accountId, frame } = given;
  const missing = missingPart(frame, accountId, label);
  if (missing || !frame || !accountId) {
    toast.error(missing ?? "It can't be posted yet.");
    return null;
  }
  const args = { ...given, accountId, frame };
  const note = toast.loading(`Posting to ${label}. Keep this page open.`);
  const say = (next: string) => {
    args.say(next);
    toast.loading(`${next} Keep this page open.`, { id: note });
  };
  try {
    const made = await uploadAndPost({ ...args, say });
    if (made.status === "error") {
      toast.error(made.error ?? "It didn't post", { id: note });
    } else {
      toast.success(doneWords(made, label, later), { id: note });
    }
    return made;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't post", {
      id: note,
    });
    return null;
  }
};

/** The post button's word for where the post is. */
const postButtonWord = (
  step: string | null,
  busy: boolean,
  later: boolean
): string => {
  if (step) {
    return step;
  }
  if (busy) {
    return "Posting…";
  }
  return later ? "Schedule" : "Post now";
};

/** Why the post can't be sent yet, or null when it can. */
const blockedReason = (
  unsaved: boolean,
  tooLong: boolean,
  label: string,
  captionMax: number
): string | null => {
  if (unsaved) {
    return "Save first: unsaved changes would not be posted.";
  }
  if (tooLong) {
    return `The caption is longer than ${label} allows (${captionMax}).`;
  }
  return null;
};

/** Why it can't be sent: the post's own reason, then TikTok's choices. */
const sendBlocked = (
  reason: string | null,
  tiktok: TikTokDraft | null
): string | null => {
  if (reason) {
    return reason;
  }
  return tiktok && !tiktokReady(tiktok)
    ? "Choose who can see it, and agree to TikTok's music terms."
    : null;
};

/** The Pinterest board a pin goes on. */
function PinBoardSelect({
  boards,
  onChange,
  value,
}: {
  boards: { id: string; name: string }[] | undefined;
  onChange: (id: string) => void;
  value: string;
}) {
  return (
    <span className="social-post__select">
      <Select
        items={(boards ?? []).map((b) => ({
          label: `Board: ${b.name}`,
          value: b.id,
        }))}
        onValueChange={(next) => {
          if (typeof next === "string") {
            onChange(next);
          }
        }}
        value={value || null}
      >
        <SelectTrigger
          aria-label="Pinterest board"
          disabled={!boards?.length}
          tone="inherit"
        >
          <SelectValue placeholder="No boards yet" />
        </SelectTrigger>
        <SelectContent>
          {boards?.map((b) => (
            <SelectItem key={b.id} value={b.id}>
              Board: {b.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </span>
  );
}

export function SentList({
  kitId,
  sent,
}: {
  kitId: string;
  sent: SocialPost[];
}) {
  const { mutate } = useKitPosts(kitId);
  const cancel = async (id: string) => {
    try {
      const done = await kitSocialApi.cancel(kitId, id);
      await mutate((all) => all?.map((p) => (p.id === id ? done : p)), {
        revalidate: false,
      });
      toast.success("Cancelled");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't cancel it");
    }
  };
  return (
    <ul className="social-post__sent">
      {sent.map((p) => (
        <li data-status={p.status} key={p.id}>
          <span>
            {p.byHand ? "Set by hand" : STATUS_WORD[p.status]}
            {p.kind === GBP_PHOTO_KIND ? ` · ${p.caption}` : ""} ·{" "}
            {when(p.scheduledFor ?? p.createdAt)}
          </span>
          {p.error ? (
            <span className="social-post__error">{p.error}</span>
          ) : null}
          {p.postUrl ? (
            <a href={p.postUrl} rel="noopener" target="_blank">
              <ExternalLink aria-hidden size={12} /> Open
            </a>
          ) : null}
          {p.status === "scheduled" ? (
            <Button
              onClick={() => void cancel(p.id)}
              size="xs"
              tone="danger"
              variant="ghost"
            >
              Cancel
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function PostToAccount({
  frame,
  items,
  kitId,
  post,
  unsaved,
}: {
  frame: BoardItem | undefined;
  items: BoardItem[];
  kitId: string;
  post: GuidePost;
  /** The row has changes not saved yet: they would not be posted. */
  unsaved: boolean;
}) {
  const network = networkForKind(post.platform);
  const { data: social } = useKitSocial(kitId);
  const { data: posts, mutate } = useKitPosts(kitId);
  const accounts = (social?.accounts ?? []).filter(
    (a) => a.network === network?.id
  );
  const [accountId, setAccountId] = useState<string | null>(null);
  const account = accounts.find((a) => a.id === accountId) ?? accounts[0];
  const pins = network?.id === "pinterest";
  const { data: boards } = usePinBoards(
    kitId,
    pins ? (account?.id ?? null) : null
  );
  const [pinBoard, setPinBoard] = useState("");
  const planned = plannedStart(post);
  const [later, setLater] = useState(Boolean(planned));
  const [at, setAt] = useState(() => planned ?? anHourOn());
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const [tiktok, setTiktok] = useState(() =>
    tiktokDraft(Boolean(post.shots?.some((shot) => shot.clip)))
  );
  useEffect(() => {
    if (boards?.[0] && !boards.some((b) => b.id === pinBoard)) {
      setPinBoard(boards[0].id);
    }
  }, [boards, pinBoard]);

  if (!network) {
    return (
      <ProfileImage frame={frame} items={items} kitId={kitId} post={post} />
    );
  }
  if (!social?.configured) {
    return <AccountsNotReady kitId={kitId} />;
  }
  const sent = (posts ?? []).filter(
    (p) => p.frameId === post.frameId && p.kind === post.platform
  );
  const caption = post.caption ?? "";
  const tooLong = caption.length > network.captionMax;
  const isTikTok = network.id === "tiktok";

  const send = async () => {
    setBusy(true);
    try {
      const made = await postWithNote(network.label, later, {
        accountId: account?.id,
        at: later ? at : null,
        caption,
        frame,
        items,
        kitId,
        pinBoardId: pins ? pinBoard : undefined,
        post,
        say: setStep,
        tiktok: isTikTok ? tiktok : undefined,
        video: network.video === true,
      });
      if (made) {
        await mutate((all) => [made, ...(all ?? [])], { revalidate: false });
      }
    } finally {
      setBusy(false);
      setStep(null);
    }
  };

  if (accounts.length === 0) {
    return (
      <div className="social-post">
        <p className="social-post__note">
          No {network.label} account is connected. Connect one under Accounts at
          the top, or send the client the link there.
        </p>
        {sent.length > 0 ? <SentList kitId={kitId} sent={sent} /> : null}
      </div>
    );
  }

  const laterId = `post-later-${post.frameId}-${post.platform}`;
  const reason = sendBlocked(
    blockedReason(unsaved, tooLong, network.label, network.captionMax),
    isTikTok ? tiktok : null
  );
  return (
    <div className="social-post">
      <span className="social-row__label">Post to {network.label}</span>
      <div className="social-post__controls">
        <span className="social-post__select">
          <Select
            items={accounts.map((a) => ({ label: a.name, value: a.id }))}
            onValueChange={(next) => {
              if (typeof next === "string") {
                setAccountId(next);
              }
            }}
            value={account?.id ?? null}
          >
            <SelectTrigger
              aria-label={`${network.label} account`}
              tone="inherit"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {accounts.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </span>
        {pins ? (
          <PinBoardSelect
            boards={boards}
            onChange={setPinBoard}
            value={pinBoard}
          />
        ) : null}
        <span className="social-post__later">
          <Checkbox
            checked={later}
            id={laterId}
            onChange={() => setLater((v) => !v)}
          />
          <label htmlFor={laterId}>Later</label>
        </span>
        {later ? (
          <input
            aria-label="Time to post"
            className="social-row__text social-post__time"
            onChange={(e) => setAt(e.target.value)}
            type="datetime-local"
            value={at}
          />
        ) : null}
        {isTikTok ? (
          <TikTokOptions draft={tiktok} id={laterId} onChange={setTiktok} />
        ) : null}
        <Button
          disabled={busy || !frame || Boolean(reason) || (pins && !pinBoard)}
          onClick={() => void send()}
          size="sm"
          variant="default"
        >
          <Send aria-hidden size={14} />
          {postButtonWord(step, busy, later)}
        </Button>
      </div>
      <VideoNote post={post} video={network.video === true} />
      {reason ? <p className="social-post__note">{reason}</p> : null}
      {sent.length > 0 ? <SentList kitId={kitId} sent={sent} /> : null}
    </div>
  );
}
