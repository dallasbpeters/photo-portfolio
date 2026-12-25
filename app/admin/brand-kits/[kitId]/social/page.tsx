"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/SocialPostsPage").then(
      (module) => module.SocialPostsPage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
