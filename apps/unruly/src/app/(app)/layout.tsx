import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { KitLogo } from "@/components/kit/KitLogo";
import { Nav } from "@/components/Nav";
import { requireUser } from "@/lib/auth";
import { teamActive } from "@/lib/billing";
import { myDrafts, myProfile } from "@/lib/data";
import { teamOf } from "@/lib/team";
import { myBrief } from "@/stories/load";

export const dynamic = "force-dynamic";

/**
 * The frame every screen sits in, for a signed-in person on a team whose
 * plan is in force. Anyone else goes to /start: to start a team, join one
 * with a code, or pay. An admin runs the site, so needs no team.
 */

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
  const mine = await teamOf(me.id);
  const admin = me.role === "admin";
  const paidUp = mine ? await teamActive(mine.team.id) : false;
  if (!(admin || paidUp)) {
    redirect("/start");
  }
  const [profile, drafts, brief] = await Promise.all([
    myProfile(),
    myDrafts(),
    myBrief(),
  ]);
  const open = drafts.filter((d) => d.status !== "posted").length;
  return (
    <div className="app">
      <Nav
        admin={admin}
        logo={<KitLogo className="nav__logo" />}
        open={open}
        owner={mine?.owner ?? false}
        teamless={!mine}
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
