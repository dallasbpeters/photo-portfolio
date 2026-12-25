"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/BoardPresentPage").then(
      (module) => module.BoardPresentPage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
