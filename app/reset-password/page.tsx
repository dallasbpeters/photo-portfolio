"use client";

import dynamic from "next/dynamic";

const RoutePage = dynamic(
  () =>
    import("@/app/spa-pages/ResetPasswordPage").then(
      (module) => module.ResetPasswordPage
    ),
  { ssr: false }
);

export default function Page() {
  return <RoutePage />;
}
