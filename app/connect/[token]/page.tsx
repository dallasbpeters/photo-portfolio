import type { Metadata } from "next";
import { ConnectAccounts } from "../../_routes/clientPages";
import { ShareCardBody, shareMetadata } from "../../_routes/shareCard";

interface Props {
  params: Promise<{ token: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  return shareMetadata(`/connect/${token}`);
}

export default async function Page({ params }: Props) {
  const { token } = await params;
  return (
    <>
      <ShareCardBody path={`/connect/${token}`} />
      <ConnectAccounts />
    </>
  );
}
