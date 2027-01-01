"use client";

import dynamic from "next/dynamic";
import { PanelLoading } from "./PanelLoading";

/*
 * Each section of the admin, loaded only in the browser and only when opened.
 * The panels read the window as they draw, so the server leaves them to the
 * client; the shell around them (layout.tsx) stays put.
 */

export const Agents = dynamic(
  () => import("@/components/admin/AgentsPanel").then((m) => m.AgentsPanel),
  { loading: PanelLoading, ssr: false }
);

export const Boards = dynamic(
  () => import("@/components/admin/BoardsPanel").then((m) => m.BoardsPanel),
  { loading: PanelLoading, ssr: false }
);

export const BrandKits = dynamic(
  () =>
    import("@/components/admin/BrandKitsPanel").then((m) => m.BrandKitsPanel),
  { loading: PanelLoading, ssr: false }
);

export const Collections = dynamic(
  () =>
    import("@/components/admin/CollectionsPanel").then(
      (m) => m.CollectionsPanel
    ),
  { loading: PanelLoading, ssr: false }
);

export const Comments = dynamic(
  () => import("@/components/admin/CommentsPanel").then((m) => m.CommentsPanel),
  { loading: PanelLoading, ssr: false }
);

export const Covers = dynamic(
  () => import("@/components/admin/CoversPanel").then((m) => m.CoversPanel),
  { loading: PanelLoading, ssr: false }
);

export const Frames = dynamic(
  () =>
    import("@/components/admin/FramesInventory").then((m) => m.FramesInventory),
  { loading: PanelLoading, ssr: false }
);

export const Invoices = dynamic(
  () => import("@/components/admin/InvoicesPanel").then((m) => m.InvoicesPanel),
  { loading: PanelLoading, ssr: false }
);

export const Library = dynamic(
  () => import("@/components/admin/AssetLibrary").then((m) => m.AssetLibrary),
  { loading: PanelLoading, ssr: false }
);

export const Lightroom = dynamic(
  () =>
    import("@/components/admin/LightroomPanel").then((m) => m.LightroomPanel),
  { loading: PanelLoading, ssr: false }
);

export const Models = dynamic(
  () => import("@/components/admin/ModelsPanel").then((m) => m.ModelsPanel),
  { loading: PanelLoading, ssr: false }
);

export const PageEdit = dynamic(
  () => import("@/components/admin/PageEditPage").then((m) => m.PageEditPage),
  { loading: PanelLoading, ssr: false }
);

export const Pages = dynamic(
  () => import("@/components/admin/PagesPanel").then((m) => m.PagesPanel),
  { loading: PanelLoading, ssr: false }
);

export const People = dynamic(
  () => import("@/components/admin/PeoplePanel").then((m) => m.PeoplePanel),
  { loading: PanelLoading, ssr: false }
);

export const Proposals = dynamic(
  () =>
    import("@/components/admin/ProposalsPanel").then((m) => m.ProposalsPanel),
  { loading: PanelLoading, ssr: false }
);

export const ProposalEdit = dynamic(
  () =>
    import("@/components/admin/ProposalEditPage").then(
      (m) => m.ProposalEditPage
    ),
  { loading: PanelLoading, ssr: false }
);

export const Recipes = dynamic(
  () => import("@/components/admin/RecipesPanel").then((m) => m.RecipesPanel),
  { loading: PanelLoading, ssr: false }
);

export const ResumeEdit = dynamic(
  () =>
    import("@/components/admin/ResumeEditPage").then((m) => m.ResumeEditPage),
  { loading: PanelLoading, ssr: false }
);

export const Resumes = dynamic(
  () => import("@/components/admin/ResumesPanel").then((m) => m.ResumesPanel),
  { loading: PanelLoading, ssr: false }
);

export const ReviewEdit = dynamic(
  () =>
    import("@/components/admin/ReviewEditPage").then((m) => m.ReviewEditPage),
  { loading: PanelLoading, ssr: false }
);

export const Reviews = dynamic(
  () => import("@/components/admin/ReviewsPanel").then((m) => m.ReviewsPanel),
  { loading: PanelLoading, ssr: false }
);

export const Photos = dynamic(
  () => import("@/components/Admin").then((m) => m.Admin),
  { loading: PanelLoading, ssr: false }
);

export const Settings = dynamic(
  () => import("./SettingsPanel").then((m) => m.SettingsPanel),
  { loading: PanelLoading, ssr: false }
);

/** One brand kit's pages, around the page open (brand-kits/[kitId]). */
export const KitEditorLayout = dynamic(
  () =>
    import("@/components/admin/kitEditor/KitEditorLayout").then(
      (m) => m.KitEditorLayout
    ),
  { loading: PanelLoading, ssr: false }
);

/** One page of a brand kit, inside KitEditorLayout. */
export const KitSection = dynamic(
  () =>
    import("@/components/admin/kitEditor/KitSectionPage").then(
      (m) => m.KitSectionPage
    ),
  { loading: PanelLoading, ssr: false }
);
