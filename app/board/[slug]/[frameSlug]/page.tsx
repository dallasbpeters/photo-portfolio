import type { Metadata } from "next";
import { BoardView } from "../../../_routes/clientPages";
import { ShareCardBody, shareMetadata } from "../../../_routes/shareCard";

interface Props {
  params: Promise<{ slug: string; frameSlug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, frameSlug } = await params;
  return shareMetadata(`/board/${slug}/${frameSlug}`);
}

export default async function Page({ params }: Props) {
  const { slug, frameSlug } = await params;
  return (
    <>
      <ShareCardBody path={`/board/${slug}/${frameSlug}`} />
      <BoardView />
    </>
  );
}
