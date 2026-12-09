import { Plus } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import type { GuidePost } from "../../../../config/guideSocialPosts.js";
import { videoInputsFor } from "../../../../config/nodes/falVideoInputs.js";
import {
  MAX_SHOTS,
  newShot,
  type PostShot,
} from "../../../../config/postShots.js";
import { modelsApi } from "../../../services/portfolioService";
import type { AiModel, BoardItem } from "../../../types";
import { Button } from "../../ui/button";
import { ShotCard } from "./ShotCard";
import { useShotClip } from "./useShotClip";

/**
 * A video post's shots: clips a video model makes from the post's frames,
 * in order, with the words kept off the pictures and laid back on top. The
 * owner's only: each clip is a paid model run.
 */

/** Video models that start from a picture, or that the table doesn't list. */
const startsFromPicture = (model: AiModel) => {
  if (model.output !== "video") {
    return false;
  }
  const inputs = videoInputsFor(model.id);
  return !inputs || Boolean(inputs.slots.image);
};

export function PostShots({
  brandDoc,
  items,
  onChange,
  post,
}: {
  /** The kit's images, for shots that start from one. */
  brandDoc: BrandKitDoc | null;
  items: BoardItem[];
  /** Saves the post with these shots. */
  onChange: (next: GuidePost) => Promise<void>;
  post: GuidePost;
}) {
  const { data: models = [] } = useSWR("video-models", async () =>
    (await modelsApi.listEnabled()).filter(startsFromPicture)
  );
  const frames = items.filter((i) => i.kind === "frame");
  const shots = post.shots ?? [];
  // The post as it is now: a clip takes minutes, and the post may change.
  const latest = useRef(post);
  latest.current = post;
  const { errors, make, status } = useShotClip(post.boardId, items);

  const save = (next: PostShot[]) =>
    onChange({ ...post, shots: next }).catch((e: unknown) => {
      toast.error(e instanceof Error ? e.message : "Couldn't save the shots");
    });

  const replace = (shot: PostShot) =>
    save(shots.map((s) => (s.id === shot.id ? shot : s)));

  const makeClip = async (shot: PostShot) => {
    try {
      const clip = await make(shot);
      // The shots as they are now: others may have changed in the minutes
      // this one took.
      const now = latest.current;
      await onChange({
        ...now,
        shots: (now.shots ?? []).map((s) =>
          s.id === shot.id ? { ...s, ...shot, clip } : s
        ),
      });
      toast.success(`Shot ${shots.indexOf(shot) + 1}'s clip is ready`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The clip failed");
    }
  };

  return (
    <section aria-label="Shots" className="post-shots">
      <span className="social-row__label">Shots</span>
      {shots.length === 0 ? (
        <p className="social-row__hint">
          Add a shot and a video model brings the picture to life. Its words are
          kept off the picture and laid back on top, sharp.
        </p>
      ) : (
        <ol className="post-shots__list">
          {shots.map((shot, index) => (
            <ShotCard
              brandDoc={brandDoc}
              error={errors.get(shot.id)}
              frames={frames}
              index={index}
              items={items}
              key={shot.id}
              models={models}
              onChange={(next) => void replace(next)}
              onMake={() => void makeClip(shot)}
              onRemove={() => void save(shots.filter((s) => s.id !== shot.id))}
              shot={shot}
              status={status.get(shot.id)}
            />
          ))}
        </ol>
      )}
      {shots.length < MAX_SHOTS ? (
        <Button
          onClick={() => void save([...shots, newShot(post.frameId)])}
          size="sm"
          variant="outline"
        >
          <Plus aria-hidden size={14} /> Add a shot
        </Button>
      ) : null}
    </section>
  );
}
