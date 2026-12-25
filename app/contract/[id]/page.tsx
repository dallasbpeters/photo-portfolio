"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/ContractPage").then(
      (module) => module.ContractPage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
