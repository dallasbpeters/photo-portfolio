import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { KitLogo } from "@/components/kit/KitLogo";
import { SignInForm } from "@/components/SignInForm";
import { auth, discordReady } from "@/lib/auth";
import { safeNext } from "@/lib/safeNext";

export const dynamic = "force-dynamic";

/** What a failed trip to Discord says (Better Auth's ?error=). */
const DISCORD_PROBLEM =
  "Discord didn't sign you in. If your Discord email isn't verified, verify it there first, then try again.";

/** Sign in, then on to ?next= (a page here) or the Wire. */
export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; problem?: string }>;
}) {
  const [asked, { error, next, problem }] = await Promise.all([
    headers(),
    searchParams,
  ]);
  const to = safeNext(next);
  const session = await auth().api.getSession({ headers: asked });
  if (session) {
    redirect(to);
  }
  return (
    <SignInForm
      discord={discordReady()}
      logo={<KitLogo className="sign-in__logo" />}
      next={to}
      problem={problem === "discord" || error ? DISCORD_PROBLEM : null}
    />
  );
}
