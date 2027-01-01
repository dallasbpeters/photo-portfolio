import { Clapperboard, Download, ExternalLink, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Link } from "@/lib/nextRouterCompat";
import { renderFrameAt } from "../../boards/io/frameRender";
import {
  GUIDE_PLATFORMS,
  type GuidePlatform,
  type GuidePost,
  isVideoPlatform,
  MAX_CAPTION,
  postKey,
} from "../../config/guideSocialPosts";
import type { KitSound } from "../../config/kitSound";
import { readPostBoard } from "../../services/socialPostService";
import { useConfirm } from "../admin/ConfirmProvider";
import {
  postTitle,
  postWidth,
  SocialPost,
} from "../brandGuide/GuideSocialPosts";
import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { DraftNote } from "./DraftNote";
import { MissingFrame } from "./MissingFrame";
import { PlannedDate } from "./PlannedDate";
import { PostToAccount } from "./PostToAccount";
import { frameWords, saveFrameWords } from "./socialPostEdits";
import { usePostVideo } from "./usePostVideo";
import { VideoFields } from "./VideoFields";

/**
 * One post in the Social posts manager: its preview as the platform shows
 * it, and everything a client changes about it beside it, the platform, the
 * caption and the words on the picture, saved with one button. The words
 * are saved onto the frame's own board, so the canvas, the guide and this
 * page all show the same post.
 */

const PLATFORMS = Object.entries(GUIDE_PLATFORMS).map(([value, label]) => ({
  label,
  value,
}));

const FILE_SAFE = /[^\w-]+/g;

const saveFile = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

export function SocialPostRow({
  kitId,
  onChange,
  onRemove,
  post,
  saveWords = (edits) => saveFrameWords(post.boardId, edits),
  sounds = [],
  taken = [],
}: {
  kitId: string;
  /** Saves the post as changed (platform, caption). */
  onChange: (next: GuidePost) => Promise<void>;
  /** Absent on the client's page: they can't remove posts or open boards. */
  onRemove?: () => Promise<void>;
  post: GuidePost;
  /** Saves new words onto the frame's layers. */
  saveWords?: (edits: ReadonlyMap<string, string>) => Promise<unknown>;
  /** The kit's sound tracks, for a video post to pick from. */
  sounds?: readonly KitSound[];
  /** Frames other posts on this board and platform already show. */
  taken?: readonly string[];
}) {
  const { confirm } = useConfirm();
  // The same key as the preview, so the board loads once.
  const { data: board, mutate } = useSWR(
    ["guide-social-board", post.boardId],
    () => readPostBoard(post.boardId),
    { refreshInterval: 5000 }
  );
  const items = board?.items ?? [];
  const frame = items.find((i) => i.id === post.frameId && i.kind === "frame");
  const words = frame ? frameWords(frame, items) : [];

  const [platform, setPlatform] = useState<GuidePlatform>(post.platform);
  const [caption, setCaption] = useState(post.caption ?? "");
  const [sound, setSound] = useState(post.sound);
  const [edits, setEdits] = useState<Map<string, string>>(new Map());
  const [busy, setBusy] = useState(false);
  // A save elsewhere (the canvas, another tab) shows here when nothing is typed.
  useEffect(() => {
    setPlatform(post.platform);
    setCaption(post.caption ?? "");
    setSound(post.sound);
  }, [post.platform, post.caption, post.sound]);

  const wordsChanged = [...edits].some(
    ([id, body]) => words.find((w) => w.id === id)?.body !== body
  );
  const isVideo = isVideoPlatform(platform);
  const soundChanged = isVideo && sound !== post.sound;
  const postChanged =
    platform !== post.platform ||
    caption.trim() !== (post.caption ?? "") ||
    soundChanged;
  const changed = postChanged || wordsChanged;
  const title = postTitle(GUIDE_PLATFORMS[post.platform], frame?.body);

  const save = async () => {
    setBusy(true);
    try {
      if (wordsChanged) {
        await saveWords(edits);
        setEdits(new Map());
        await mutate();
      }
      if (postChanged) {
        await onChange({
          ...post,
          caption: caption.trim(),
          platform,
          sound: isVideo ? sound : undefined,
        });
      }
      toast.success(
        post.draft
          ? "Saved. Still a draft, so only you see it"
          : "Saved: the guide and the board show it now"
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the post");
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    if (!frame) {
      return;
    }
    setBusy(true);
    try {
      const name = `${post.platform}-${frame.body ?? "post"}`
        .replace(FILE_SAFE, "-")
        .toLowerCase();
      saveFile(await renderFrameAt(frame, items, 1), `${name}.png`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't draw the picture");
    } finally {
      setBusy(false);
    }
  };

  const video = usePostVideo();
  const downloadVideo = async () => {
    if (!frame) {
      return;
    }
    // The track as picked, saved or not yet.
    const made = await video.make(frame, items, { ...post, sound });
    if (made) {
      const name = `${post.platform}-${frame.body ?? "post"}`
        .replace(FILE_SAFE, "-")
        .toLowerCase();
      saveFile(made, `${name}.mp4`);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      confirmLabel: "Remove",
      description: post.draft
        ? "It leaves this list. The frame stays on its board."
        : "It leaves the brand guide and this list. The frame stays on its board.",
      destructive: true,
      title: `Remove ${title}?`,
    });
    if (ok) {
      await onRemove?.();
    }
  };

  return (
    <article className="social-row" data-post-key={postKey(post)}>
      <div
        className="social-row__preview"
        style={{ width: postWidth(platform) }}
      >
        <SocialPost post={{ ...post, caption, platform }} />
      </div>
      <div className="social-row__edit">
        <h2 className="social-row__title">{title}</h2>
        {post.draft ? (
          <DraftNote onShow={() => onChange({ ...post, draft: undefined })} />
        ) : null}
        {board && !frame ? (
          <MissingFrame
            boardId={post.boardId}
            boardTitle={board.title}
            canOpenBoard={Boolean(onRemove)}
            items={items}
            kitId={kitId}
            lostFrameId={post.frameId}
            onReconnect={(frameId) => onChange({ ...post, frameId })}
            taken={taken}
            wires={board.wires ?? []}
          />
        ) : null}
        <div className="social-row__field">
          <span className="social-row__label">Platform</span>
          <Select
            items={PLATFORMS}
            onValueChange={(next) => next && setPlatform(next as GuidePlatform)}
            value={platform}
          >
            <SelectTrigger aria-label="Platform" tone="board">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLATFORMS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <PlannedDate onChange={onChange} post={post} />
        {isVideo ? (
          <VideoFields
            items={items}
            kitId={kitId}
            onChange={onChange}
            onSound={setSound}
            owner={Boolean(onRemove)}
            post={post}
            sound={sound}
            sounds={sounds}
          />
        ) : null}
        <label className="social-row__field">
          <span className="social-row__label">
            Caption
            <span className="social-row__count">
              {caption.length} / {MAX_CAPTION}
            </span>
          </span>
          <textarea
            className="social-row__text"
            maxLength={MAX_CAPTION}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="The words that go with the post"
            rows={4}
            value={caption}
          />
        </label>
        {words.length > 0 ? (
          <fieldset className="social-row__words">
            <legend className="social-row__label">Words on the picture</legend>
            {words.map((w, i) => (
              <textarea
                aria-label={`Words on the picture, line ${i + 1}`}
                className="social-row__text"
                key={w.id}
                onChange={(e) =>
                  setEdits((was) => new Map(was).set(w.id, e.target.value))
                }
                rows={Math.min(4, Math.max(1, Math.ceil(w.body.length / 48)))}
                value={edits.get(w.id) ?? w.body}
              />
            ))}
          </fieldset>
        ) : null}
        <div className="social-row__actions">
          <Button
            disabled={!changed || busy}
            onClick={() => void save()}
            size="sm"
            variant="default"
          >
            {busy ? "Saving…" : "Save"}
          </Button>
          <Button
            disabled={!frame || busy}
            onClick={() => void download()}
            size="sm"
            variant="outline"
          >
            <Download aria-hidden size={14} /> PNG
          </Button>
          {isVideo ? (
            <Button
              disabled={!frame || busy || video.progress !== null}
              onClick={() => void downloadVideo()}
              size="sm"
              variant="outline"
            >
              <Clapperboard aria-hidden size={14} />
              {video.progress === null
                ? "Video"
                : `Making video ${video.progress}%`}
            </Button>
          ) : null}
          {onRemove ? (
            <>
              <Button
                nativeButton={false}
                render={<Link to={`/admin/boards/${post.boardId}`} />}
                size="sm"
                variant="outline"
              >
                <ExternalLink aria-hidden size={14} /> Board
              </Button>
              <Button
                aria-label={`Remove ${title}`}
                disabled={busy}
                onClick={() => void remove()}
                size="sm"
                variant="ghost"
              >
                <Trash2 aria-hidden size={14} />
              </Button>
            </>
          ) : null}
        </div>
        <PostToAccount
          frame={frame}
          items={items}
          kitId={kitId}
          post={post}
          unsaved={changed}
        />
      </div>
    </article>
  );
}
