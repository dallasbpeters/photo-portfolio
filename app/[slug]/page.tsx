"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/ContentPage").then((module) => module.ContentPage),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
