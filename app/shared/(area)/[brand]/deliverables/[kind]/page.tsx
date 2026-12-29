import type { Metadata } from "next";
import { DeliverableKindPage } from "../../../../../_routes/clientArea";

const TITLES: Record<string, string> = {
  made: "Flyers, posters and more",
  print: "Print",
  slides: "Slides",
  social: "Social",
  stationery: "Cards and letterheads",
};

interface Props {
  params: Promise<{ kind: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params;
  return { title: TITLES[kind] ?? "Deliverables" };
}

export default async function Page({ params }: Props) {
  const { kind } = await params;
  return <DeliverableKindPage kind={kind} />;
}
