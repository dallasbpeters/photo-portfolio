import type { Metadata } from "next";
import { BrandGuide } from "../../../_routes/clientPages";

export const metadata: Metadata = { title: "Brand guide" };

export default function Page() {
  return <BrandGuide />;
}
