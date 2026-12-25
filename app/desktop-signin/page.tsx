import type { Metadata } from "next";
import { DesktopSignIn } from "../_routes/clientPages";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return <DesktopSignIn />;
}
