"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/ResumePage").then((module) => module.ResumePage),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
