import { Check } from "lucide-react";
import { type CSSProperties, useMemo, useState } from "react";
import { toast } from "sonner";
import { Link, useNavigate } from "@/lib/nextRouterCompat";
import type { CoverTemplate } from "../../../../config/coverTemplates";
import {
  GUIDE_PLATFORMS,
  type GuidePlatform,
} from "../../../../config/guideSocialPosts";
import { brandSocialPath } from "../../../../config/kitSlug";
import {
  POST_KINDS,
  postKindOf,
  postSizeFor,
  postSizes,
} from "../../../../config/postSizes";
import { networkForKind } from "../../../../config/socialPost";
import type { BrandKit } from "../../../../services/brandKitService";
import { useActiveBrand } from "../../../brand/ActiveBrand";
import { CoverWindow } from "../CoverWindow";
import { brandColorsIn, colorsIn } from "../coverSettings";
import type { MadeCover } from "../madeCovers";
import { coverSrc } from "../patternCovers";
import { ThemePicture } from "../themes/ThemePicture";
import { type ThemeBrand, useThemeBrand } from "../themes/themeBrand";
import type { CoverStudio } from "../useCoverStudio";
import { coverFrame, cutOff, storedAddress } from "./coverFrames";
import { sendPosts } from "./sendPosts";
import "./SendWindow.css";

/**
 * A cover to a brand's Social posts page, as a draft for each network picked.
 * Each is shown here as it will come out at that network's size.
 */

/** More than this cut from a picture is worth a look before it is sent. */
const MUCH_CUT = 0.2;

const START = /^(?:Post · )?(.)/;

/** "Portrait", for "Post · portrait": the tile says it is a post. */
const sizeWord = ({ label }: CoverTemplate): string =>
  label.replace(START, (_, first: string) => first.toUpperCase());

interface Picked {
  kind: GuidePlatform;
  size: CoverTemplate;
}

const posted = (kind: GuidePlatform): boolean =>
  networkForKind(kind) !== undefined;

const GROUPS = [
  { kinds: POST_KINDS.filter(posted), title: "Posts" },
  {
    kinds: POST_KINDS.filter((kind) => !posted(kind)),
    title: "Page pictures",
  },
];

/** The cover at one size: its own layers in a theme, or the picture cut. */
function Preview({
  brand,
  cover,
  size,
}: {
  brand: ThemeBrand | null;
  cover: MadeCover;
  size: CoverTemplate;
}) {
  const themed = useMemo(
    () => (cover.design ? coverFrame(cover, size, { brand, url: "" }) : null),
    [brand, cover, size]
  );
  return (
    <span
      className="send-post__fit"
      style={{ "--ratio": size.w / size.h } as CSSProperties}
    >
      {themed ? (
        <ThemePicture {...themed} />
      ) : (
        <img
          alt=""
          height={size.h}
          loading="lazy"
          src={coverSrc(cover)}
          width={size.w}
        />
      )}
    </span>
  );
}

function PostChoice({
  brand,
  cover,
  on,
  onSize,
  onToggle,
  size,
  kind,
}: Picked & {
  brand: ThemeBrand | null;
  cover: MadeCover;
  on: boolean;
  onSize: (size: CoverTemplate) => void;
  onToggle: () => void;
}) {
  const sizes = postSizes(kind);
  const cut = cutOff(cover, size);
  return (
    <li className="send-post" data-on={on}>
      <button
        aria-pressed={on}
        className="send-post__pick"
        onClick={onToggle}
        type="button"
      >
        <span className="send-post__stage">
          <Preview brand={brand} cover={cover} size={size} />
          <span aria-hidden className="send-post__tick">
            {on ? <Check size={14} /> : null}
          </span>
        </span>
        <span className="send-post__name">{GUIDE_PLATFORMS[kind]}</span>
      </button>
      {sizes.length > 1 ? (
        <select
          aria-label={`Size for ${GUIDE_PLATFORMS[kind]}`}
          className="send-post__size"
          onChange={(e) => {
            const next = sizes.find((one) => one.id === e.target.value);
            if (next) {
              onSize(next);
            }
          }}
          value={size.id}
        >
          {sizes.map((one) => (
            <option key={one.id} value={one.id}>
              {sizeWord(one)}, {one.w}×{one.h}
            </option>
          ))}
        </select>
      ) : (
        <span className="send-post__note">
          {size.w}×{size.h}
        </span>
      )}
      {cut > MUCH_CUT ? (
        <span className="send-post__note">
          Cuts {Math.round(cut * 100)}% of the picture
        </span>
      ) : null}
    </li>
  );
}

function SendForm({
  cover,
  kit,
  onDone,
  studio,
}: {
  cover: MadeCover;
  kit: BrandKit;
  onDone: () => void;
  studio: CoverStudio;
}) {
  const { palette, values } = studio;
  const navigate = useNavigate();
  const page = brandSocialPath(kit.id);
  const brand = useThemeBrand(
    kit,
    cover.design?.colors ?? colorsIn(values, brandColorsIn(values, palette)),
    Boolean(cover.design)
  );
  const [sizes, setSizes] = useState<
    Partial<Record<GuidePlatform, CoverTemplate>>
  >({});
  const [picked, setPicked] = useState<ReadonlySet<GuidePlatform>>(() => {
    const own = postKindOf(cover.size);
    return new Set(own ? [own] : []);
  });
  const [busy, setBusy] = useState(false);
  const sizeOf = (kind: GuidePlatform) =>
    sizes[kind] ?? postSizeFor(kind, cover);
  const toggle = (kind: GuidePlatform) =>
    setPicked((was) => {
      const next = new Set(was);
      if (!next.delete(kind)) {
        next.add(kind);
      }
      return next;
    });

  const send = async () => {
    setBusy(true);
    try {
      const url = await storedAddress(cover);
      const posts = POST_KINDS.filter((kind) => picked.has(kind)).map(
        (kind) => ({
          kind,
          ...coverFrame(cover, sizeOf(kind), { brand, url }),
        })
      );
      await sendPosts(kit, posts);
      toast.success(
        `${posts.length === 1 ? "1 draft" : `${posts.length} drafts`} on ${kit.name}'s Social posts page`,
        { action: { label: "Open", onClick: () => navigate(page) } }
      );
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send the cover");
      setBusy(false);
    }
  };

  const many = picked.size;
  const loading = Boolean(cover.design) && !cover.design?.edited && !brand;
  return (
    <div className="send-cover">
      <p className="send-cover__lead">
        Each one becomes a draft on {kit.name}'s Social posts page, for you to
        add a caption and a date. Only you see a draft, and nothing is posted.
      </p>
      {loading ? (
        <p role="status">Loading the brand's type…</p>
      ) : (
        GROUPS.map(({ kinds, title }) => (
          <section key={title}>
            <h3>{title}</h3>
            <ul className="send-cover__posts">
              {kinds.map((kind) => (
                <PostChoice
                  brand={brand}
                  cover={cover}
                  key={kind}
                  kind={kind}
                  on={picked.has(kind)}
                  onSize={(size) => {
                    setSizes({ ...sizes, [kind]: size });
                    setPicked((was) => new Set([...was, kind]));
                  }}
                  onToggle={() => toggle(kind)}
                  size={sizeOf(kind)}
                />
              ))}
            </ul>
          </section>
        ))
      )}
      <footer className="send-cover__foot">
        <Link className="studio__button" to={page}>
          Open Social posts
        </Link>
        <button
          className="studio__button studio__button--primary"
          disabled={busy || loading || many === 0}
          onClick={() => void send()}
          type="button"
        >
          {busy
            ? "Sending…"
            : `Send ${many === 1 ? "1 draft" : `${many || ""} drafts`.trim()}`}
        </button>
      </footer>
    </div>
  );
}

export function SendWindow({
  cover,
  onClose,
  studio,
}: {
  cover: MadeCover | null;
  onClose: () => void;
  studio: CoverStudio;
}) {
  const kit = useActiveBrand()?.kit ?? null;
  return (
    <CoverWindow
      onOpenChange={(open) => (open ? undefined : onClose())}
      open={cover !== null}
      title="Send to Social posts"
    >
      {cover && kit ? (
        <SendForm
          cover={cover}
          key={cover.url}
          kit={kit}
          onDone={onClose}
          studio={studio}
        />
      ) : (
        <p className="send-cover__lead">
          Pick a brand under Look first: posts go on a brand's own page.
        </p>
      )}
    </CoverWindow>
  );
}
