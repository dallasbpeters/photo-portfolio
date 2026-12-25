"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/SharedPage").then((module) => module.SharedPage),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
