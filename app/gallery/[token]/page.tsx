import type { Metadata } from "next";
import { Gallery } from "../../_routes/clientPages";

export const metadata: Metadata = { title: "Gallery" };

export default function Page() {
  return <Gallery />;
}
