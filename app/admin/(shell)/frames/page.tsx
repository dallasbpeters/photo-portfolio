import type { Metadata } from "next";
import { Frames } from "../_panels/panels";

export const metadata: Metadata = { title: "Frames" };

export default function Page() {
  return <Frames />;
}
