"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/ReviewMergePage").then(
      (module) => module.ReviewMergePage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
