import type { Metadata } from "next";
import { SocialPosts } from "../../../../_routes/clientPages";
import { ShareCardBody, shareMetadata } from "../../../../_routes/shareCard";

interface Props {
  params: Promise<{ kitId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kitId } = await params;
  return shareMetadata(`/admin/brand-kits/${kitId}/social`);
}

export default async function Page({ params }: Props) {
  const { kitId } = await params;
  return (
    <>
      <ShareCardBody path={`/admin/brand-kits/${kitId}/social`} />
      <SocialPosts />
    </>
  );
}
