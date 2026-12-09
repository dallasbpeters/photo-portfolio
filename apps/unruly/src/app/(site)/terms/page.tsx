import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";
import { TERMS } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms of Service · Unruly Authors",
};

export default function TermsPage() {
  return <LegalPage sections={TERMS} title="Terms of Service" />;
}
