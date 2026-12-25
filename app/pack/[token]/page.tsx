import type { Metadata } from "next";
import { SocialPack } from "../../_routes/clientPages";

export const metadata: Metadata = { title: "Social pack" };

export default function Page() {
  return <SocialPack />;
}
