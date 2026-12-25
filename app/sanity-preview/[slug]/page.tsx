"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/SanityPreviewPage").then(
      (module) => module.SanityPreviewPage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
