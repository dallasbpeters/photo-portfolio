"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/LiveSitePage").then(
      (module) => module.LiveSitePage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
