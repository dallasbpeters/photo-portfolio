"use client";

import dynamic from "next/dynamic";
import { startLiveSite } from "@/sites/liveSiteEarly";
import Loading from "../loading";

/*
 * The pages that draw only in the browser: they read the window, local
 * storage or a canvas as they render. Each route's page.tsx is a server
 * component (it carries the page's title and share card) and renders one of
 * these.
 */

export const Content = dynamic(
  () => import("@/app/spa-pages/ContentPage").then((m) => m.ContentPage),
  { loading: Loading, ssr: false }
);

export const Board = dynamic(
  () => import("@/app/spa-pages/BoardPage").then((m) => m.BoardPage),
  { loading: Loading, ssr: false }
);

export const BrandGuide = dynamic(
  () => import("@/app/spa-pages/BrandGuidePage").then((m) => m.BrandGuidePage),
  { loading: Loading, ssr: false }
);

export const SocialPosts = dynamic(
  () =>
    import("@/app/spa-pages/SocialPostsPage").then((m) => m.SocialPostsPage),
  { loading: Loading, ssr: false }
);

export const BoardView = dynamic(
  () => import("@/app/spa-pages/BoardViewPage").then((m) => m.BoardViewPage),
  { loading: Loading, ssr: false }
);

export const BoardPresent = dynamic(
  () =>
    import("@/app/spa-pages/BoardPresentPage").then((m) => m.BoardPresentPage),
  { loading: Loading, ssr: false }
);

export const ConnectAccounts = dynamic(
  () => import("@/app/spa-pages/ConnectAccountsPage").then((m) => m.default),
  { loading: Loading, ssr: false }
);

export const Contract = dynamic(
  () => import("@/app/spa-pages/ContractPage").then((m) => m.ContractPage),
  { loading: Loading, ssr: false }
);

export const DesktopSignIn = dynamic(
  () =>
    import("@/app/spa-pages/DesktopSignInPage").then(
      (m) => m.DesktopSignInPage
    ),
  { loading: Loading, ssr: false }
);

export const FeedbackSignIn = dynamic(
  () =>
    import("@/components/feedback/FeedbackSignIn").then(
      (m) => m.FeedbackSignIn
    ),
  { loading: Loading, ssr: false }
);

export const Gallery = dynamic(
  () => import("@/app/spa-pages/GalleryPage").then((m) => m.GalleryPage),
  { loading: Loading, ssr: false }
);

export const SocialPack = dynamic(
  () => import("@/app/spa-pages/SocialPackPage").then((m) => m.default),
  { loading: Loading, ssr: false }
);

export const Photo = dynamic(
  () => import("@/app/spa-pages/PhotoPage").then((m) => m.PhotoPage),
  { loading: Loading, ssr: false }
);

export const Legal = dynamic(
  () => import("@/app/spa-pages/LegalPage").then((m) => m.LegalPage),
  { loading: Loading, ssr: false }
);

export const Proposal = dynamic(
  () => import("@/app/spa-pages/ProposalPage").then((m) => m.ProposalPage),
  { loading: Loading, ssr: false }
);

export const ResetPassword = dynamic(
  () =>
    import("@/app/spa-pages/ResetPasswordPage").then(
      (m) => m.ResetPasswordPage
    ),
  { loading: Loading, ssr: false }
);

export const Resume = dynamic(
  () => import("@/app/spa-pages/ResumePage").then((m) => m.ResumePage),
  { loading: Loading, ssr: false }
);

export const ReviewMerge = dynamic(
  () =>
    import("@/app/spa-pages/ReviewMergePage").then((m) => m.ReviewMergePage),
  { loading: Loading, ssr: false }
);

export const Review = dynamic(
  () => import("@/app/spa-pages/ReviewPage").then((m) => m.ReviewPage),
  { loading: Loading, ssr: false }
);

export const SanityPreview = dynamic(
  () =>
    import("@/app/spa-pages/SanityPreviewPage").then(
      (m) => m.SanityPreviewPage
    ),
  { loading: Loading, ssr: false }
);

/**
 * A live site's page data is asked for as soon as its code starts loading,
 * not after it has arrived and drawn: they then load side by side.
 */
export const LiveSite = dynamic(
  () => {
    startLiveSite(window.location.pathname);
    return import("@/app/spa-pages/LiveSitePage").then((m) => m.LiveSitePage);
  },
  { loading: Loading, ssr: false }
);
