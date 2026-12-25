import type { Metadata } from "next";
import { Reviews } from "../../_panels/panels";

export const metadata: Metadata = { title: "Reviews" };

export default function Page() {
  return <Reviews />;
}
