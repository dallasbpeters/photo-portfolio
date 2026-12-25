import type { Metadata } from "next";
import { Invoices } from "../_panels/panels";

export const metadata: Metadata = { title: "Invoices" };

export default function Page() {
  return <Invoices />;
}
