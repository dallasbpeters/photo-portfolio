"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () => import("@/app/spa-pages/LegalPage").then((module) => module.LegalPage),
  { ssr: false }
);

export default function Page() {
  return <RoutePage kind="privacy" />;
}
