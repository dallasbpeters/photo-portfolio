import { useEffect } from "react";
import { Toaster } from "sonner";
import { Link } from "@/lib/nextRouterCompat";
import { kitHref } from "../../components/admin/kitEditor/kitSectionNames";
import {
  downloadDesignMd,
  GuideBarActions,
  type GuideFor,
  GuideSocialSection,
} from "../../components/brandGuide/GuideAdmin";
import {
  hasGuideCards,
  useGuideCards,
} from "../../components/brandGuide/GuideCards";
import { ColorHub } from "../../components/brandGuide/GuideColor";
import { GuideCommentsProvider } from "../../components/brandGuide/GuideComments";
import { DrawingsSection } from "../../components/brandGuide/GuideDrawings";
import {
  StorySection,
  ValuesSection,
  VoiceSection,
} from "../../components/brandGuide/GuideFoundations";
import {
  GuideGuidelines,
  useHasGuidelinePages,
} from "../../components/brandGuide/GuideGuidelines";
import { GuideHero } from "../../components/brandGuide/GuideHero";
import { sectionHasSlots } from "../../components/brandGuide/GuideHub";
import { IconsSection } from "../../components/brandGuide/GuideIcons";
import {
  DownloadsHub,
  ImageryHub,
  InUseHub,
  StationeryHub,
} from "../../components/brandGuide/GuideImagery";
import { LogoHub, TypeHub } from "../../components/brandGuide/GuideLogoType";
import { MotionSection } from "../../components/brandGuide/GuideMotion";
import { ScreensSection } from "../../components/brandGuide/GuideScreens";
import { ReferenceSection } from "../../components/brandGuide/GuideSections";
import { ShaderSection } from "../../components/brandGuide/GuideShaders";
import {
  GuideBar,
  GuideIndex,
  type GuidePart,
  GuidePartHead,
  GuideRail,
  GuideSectionHead,
} from "../../components/brandGuide/GuideShell";
import { GuideSignature } from "../../components/brandGuide/GuideSignature";
import { useLiveSocialPosts } from "../../components/brandGuide/GuideSocialPosts";
import { GuideWebsite } from "../../components/brandGuide/GuideWebsite";
import { brandFaces } from "../../components/brandGuide/guideModel";
import { guideTheme } from "../../components/brandGuide/guideTheme";
import { PageLoader } from "../../components/ui/PageLoader";
import { docsSlugOf } from "../../config/docsSite";
import { parseFontRef } from "../../config/fontRef";
import { KIT_APPS } from "../../config/kitApps";
import posthog from "../../lib/posthog";
import { loadFontRef } from "../../theme/remoteFonts";
import { useGuideKit } from "./useGuideKit";
import "../../components/brandGuide/BrandGuide.css";
import type { BrandKitDoc } from "../../config/brandKit";
import { logoFor } from "../../config/logoSet";

/**
 * A brand kit as a guide: one page with Foundation, Color, Type, Logo,
 * Imagery, guideline pages and References, set in the brand's own colors and type, in the
 * brand-hub frame (GuideShell): a bar, a rail and three parts. Every value copies on
 * click. At /brand/<slug> (config/kitSlug.ts); it prints.
 */

/** The logo variant made for a light ground, shown in the bar. */

/** The page in three parts, each listing its sections in reading order. */
const guideParts = (
  hasIcons: boolean,
  hasDrawings: boolean,
  hasScreens: boolean,
  hasShaders: boolean,
  hasPages: boolean,
  hasMotion: boolean,
  /** Sections made only of slots, listed once one of them is filled. */
  filled: {
    inUse: boolean;
    posts: boolean;
    references: boolean;
    stationery: boolean;
    website: boolean;
  }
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
      ...(hasIcons ? [{ id: "icons", label: "Icons" }] : []),
      ...(hasDrawings ? [{ id: "drawings", label: "Drawings" }] : []),
      { id: "imagery", label: "Imagery" },
      ...(hasScreens ? [{ id: "screens", label: "Product screens" }] : []),
      ...(hasShaders ? [{ id: "shaders", label: "Shaders" }] : []),
      ...(hasMotion ? [{ id: "motion", label: "Motion" }] : []),
      ...(filled.stationery ? [{ id: "stationery", label: "Stationery" }] : []),
      ...(filled.inUse ? [{ id: "in-use", label: "In use" }] : []),
      ...(filled.website ? [{ id: "website", label: "Website" }] : []),
    ],
  },
  {
    id: "part-resources",
    label: "Resources",
    sections: [
      ...(hasPages ? [{ id: "guidelines", label: "Guideline pages" }] : []),
      ...(filled.posts ? [{ id: "social-posts", label: "Social posts" }] : []),
      { id: "email-signature", label: "Email signature" },
      { id: "downloads", label: "Downloads" },
      ...(filled.references ? [{ id: "references", label: "References" }] : []),
    ],
  },
];

/** Where the bar's arrow goes: the kit's own pages, the client's page, nowhere. */
const backOf = (authed: boolean, client: boolean, kitId: string) => {
  if (client) {
    return { label: "Your page", to: "/shared" };
  }
  return authed ? { label: "Brand kit", to: kitHref(kitId) } : null;
};

/** Why there is no guide here, and where to go instead. */
function GuideProblem({
  authed,
  client,
}: {
  authed: boolean;
  client: boolean;
}) {
  if (client) {
    return (
      <div className="guide guide--message">
        <p>This brand isn't shared with you.</p>
        <Link to="/shared">Back to your page</Link>
      </div>
    );
  }
  return authed ? (
    <div className="guide guide--message">
      <p>This brand kit couldn't be loaded.</p>
      <Link to="/admin/brand-kits">Back to brand kits</Link>
    </div>
  ) : (
    <div className="guide guide--message">
      <p>This brand guide isn't shared publicly.</p>
      <Link to="/admin">Sign in</Link>
    </div>
  );
}

const kitHasScreens = (doc: BrandKitDoc) => (doc.screens ?? []).length > 0;

/** Who the guide is drawn for. */
const guideForOf = (authed: boolean, client: boolean): GuideFor => {
  if (authed) {
    return "admin";
  }
  return client ? "client" : "public";
};

export function BrandGuidePage() {
  const { authed, client, error, kit, missing, mutate, signedIn, slug } =
    useGuideKit();

  const doc = kit?.resolvedDoc;
  // Pages whose frames are still on their board (GuideGuidelines.tsx).
  const hasPages = useHasGuidelinePages(kit);
  // Posts whose frames are still on their board (GuideSocialPosts.tsx).
  const livePosts = useLiveSocialPosts(kit);
  const cards = useGuideCards(kit, { authed, client });
  const { body, headline, mono } = brandFaces(doc);

  useEffect(() => {
    loadFontRef(headline?.ref);
    loadFontRef(body?.ref);
    loadFontRef(mono?.ref);
  }, [headline?.ref, body?.ref, mono?.ref]);

  useEffect(() => {
    if (kit) {
      document.title = `${kit.name} — Brand guide`;
    }
  }, [kit]);

  // One event per guide opened, named for the kit, on top of the pageview:
  // a slug in a URL says less than the brand's name, and a public reader is
  // told apart from Dallas reviewing his own guide.
  const kitId = kit?.id;
  const kitName = kit?.name;
  useEffect(() => {
    if (kitId) {
      posthog.capture("brand_guide_viewed", {
        kit_id: kitId,
        kit_name: kitName,
        kit_slug: slug,
        signed_in: signedIn,
      });
    }
  }, [kitId, kitName, slug, signedIn]);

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
    return <GuideProblem authed={authed} client={client} />;
  }
  if (!(kit && doc)) {
    return (
      <div className="guide guide--message">
        <PageLoader label="Loading the brand guide" />
      </div>
    );
  }

  const stack = (ref: string | null | undefined) => {
    const parsed = parseFontRef(ref);
    return parsed ? `"${parsed.family}", var(--font-sans)` : undefined;
  };
  const theme = {
    ...guideTheme(doc.palette),
    "--guide-body-font": stack(body?.ref),
    "--guide-head-font": stack(headline?.ref),
    "--guide-mono-font": mono
      ? `"${parseFontRef(mono.ref)?.family ?? mono.name}", ui-monospace, monospace`
      : undefined,
  } as React.CSSProperties;

  const parts = guideParts(
    Boolean(doc.icons),
    (doc.drawings ?? []).length > 0,
    kitHasScreens(doc),
    doc.shaders.length > 0,
    hasPages,
    doc.motion.length > 0,
    {
      inUse: sectionHasSlots(doc, "In use"),
      posts: authed || livePosts.length > 0,
      references: authed,
      stationery: sectionHasSlots(doc, "Stationery") || hasGuideCards(cards),
      // A page in the Website slot, or the kit's own website, running.
      website:
        sectionHasSlots(doc, "Website") ||
        doc.websites.length > 0 ||
        Boolean(KIT_APPS[docsSlugOf(kit.name)]),
    }
  );
  const guideFor = guideForOf(authed, client);
  const lightLogo = logoFor(doc.logos, "light");

  return (
    <GuideCommentsProvider kitId={authed ? kit.id : ""}>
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
            <GuideBarActions
              authed={authed}
              client={client}
              hasPages={hasPages}
              hasPosts={livePosts.length > 0}
              kit={kit}
              onSaved={mutate}
              signedIn={signedIn}
              slug={slug}
            />
          }
          back={backOf(authed, client, kit.id)}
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
          <IconsSection set={doc.icons} />
          <DrawingsSection
            doc={doc}
            kitId={kit.id}
            onSaved={mutate}
            owner={authed}
          />
          <ImageryHub doc={doc} />
          <ScreensSection screens={doc.screens} />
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
          <StationeryHub cards={cards} doc={doc} kit={kit} />
          <InUseHub doc={doc} />
          <GuideWebsite
            doc={doc}
            kitId={kit.id}
            kitName={kit.name}
            onSaved={mutate}
            owner={authed}
          />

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

          <GuideSocialSection
            authed={authed || signedIn}
            kit={kit}
            posts={livePosts.length}
          />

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
            onDesignMd={() => void downloadDesignMd(kit.id, guideFor)}
          />

          {authed ? (
            <section className="guide-sec" id="references">
              <GuideSectionHead title="References" />
              <ReferenceSection doc={doc} />
            </section>
          ) : null}
        </main>
      </div>
    </GuideCommentsProvider>
  );
}
