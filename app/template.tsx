import { ViewTransition } from "react";
import { PAGE_TRANSITION } from "@/lib/pageTransition";

/**
 * A template remounts on every navigation, so its enter and exit fire where a
 * layout's never would. Only a move to another page animates, and only
 * briefly: a search or filter written to the address stays put, as does a
 * refresh, which carry no transition type.
 */
const BY_TYPE = {
  [PAGE_TRANSITION]: "page-change",
  default: "none",
};

export default function Template({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ViewTransition default="none" enter={BY_TYPE} exit={BY_TYPE}>
      {children}
    </ViewTransition>
  );
}
