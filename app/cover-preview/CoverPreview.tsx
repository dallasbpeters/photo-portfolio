"use client";

import dynamic from "next/dynamic";

/** Never merged: the Covers page with made-up data, to look at its layout. */
export const CoverPreview = dynamic(
  () => import("./CoverPreviewPage").then((m) => m.CoverPreviewPage),
  { ssr: false }
);
