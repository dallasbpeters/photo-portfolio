import type { Metadata } from "next";
import { Contract } from "../../_routes/clientPages";

export const metadata: Metadata = { title: "Agreement" };

export default function Page() {
  return <Contract />;
}
