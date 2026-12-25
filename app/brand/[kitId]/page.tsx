"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/BrandGuidePage").then(
      (module) => module.BrandGuidePage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
