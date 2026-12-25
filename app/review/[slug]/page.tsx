"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/ReviewPage").then((module) => module.ReviewPage),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
