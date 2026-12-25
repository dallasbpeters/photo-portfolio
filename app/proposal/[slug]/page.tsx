"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/ProposalPage").then(
      (module) => module.ProposalPage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
