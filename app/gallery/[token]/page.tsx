"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/GalleryPage").then((module) => module.GalleryPage),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
