import type { Metadata } from "next";
import { ShareCardBody, shareMetadata } from "./_routes/shareCard";
import { HomePage } from "./spa-pages/HomePage";

export function generateMetadata(): Promise<Metadata> {
  return shareMetadata("/");
}

export default function Page() {
  return (
    <>
      <ShareCardBody path={"/"} />
      <HomePage />
    </>
  );
}
