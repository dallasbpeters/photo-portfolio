import Link from "next/link";
import type { ReactNode } from "react";
import { KitLogo } from "@/components/kit/KitLogo";
import { Nav } from "@/components/Nav";
import { requireUser } from "@/lib/auth";
import { myDrafts, myProfile } from "@/lib/data";
import { loadBrief } from "@/stories/load";

export const dynamic = "force-dynamic";

/** The frame every screen sits in, for a signed-in person only. */

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

const today = () =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    weekday: "short",
    year: "numeric",
  }).format(new Date());

export default async function AppLayout({ children }: { children: ReactNode }) {
  const me = await requireUser();
  const [profile, drafts, brief] = await Promise.all([
    myProfile(),
    myDrafts(),
    loadBrief(),
  ]);
  const open = drafts.filter((d) => d.status !== "posted").length;
  return (
    <div className="app">
      <Nav
        admin={me.role === "admin"}
        logo={<KitLogo className="nav__logo" />}
        open={open}
      />
      <div className="main">
        <header className="bar">
          <span>
            {today()} · {profile.topics[0] ?? "Your topics"} ·{" "}
            {brief.stories.length} stories
          </span>
          <Link className="bar__who" href="/voice">
            <span>{profile.name}</span>
            <span aria-hidden className="avatar">
              {initials(profile.name)}
            </span>
          </Link>
        </header>
        {children}
      </div>
    </div>
  );
}
