import type { GuidePost } from "../../../config/guideSocialPosts.js";
import type { KitSound } from "../../../config/kitSound.js";
import type { BoardItem } from "../../types";
import { SoundPicker } from "./SoundPicker";
import { PostShots } from "./shots/PostShots";

/**
 * What only a video post has: its sound track, and (for the owner, since
 * each clip is a paid model run) its shots.
 */
export function VideoFields({
  items,
  onChange,
  onSound,
  owner,
  post,
  sound,
  sounds,
}: {
  items: BoardItem[];
  onChange: (next: GuidePost) => Promise<void>;
  onSound: (url: string | undefined) => void;
  owner: boolean;
  post: GuidePost;
  sound: string | undefined;
  sounds: readonly KitSound[];
}) {
  return (
    <>
      <SoundPicker onChange={onSound} sounds={sounds} value={sound} />
      {owner ? (
        <PostShots items={items} onChange={onChange} post={post} />
      ) : null}
    </>
  );
}
