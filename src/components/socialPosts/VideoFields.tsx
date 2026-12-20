import type { GuidePost } from "../../../config/guideSocialPosts.js";
import type { KitSound } from "../../../config/kitSound.js";
import { useBrandKits } from "../../hooks/useBrandKits";
import type { BoardItem } from "../../types";
import { SoundPicker } from "./SoundPicker";
import { PostShots } from "./shots/PostShots";

/**
 * What only a video post has: its sound track, and (for the owner, since
 * each clip is a paid model run) its shots.
 */
export function VideoFields({
  items,
  kitId,
  onChange,
  onSound,
  owner,
  post,
  sound,
  sounds,
}: {
  items: BoardItem[];
  kitId: string;
  onChange: (next: GuidePost) => Promise<void>;
  onSound: (url: string | undefined) => void;
  owner: boolean;
  post: GuidePost;
  sound: string | undefined;
  sounds: readonly KitSound[];
}) {
  const { kits } = useBrandKits();
  const brandDoc = kits.find((k) => k.id === kitId)?.resolvedDoc ?? null;
  return (
    <>
      <SoundPicker onChange={onSound} sounds={sounds} value={sound} />
      {owner ? (
        <PostShots
          brandDoc={brandDoc}
          items={items}
          onChange={onChange}
          post={post}
        />
      ) : null}
    </>
  );
}
