import {
  TIKTOK_PRIVACY,
  type TikTokPrivacy,
} from "../../../config/socialPost.js";
import { Checkbox } from "../ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

/** TikTok's choices as the page holds them: privacy unset until chosen. */
export interface TikTokDraft {
  allowComment: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  consent: boolean;
  madeWithAi: boolean;
  privacy: TikTokPrivacy | null;
}

export const tiktokDraft = (madeWithAi: boolean): TikTokDraft => ({
  allowComment: false,
  allowDuet: false,
  allowStitch: false,
  consent: false,
  madeWithAi,
  privacy: null,
});

export const tiktokReady = (draft: TikTokDraft): boolean =>
  draft.privacy !== null && draft.consent;

const CHECKS = [
  { key: "allowComment", label: "Allow comments" },
  { key: "allowDuet", label: "Allow duets" },
  { key: "allowStitch", label: "Allow stitches" },
  { key: "madeWithAi", label: "Made with AI" },
] as const;

/**
 * What TikTok makes the poster choose for every video: who sees it, what
 * others may do with it, and agreeing to its music terms. Nothing is
 * chosen for them, as TikTok requires.
 */
export function TikTokOptions({
  draft,
  id,
  onChange,
}: {
  draft: TikTokDraft;
  /** Unique per row, for the fields' ids. */
  id: string;
  onChange: (next: TikTokDraft) => void;
}) {
  const items = TIKTOK_PRIVACY.map((p) => ({ label: p.label, value: p.id }));
  return (
    <div className="social-post__tiktok">
      <span className="social-post__select">
        <Select
          items={items}
          onValueChange={(next) =>
            next && onChange({ ...draft, privacy: next as TikTokPrivacy })
          }
          value={draft.privacy}
        >
          <SelectTrigger aria-label="Who can see it" tone="inherit">
            <SelectValue placeholder="Who can see it?" />
          </SelectTrigger>
          <SelectContent>
            {items.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </span>
      {CHECKS.map(({ key, label }) => (
        <span className="social-post__later" key={key}>
          <Checkbox
            checked={draft[key]}
            id={`${id}-${key}`}
            onChange={() => onChange({ ...draft, [key]: !draft[key] })}
          />
          <label htmlFor={`${id}-${key}`}>{label}</label>
        </span>
      ))}
      <span className="social-post__later">
        <Checkbox
          checked={draft.consent}
          id={`${id}-consent`}
          onChange={() => onChange({ ...draft, consent: !draft.consent })}
        />
        <label htmlFor={`${id}-consent`}>
          I agree to TikTok's{" "}
          <a
            href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en"
            rel="noopener"
            target="_blank"
          >
            Music Usage Confirmation
          </a>
        </label>
      </span>
    </div>
  );
}
