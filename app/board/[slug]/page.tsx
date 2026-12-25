"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/BoardViewPage").then(
      (module) => module.BoardViewPage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
