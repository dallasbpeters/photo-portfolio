import { Plus } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import {
  GUIDE_PLATFORMS,
  type GuidePlatform,
  type GuidePost,
} from "../../../config/guideSocialPosts.js";
import { boardsApi } from "../../services/portfolioService";
import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

/**
 * A post added without the canvas: a board, one of its frames, and the
 * platform it is for.
 */

const PLATFORMS = Object.entries(GUIDE_PLATFORMS).map(([value, label]) => ({
  label,
  value,
}));

function Choice({
  items,
  label,
  onChange,
  value,
}: {
  items: { label: string; value: string }[];
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className="social-row__field">
      <span className="social-row__label">{label}</span>
      <Select
        items={items}
        onValueChange={(next) => next && onChange(next)}
        value={value}
      >
        <SelectTrigger aria-label={label} tone="board">
          <SelectValue placeholder={`Choose a ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function AddSocialPost({
  onAdd,
}: {
  onAdd: (post: GuidePost) => Promise<void>;
}) {
  const [boardId, setBoardId] = useState("");
  const [frameId, setFrameId] = useState("");
  const [platform, setPlatform] = useState<GuidePlatform>("instagram-post");
  const [busy, setBusy] = useState(false);
  const { data: boards } = useSWR("social-boards", () => boardsApi.list());
  const { data: board } = useSWR(
    boardId ? ["guide-social-board", boardId] : null,
    () => boardsApi.get(boardId)
  );
  const frames = (board?.items ?? [])
    .filter((i) => i.kind === "frame")
    .map((f) => ({ label: f.body?.trim() || "Untitled frame", value: f.id }));

  const add = async () => {
    setBusy(true);
    try {
      await onAdd({ boardId, frameId, platform });
      setFrameId("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Add a post" className="social-add">
      <Choice
        items={(boards ?? []).map((b) => ({ label: b.title, value: b.id }))}
        label="Board"
        onChange={(id) => {
          setBoardId(id);
          setFrameId("");
        }}
        value={boardId}
      />
      <Choice
        items={frames}
        label="Frame"
        onChange={setFrameId}
        value={frameId}
      />
      <Choice
        items={PLATFORMS}
        label="Platform"
        onChange={(p) => setPlatform(p as GuidePlatform)}
        value={platform}
      />
      <Button
        disabled={!(boardId && frameId) || busy}
        onClick={() => void add()}
        size="sm"
      >
        <Plus aria-hidden size={14} /> Add post
      </Button>
    </section>
  );
}
