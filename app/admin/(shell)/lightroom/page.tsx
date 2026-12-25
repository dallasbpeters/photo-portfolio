import type { Metadata } from "next";
import { Lightroom } from "../_panels/panels";

export const metadata: Metadata = { title: "Lightroom" };

export default function Page() {
  return <Lightroom />;
}
