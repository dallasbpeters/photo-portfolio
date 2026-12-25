"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/SocialPackPage").then((module) => module.default),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
