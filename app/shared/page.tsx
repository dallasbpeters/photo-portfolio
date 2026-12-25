import type { Metadata } from "next";
import { Shared } from "../_routes/clientPages";

export const metadata: Metadata = { title: "Your work" };

export default function Page() {
  return <Shared />;
}
