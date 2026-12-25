"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import Loading from "../../../loading";

/** The shell reads the window and local storage, so it draws in the browser. */
const AdminShell = dynamic(
  () => import("@/app/spa-pages/AdminPage").then((m) => m.AdminShell),
  { loading: Loading, ssr: false }
);

export function AdminShellClient({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
