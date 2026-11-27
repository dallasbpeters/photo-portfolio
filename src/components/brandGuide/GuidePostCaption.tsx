import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import {
  type GuidePost,
  MAX_CAPTION,
  postKey,
} from "../../../config/guideSocialPosts.js";
import { PlainTextEditor } from "../../boards/PlainTextEditor";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import { Button } from "../ui/button";

/**
 * A brand guide post's words: typed here, kept on the brand kit with the
 * post, and shown in the mock-up as its caption (or its title on YouTube
 * and Pinterest). Empty, the post uses the headline in its graphic.
 */

const SAVE_AFTER_MS = 700;
const TITLED = new Set(["youtube-video", "pinterest-pin"]);

const saveCaption = async (kit: BrandKit, post: GuidePost, words: string) => {
  const fresh = await brandKitsApi.get(kit.id);
  const key = postKey(post);
  const caption = words.trim().slice(0, MAX_CAPTION);
  const next = { ...post, caption: caption || undefined };
  const own = fresh.doc.socialPosts;
  // A post the kit takes from its parent becomes its own once it has words.
  const socialPosts = own.some((p) => postKey(p) === key)
    ? own.map((p) => (postKey(p) === key ? next : p))
    : [...own, next];
  return brandKitsApi.save(kit.id, { ...fresh.doc, socialPosts });
};

export function GuidePostCaption({
  headline,
  kit,
  onWords,
  post,
}: {
  /** The headline in the post's graphic, used while nothing is typed. */
  headline: string;
  kit: BrandKit;
  /** The words as they are typed, for the mock-up to show at once. */
  onWords: (words: string) => void;
  post: GuidePost;
}) {
  const { mutate } = useSWRConfig();
  const [words, setWords] = useState(post.caption ?? "");
  // Remounts the editor when its words are replaced from outside it.
  const [round, setRound] = useState(0);
  const saved = useRef(post.caption ?? "");

  useEffect(() => {
    onWords(words);
    if (words.trim() === saved.current.trim()) {
      return;
    }
    const timer = window.setTimeout(() => {
      saveCaption(kit, post, words)
        .then(async (next) => {
          saved.current = words;
          await mutate(["kit", kit.id], next, { revalidate: false });
        })
        .catch(() => toast.error("Couldn't save the caption"));
    }, SAVE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [kit, mutate, onWords, post, words]);

  const label = TITLED.has(post.platform) ? "Title" : "Caption";
  return (
    <div className="guide-social__caption">
      <span className="guide-social__caption-label">{label}</span>
      <PlainTextEditor
        className="guide-social__caption-field"
        key={round}
        label={`${label} for this post`}
        onChange={setWords}
        value={words}
      />
      <div className="guide-social__caption-foot">
        <span className="guide-social__caption-hint">
          {words.trim()
            ? `${words.trim().length} / ${MAX_CAPTION}`
            : `Empty: uses the headline${headline ? ` “${headline}”` : " in the graphic"}`}
        </span>
        {words.trim() && headline ? (
          <Button
            onClick={() => {
              setWords("");
              setRound((r) => r + 1);
            }}
            size="xs"
            variant="ghost"
          >
            Use the headline
          </Button>
        ) : null}
      </div>
    </div>
  );
}
