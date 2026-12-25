"use client";

import dynamic from "next/dynamic";
import { Suspense, ViewTransition } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { SWRConfig } from "swr";
import { Skeleton } from "@/components/ui/skeleton";
import { SiteSettingsProvider } from "../../theme/SiteSettingsProvider";

const AdminPage = dynamic(
  () => import("../../spa-pages/AdminPage").then((module) => module.AdminPage),
  { ssr: false }
);

const BoardPage = dynamic(
  () => import("../../spa-pages/BoardPage").then((module) => module.BoardPage),
  { ssr: false }
);

const BrandGuidePage = dynamic(
  () =>
    import("../../spa-pages/BrandGuidePage").then(
      (module) => module.BrandGuidePage
    ),
  { ssr: false }
);

const SocialPostsPage = dynamic(
  () =>
    import("../../spa-pages/SocialPostsPage").then(
      (module) => module.SocialPostsPage
    ),
  { ssr: false }
);

export default function AdminExperience() {
  return (
    <SWRConfig
      value={{
        dedupingInterval: 10_000,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
      }}
    >
      <SiteSettingsProvider>
        <BrowserRouter>
          <Suspense
            fallback={
              <ViewTransition default="none" exit="slide-down">
                <Skeleton />
              </ViewTransition>
            }
          >
            <Routes>
              <ViewTransition
                default="none"
                enter={{
                  default: "none",
                  "nav-back": "nav-back",
                  "nav-forward": "nav-forward",
                }}
                exit={{
                  default: "none",
                  "nav-back": "nav-back",
                  "nav-forward": "nav-forward",
                }}
              >
                <Route element={<BoardPage />} path="/admin/boards/:boardId" />

                <Route
                  element={<BrandGuidePage />}
                  path="/admin/brand-kits/:kitId/guide"
                />
                <Route
                  element={<SocialPostsPage />}
                  path="/admin/brand-kits/:kitId/social"
                />
                <Route element={<AdminPage />} path="/admin/*" />
              </ViewTransition>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </SiteSettingsProvider>
    </SWRConfig>
  );
}
