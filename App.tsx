import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AgentationTool } from "./components/AgentationTool";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { ExtensionCollections } from "./components/ExtensionCollections";
import { lazyRoute } from "./lib/lazyRoute";
import { HomePage } from "./spa-pages/HomePage";
import { SiteSettingsProvider } from "./theme/SiteSettingsProvider";
import { SiteUiMarker } from "./theme/SiteUiMarker";

/**
 * Only the gallery ships in the entry bundle.
 *
 * The admin pulls in the CMS editor (TipTap and ProseMirror) and the WebGL
 * darkroom, which together dwarf the public site. Splitting them behind their
 * routes means a visitor looking at photographs never downloads the tools for
 * editing them.
 */
const AdminPage = lazyRoute(() =>
  import("./spa-pages/AdminPage").then((m) => ({ default: m.AdminPage }))
);
const SharedPage = lazyRoute(() =>
  import("./spa-pages/SharedPage").then((m) => ({ default: m.SharedPage }))
);
const ResetPasswordPage = lazyRoute(() =>
  import("./spa-pages/ResetPasswordPage").then((m) => ({
    default: m.ResetPasswordPage,
  }))
);
const PhotoPage = lazyRoute(() =>
  import("./spa-pages/PhotoPage").then((m) => ({ default: m.PhotoPage }))
);
const BoardPage = lazyRoute(() =>
  import("./spa-pages/BoardPage").then((m) => ({ default: m.BoardPage }))
);
const BrandGuidePage = lazyRoute(() =>
  import("./spa-pages/BrandGuidePage").then((m) => ({
    default: m.BrandGuidePage,
  }))
);
const SocialPostsPage = lazyRoute(() =>
  import("./spa-pages/SocialPostsPage").then((m) => ({
    default: m.SocialPostsPage,
  }))
);
const LiveSitePage = lazyRoute(() =>
  import("./spa-pages/LiveSitePage").then((m) => ({ default: m.LiveSitePage }))
);
const SanityPreviewPage = lazyRoute(() =>
  import("./spa-pages/SanityPreviewPage").then((m) => ({
    default: m.SanityPreviewPage,
  }))
);
const BoardViewPage = lazyRoute(() =>
  import("./spa-pages/BoardViewPage").then((m) => ({
    default: m.BoardViewPage,
  }))
);
const SocialPackPage = lazyRoute(() => import("./spa-pages/SocialPackPage"));
const GalleryPage = lazyRoute(() =>
  import("./spa-pages/GalleryPage").then((m) => ({ default: m.GalleryPage }))
);
const ConnectAccountsPage = lazyRoute(
  () => import("./spa-pages/ConnectAccountsPage")
);
const BoardPresentPage = lazyRoute(() =>
  import("./spa-pages/BoardPresentPage").then((m) => ({
    default: m.BoardPresentPage,
  }))
);
const ContentPage = lazyRoute(() =>
  import("./spa-pages/ContentPage").then((m) => ({ default: m.ContentPage }))
);
const LegalPage = lazyRoute(() =>
  import("./spa-pages/LegalPage").then((m) => ({ default: m.LegalPage }))
);
const ReviewPage = lazyRoute(() =>
  import("./spa-pages/ReviewPage").then((m) => ({ default: m.ReviewPage }))
);
const ReviewMergePage = lazyRoute(() =>
  import("./spa-pages/ReviewMergePage").then((m) => ({
    default: m.ReviewMergePage,
  }))
);
const ContractPage = lazyRoute(() =>
  import("./spa-pages/ContractPage").then((m) => ({ default: m.ContractPage }))
);
const DesktopSignInPage = lazyRoute(() =>
  import("./spa-pages/DesktopSignInPage").then((m) => ({
    default: m.DesktopSignInPage,
  }))
);
const ResumePage = lazyRoute(() =>
  import("./spa-pages/ResumePage").then((m) => ({ default: m.ResumePage }))
);
const ProposalPage = lazyRoute(() =>
  import("./spa-pages/ProposalPage").then((m) => ({ default: m.ProposalPage }))
);

/** Deliberately blank: a spinner that flashes for 80ms reads worse than nothing. */
/**
 * ~/Brand Kits kept in step with the kits: only inside the desktop app,
 * loaded only there, so the site's visitors never download it.
 */
const KitSync = lazyRoute(() =>
  import("./boards/brand/kitSync/KitSync").then((m) => ({
    default: m.KitSync,
  }))
);

const RouteFallback = () => (
  <div aria-hidden className="min-h-screen bg-background" />
);

export default function App() {
  return (
    <AppErrorBoundary>
      <SiteSettingsProvider>
        <BrowserRouter>
          <SiteUiMarker />
          {window.photosDesktop?.kitSync ? (
            <Suspense fallback={null}>
              <KitSync />
            </Suspense>
          ) : null}
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route element={<HomePage />} path="/" />
              {/* Splat: the admin routes its own sections (photos, moodboards,
                pages, settings) so they share one shell and one login gate.
                The board editor below still wins for /admin/boards/:id, which
                ranks above a splat. */}
              <Route element={<AdminPage />} path="/admin/*" />
              {/* Before /:slug, and more specific than /admin, so a board keeps
                its own URL and survives a reload. */}
              <Route element={<BoardPage />} path="/admin/boards/:boardId" />
              {/* A kit as a full-page guide, outside the admin shell. */}
              <Route
                element={<BrandGuidePage />}
                path="/admin/brand-kits/:kitId/guide"
              />
              {/* The same, at its short address (config/kitSlug.ts). */}
              <Route element={<BrandGuidePage />} path="/brand/:kitId" />
              <Route
                element={<SocialPostsPage />}
                path="/brand/:kitId/social"
              />
              {/* The kit's social posts, listed and edited off the canvas. */}
              <Route
                element={<SocialPostsPage />}
                path="/admin/brand-kits/:kitId/social"
              />
              <Route element={<ResetPasswordPage />} path="/reset-password" />
              {/* What a client sees: their shared work, never the admin. */}
              <Route element={<SharedPage />} path="/shared" />
              <Route element={<BrandGuidePage />} path="/shared/brand/:kitId" />
              {/* The desktop app's Google sign-in, opened in the browser. */}
              <Route element={<DesktopSignInPage />} path="/desktop-signin" />
              <Route element={<PhotoPage />} path="/photo/:id" />
              <Route element={<BoardViewPage />} path="/board/:slug" />
              <Route element={<LiveSitePage />} path="/s/:site" />
              <Route element={<LiveSitePage />} path="/s/:site/:page" />
              <Route element={<LiveSitePage />} path="/s/:site/:page/:item" />
              <Route element={<SanityPreviewPage />} path="/sanity-preview" />
              <Route
                element={<SanityPreviewPage />}
                path="/sanity-preview/:slug"
              />
              <Route
                element={<SanityPreviewPage />}
                path="/sanity-preview/:boardId/:frameId"
              />
              {/* The board as slides. A static segment, so the router ranks it
                above the frame route below whatever a frame is named. */}
              <Route
                element={<BoardPresentPage />}
                path="/board/:slug/present"
              />
              {/* A frame on a published board, at its own address. The same page:
                it reads the extra segment and opens that frame, so the board is
                still behind the viewer and closing it is a navigation rather
                than a reload. */}
              <Route
                element={<BoardViewPage />}
                path="/board/:slug/:frameSlug"
              />
              {/* Reserved before the CMS splat: a legal page must never be
                shadowed by a page with the same slug. */}
              {/* Its own prefix, so a proposal's address can never shadow a
                CMS page or the admin. */}
              <Route element={<ProposalPage />} path="/proposal/:slug" />
              {/* A resume at its own address (config/resume.ts). */}
              <Route element={<ResumePage />} path="/resume/:slug" />
              <Route element={<ReviewPage />} path="/review/:slug" />
              <Route element={<SocialPackPage />} path="/pack/:token" />
              <Route element={<GalleryPage />} path="/gallery/:token" />
              <Route element={<ConnectAccountsPage />} path="/connect/:token" />
              <Route element={<ReviewMergePage />} path="/review/:slug/merge" />
              <Route element={<ContractPage />} path="/contract/:id" />
              <Route element={<LegalPage kind="privacy" />} path="/privacy" />
              <Route element={<LegalPage kind="terms" />} path="/terms" />
              {/* Last: a CMS slug must never shadow a built-in route. The API also
                refuses reserved slugs, so both ends enforce it. */}
              <Route element={<ContentPage />} path="/:slug" />
            </Routes>
          </Suspense>
          <ExtensionCollections />
          <Analytics />
          <SpeedInsights />
          <AgentationTool />
        </BrowserRouter>
      </SiteSettingsProvider>
    </AppErrorBoundary>
  );
}
