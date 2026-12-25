"use client";

import dynamic from "next/dynamic";

const HomeExperience = dynamic(() => import("../_components/Home"), {
  ssr: false,
});

/** Existing public SPA routes use Next's dynamic route as their entry point. */
export default function PublicRoute() {
  return <HomeExperience />;
}
