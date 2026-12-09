import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";
import { PRIVACY } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy Policy · Unruly Authors" };

export default function PrivacyPage() {
  return <LegalPage sections={PRIVACY} title="Privacy Policy" />;
}
