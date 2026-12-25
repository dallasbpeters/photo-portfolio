import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShellClient } from "./_panels/AdminShellClient";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: { default: "Admin", template: "%s · Admin" },
};

/**
 * Every admin section shares this one shell (bar, rail, sign-in check), which
 * stays mounted as the sections change. The canvas editor and a brand kit's
 * guide and social pages are full screen and sit outside it, as before.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShellClient>{children}</AdminShellClient>;
}
