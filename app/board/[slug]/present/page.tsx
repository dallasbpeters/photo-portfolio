import type { Metadata } from "next";
import { BoardPresent } from "../../../_routes/clientPages";
import { ShareCardBody, shareMetadata } from "../../../_routes/shareCard";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return shareMetadata(`/board/${slug}/present`);
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return (
    <>
      <ShareCardBody path={`/board/${slug}/present`} />
      <BoardPresent />
    </>
  );
}
