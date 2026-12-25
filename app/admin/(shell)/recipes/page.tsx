import type { Metadata } from "next";
import { Recipes } from "../_panels/panels";

export const metadata: Metadata = { title: "Recipes" };

export default function Page() {
  return <Recipes />;
}
