"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () => import("@/app/spa-pages/BoardPage").then((module) => module.BoardPage),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
