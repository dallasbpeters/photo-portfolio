import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KitLogo } from "@/components/kit/KitLogo";
import { StartTeam } from "@/components/team/StartTeam";
import { requireUser } from "@/lib/auth";
import { billingState } from "@/lib/billing";
import { billingConfig } from "@/lib/settings";
import { ownerOf, teamOf } from "@/lib/team";

export const metadata: Metadata = { title: "Your team · Unruly Authors" };
export const dynamic = "force-dynamic";

/**
 * Where a signed-in person without an open team lands: start a team (and
 * pay), join one with an invite code, or, on a team whose plan isn't in
 * force, pay for it (the owner) or wait for it (a member).
 */
export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; started?: string }>;
}) {
  const me = await requireUser();
  const [{ code, started }, mine] = await Promise.all([
    searchParams,
    teamOf(me.id),
  ]);
  const logo = <KitLogo className="sign-in__logo" />;
  if (!mine) {
    const { pricing, stripeKey } = await billingConfig();
    return (
      <StartTeam
        billing={stripeKey ? pricing.team : null}
        code={code ?? ""}
        logo={logo}
        state={{ kind: "none" }}
      />
    );
  }
  const { on, paid, pricing } = await billingState(mine.team.id);
  if (!on || paid) {
    redirect("/wire");
  }
  const owner = await ownerOf(mine.team.id);
  return (
    <StartTeam
      billing={pricing.team}
      code=""
      logo={logo}
      state={
        mine.owner
          ? { kind: "unpaid", started: started === "1", team: mine.team.name }
          : {
              kind: "waiting",
              owner: owner?.name ?? "the team's owner",
              team: mine.team.name,
            }
      }
    />
  );
}
