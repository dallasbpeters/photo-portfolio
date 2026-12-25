"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () => import("@/app/spa-pages/PhotoPage").then((module) => module.PhotoPage),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
