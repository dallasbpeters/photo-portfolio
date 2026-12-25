import type { Metadata } from "next";
import { Photo } from "../../_routes/clientPages";
import { ShareCardBody, shareMetadata } from "../../_routes/shareCard";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return shareMetadata(`/photo/${id}`);
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return (
    <>
      <ShareCardBody path={`/photo/${id}`} />
      <Photo />
    </>
  );
}
