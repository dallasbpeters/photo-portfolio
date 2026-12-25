import type { Metadata } from "next";
import { BrandGuide } from "../../_routes/clientPages";
import { ShareCardBody, shareMetadata } from "../../_routes/shareCard";

interface Props {
  params: Promise<{ kitId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kitId } = await params;
  return shareMetadata(`/brand/${kitId}`);
}

export default async function Page({ params }: Props) {
  const { kitId } = await params;
  return (
    <>
      <ShareCardBody path={`/brand/${kitId}`} />
      <BrandGuide />
    </>
  );
}
