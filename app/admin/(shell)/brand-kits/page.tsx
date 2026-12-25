import type { Metadata } from "next";
import { BrandKits } from "../_panels/panels";

export const metadata: Metadata = { title: "Brand kits" };

export default function Page() {
  return <BrandKits />;
}
