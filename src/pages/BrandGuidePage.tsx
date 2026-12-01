import { FileText, Megaphone, PenLine, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Toaster, toast } from "sonner";
import useSWR from "swr";
import { parseFontRef } from "../../config/fontRef.js";
import { brandSocialPath } from "../../config/kitSlug";
import { ColorHub } from "../components/brandGuide/GuideColor";
import { GuideCommentsProvider } from "../components/brandGuide/GuideComments";
import {
  StorySection,
  ValuesSection,
  VoiceSection,
} from "../components/brandGuide/GuideFoundations";
import {
  GuideGuidelines,
  MakePages,
  useHasGuidelinePages,
} from "../components/brandGuide/GuideGuidelines";
import { GuideHero } from "../components/brandGuide/GuideHero";
import { sectionHasSlots } from "../components/brandGuide/GuideHub";
import {
  DownloadsHub,
  ImageryHub,
  InUseHub,
  StationeryHub,
} from "../components/brandGuide/GuideImagery";
import { LogoHub, TypeHub } from "../components/brandGuide/GuideLogoType";
import { MotionSection } from "../components/brandGuide/GuideMotion";
import { ReferenceSection } from "../components/brandGuide/GuideSections";
import { ShaderSection } from "../components/brandGuide/GuideShaders";
import {
  GuideBar,
  GuideIndex,
  type GuidePart,
  GuidePartHead,
  GuideRail,
  GuideSectionHead,
} from "../components/brandGuide/GuideShell";
import { GuideSignature } from "../components/brandGuide/GuideSignature";
import {
  GuideSocialPosts,
  useLiveSocialPosts,
} from "../components/brandGuide/GuideSocialPosts";
import { brandFaces } from "../components/brandGuide/guideModel";
import { guideTheme } from "../components/brandGuide/guideTheme";
import { brandKitsApi } from "../services/brandKitService";
import { authStorage } from "../services/portfolioService";
import { loadFontRef } from "../theme/remoteFonts";
import { useRouteKit } from "./useRouteKit";
import "../components/brandGuide/BrandGuide.css";

/**
 * A brand kit as a guide: one page with Foundation, Color, Type, Logo,
 * Imagery, guideline pages and References, set in the brand's own colors and type, in the
 * brand-hub frame (GuideShell): a bar, a rail and three parts. Every value copies on
 * click. At /brand/<slug> (config/kitSlug.ts); it prints.
 */

/** The logo variant made for a light ground, shown in the bar. */
const LIGHT_LOGO = /light/i;

/** The page in three parts, each listing its sections in reading order. */
const guideParts = (
  hasShaders: boolean,
  hasPages: boolean,
  hasMotion: boolean,
  /** Sections made only of slots, listed once one of them is filled. */
  filled: { inUse: boolean; stationery: boolean }
): GuidePart[] => [
  {
    id: "part-foundations",
    label: "Foundations",
    sections: [
      { id: "story", label: "Story" },
      { id: "values", label: "Values" },
      { id: "voice", label: "Voice" },
    ],
  },
  {
    id: "part-identity",
    label: "Identity",
    sections: [
      { id: "logo", label: "Logo" },
      { id: "type", label: "Typography" },
      { id: "color", label: "Color" },
      { id: "imagery", label: "Imagery" },
      ...(hasShaders ? [{ id: "shaders", label: "Shaders" }] : []),
      ...(hasMotion ? [{ id: "motion", label: "Motion" }] : []),
      ...(filled.stationery ? [{ id: "stationery", label: "Stationery" }] : []),
      ...(filled.inUse ? [{ id: "in-use", label: "In use" }] : []),
    ],
  },
  {
    id: "part-resources",
    label: "Resources",
    sections: [
      ...(hasPages ? [{ id: "guidelines", label: "Guideline pages" }] : []),
      { id: "social-posts", label: "Social posts" },
      { id: "email-signature", label: "Email signature" },
      { id: "downloads", label: "Downloads" },
      { id: "references", label: "References" },
    ],
  },
];

const downloadDesignMd = async (kitId: string) => {
  try {
    const text = await brandKitsApi.designMd(kitId);
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/markdown" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "DESIGN.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't make the DESIGN.md");
  }
};

export function BrandGuidePage() {
  const navigate = useNavigate();
  const [authed] = useState(() => Boolean(authStorage.getToken()));
  const { kitId, missing } = useRouteKit(authed, "guide");
  const {
    data: kit,
    error,
    mutate,
  } = useSWR(
    authed && kitId ? ["kit", kitId] : null,
    () => brandKitsApi.get(kitId as string),
    { refreshInterval: 5000 }
  );
  const [writingGuides, setWritingGuides] = useState(false);

  const writeGuidelines = async () => {
    if (!kit) {
      return;
    }
    setWritingGuides(true);
    try {
      await brandKitsApi.writeGuidelines(kit.id);
      await mutate();
      toast.success("Guidelines written. They're on the page now.");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Couldn't write the guidelines"
      );
    } finally {
      setWritingGuides(false);
    }
  };

  useEffect(() => {
    if (!authed) {
      navigate("/admin", { replace: true });
    }
  }, [authed, navigate]);

  const doc = kit?.resolvedDoc;
  // Pages whose frames are still on their board (GuideGuidelines.tsx).
  const hasPages = useHasGuidelinePages(kit);
  // Posts whose frames are still on their board (GuideSocialPosts.tsx).
  const livePosts = useLiveSocialPosts(kit);
  const { body, headline } = brandFaces(doc);

  useEffect(() => {
    loadFontRef(headline?.ref);
    loadFontRef(body?.ref);
  }, [headline?.ref, body?.ref]);

  useEffect(() => {
    if (kit) {
      document.title = `${kit.name} — Brand guide`;
    }
  }, [kit]);

  // A link to one section (#color, from the Comments page) lands before the
  // guide has loaded, so the browser has nothing to scroll to: go there once
  // the kit is in.
  const loaded = Boolean(kit);
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (loaded && id) {
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    }
  }, [loaded]);

  // The window behind the guide (overscroll, the hero's edges) in the kit's
  // Background too, not the site's own dark ground.
  const ground = doc
    ? String(guideTheme(doc.palette)["--guide-bg" as keyof React.CSSProperties])
    : null;
  useEffect(() => {
    if (!ground) {
      return;
    }
    const root = document.documentElement;
    const before = [root.style.background, document.body.style.background];
    root.style.background = ground;
    document.body.style.background = ground;
    return () => {
      [root.style.background, document.body.style.background] = before;
    };
  }, [ground]);

  if (error || missing) {
    return (
      <div className="guide guide--message">
        <p>This brand kit couldn't be loaded.</p>
        <Link to="/admin/brand-kits">Back to brand kits</Link>
      </div>
    );
  }
  if (!(kit && doc)) {
    return <div className="guide guide--message">Loading…</div>;
  }

  const stack = (ref: string | null | undefined) => {
    const parsed = parseFontRef(ref);
    return parsed ? `"${parsed.family}", var(--font-sans)` : undefined;
  };
  const theme = {
    ...guideTheme(doc.palette),
    "--guide-body-font": stack(body?.ref),
    "--guide-head-font": stack(headline?.ref),
  } as React.CSSProperties;

  const parts = guideParts(
    doc.shaders.length > 0,
    hasPages,
    doc.motion.length > 0,
    {
      inUse: sectionHasSlots(doc, "In use"),
      stationery: sectionHasSlots(doc, "Stationery"),
    }
  );
  const lightLogo =
    doc.logos.find((l) => LIGHT_LOGO.test(l.label)) ?? doc.logos[0];

  return (
    <GuideCommentsProvider kitId={kit.id}>
      <div className="doc-shell guide guide-shell" style={theme}>
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: "var(--guide-surface)",
              borderColor: "var(--guide-rule)",
              color: "var(--guide-ink)",
              fontFamily: "inherit",
            },
          }}
        />
        <GuideBar
          actions={
            <>
              <button
                className="guide-btn"
                disabled={writingGuides}
                onClick={() => void writeGuidelines()}
                title="Have Claude write the brand's guidelines from this kit"
                type="button"
              >
                <PenLine aria-hidden size={14} />
                {writingGuides ? "Writing…" : "Write guidelines"}
              </button>
              {hasPages ? null : (
                <MakePages again={false} className="guide-btn" kit={kit} />
              )}
              {/* Up here as well as by the posts: down the page, it was missed. */}
              <Link
                className="guide-btn"
                title="Every social post, to change its words, platform and picture"
                to={brandSocialPath(kit.id)}
              >
                <Megaphone aria-hidden size={14} /> Social posts
              </Link>
              <button
                className="guide-btn"
                onClick={() => window.print()}
                type="button"
              >
                <Printer aria-hidden size={14} /> Print
              </button>
              <button
                className="guide-btn guide-btn--fill"
                onClick={() => void downloadDesignMd(kit.id)}
                title="The brand as DESIGN.md, for coding and design agents"
                type="button"
              >
                <FileText aria-hidden size={14} /> DESIGN.md
              </button>
            </>
          }
          logo={lightLogo?.url}
          name={kit.name}
        />
        <GuideRail parts={parts} />

        <main className="guide-shell__main">
          <GuideHero
            doc={doc}
            name={kit.name}
            onDown={() =>
              document
                .getElementById("guide-index")
                ?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
          />
          <section className="guide-intro" id="guide-index">
            <p className="guide-eyebrow">Brand guide · v{kit.version ?? 0}</p>
            {kit.parentName ? (
              <p className="guide-lede">A sub-brand of {kit.parentName}.</p>
            ) : null}
            <GuideIndex parts={parts} />
          </section>

          <GuidePartHead count={parts.length} index={0} part={parts[0]} />
          <StorySection doc={doc} />
          <ValuesSection doc={doc} />
          <VoiceSection doc={doc} />

          <GuidePartHead count={parts.length} index={1} part={parts[1]} />
          <LogoHub doc={doc} />
          <TypeHub doc={doc} />
          <ColorHub brand={kit.name} doc={doc} />
          <ImageryHub doc={doc} />
          {doc.shaders.length > 0 ? (
            <section className="guide-sec" id="shaders">
              <GuideSectionHead title="Effects" />
              <ShaderSection shaders={doc.shaders} />
            </section>
          ) : null}
          {doc.motion.length > 0 ? (
            <section className="guide-sec" id="motion">
              <GuideSectionHead
                intro="The brand's animations, playing. Drag across one, or use its controls, to step through it."
                title="Motion"
              />
              <MotionSection motion={doc.motion} />
            </section>
          ) : null}
          <StationeryHub doc={doc} />
          <InUseHub doc={doc} />

          <GuidePartHead count={parts.length} index={2} part={parts[2]} />

          {hasPages ? (
            <section className="guide-sec" id="guidelines">
              <GuideSectionHead
                intro="The guidelines as pages, ready to present or print."
                title="Guideline pages"
              />
              <GuideGuidelines kit={kit} />
            </section>
          ) : null}

          <section className="guide-sec" id="social-posts">
            <GuideSectionHead title="Social posts" />
            <p className="guide-social__manage">
              <Link className="guide-btn" to={brandSocialPath(kit.id)}>
                Edit social posts
              </Link>
            </p>
            {livePosts.length > 0 ? (
              <GuideSocialPosts kit={kit} />
            ) : (
              <div className="guide-social__empty">
                <p className="guide-subhead">No social posts yet</p>
                <p>
                  Select a frame on a canvas board and choose Add all platform
                  previews in its toolbar. LinkedIn, X, and Facebook versions
                  will appear here.
                </p>
              </div>
            )}
          </section>

          <section className="guide-sec" id="email-signature">
            <GuideSectionHead
              intro="The brand's email signature. Fill in your details and copy it into your mail app."
              title="Email signature"
            />
            <GuideSignature kit={kit} />
          </section>

          <DownloadsHub
            brand={kit.name}
            doc={doc}
            onDesignMd={() => void downloadDesignMd(kit.id)}
          />

          <section className="guide-sec" id="references">
            <GuideSectionHead title="References" />
            <ReferenceSection doc={doc} />
          </section>
        </main>
      </div>
    </GuideCommentsProvider>
  );
}
