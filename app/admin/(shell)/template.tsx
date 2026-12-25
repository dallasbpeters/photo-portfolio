import { ViewTransition } from "react";
import { PAGE_TRANSITION } from "@/lib/pageTransition";

/**
 * The root template does not remount between admin sections (they share the
 * admin layout), so this one does: the panel fades, the rail stays put.
 */
const BY_TYPE = { [PAGE_TRANSITION]: "page-change", default: "none" };

export default function AdminTemplate({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ViewTransition default="none" enter={BY_TYPE} exit={BY_TYPE}>
      {children}
    </ViewTransition>
  );
}
