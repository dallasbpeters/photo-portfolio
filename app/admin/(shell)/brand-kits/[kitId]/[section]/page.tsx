import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { kitSectionTitle } from "@/components/admin/kitEditor/kitSectionNames";
import { KitSection } from "../../../_panels/panels";

interface Props {
  params: Promise<{ section: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  return { title: `${kitSectionTitle(section) ?? "Brand kit"} · Brand kit` };
}

export default async function Page({ params }: Props) {
  const { section } = await params;
  // The overview is the kit's own address, not /overview.
  if (!(section && kitSectionTitle(section))) {
    notFound();
  }
  return <KitSection slug={section} />;
}
