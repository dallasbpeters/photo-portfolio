"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/DesktopSignInPage").then(
      (module) => module.DesktopSignInPage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
