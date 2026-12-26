import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClientGate } from "../../_routes/clientArea";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: { default: "Your work", template: "%s · Your work" },
};

/**
 * The client area: the sign-in check, what is shared with the client
 * (loaded once), and the menu, around every page (ClientGate.tsx).
 */
export default function ClientAreaLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <ClientGate>{children}</ClientGate>;
}
