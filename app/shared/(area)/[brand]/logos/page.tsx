import type { Metadata } from "next";
import { LogosPage } from "../../../../_routes/clientArea";

export const metadata: Metadata = { title: "Logo selection" };

export default function Page() {
  return <LogosPage />;
}
