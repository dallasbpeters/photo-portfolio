import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { KitLogo } from "@/components/kit/KitLogo";
import { SignInForm } from "@/components/SignInForm";
import { auth, socialReady } from "@/lib/auth";
import { safeNext } from "@/lib/safeNext";
import { PROVIDER_NAMES, type SocialProvider } from "@/lib/socialProviders";

export const dynamic = "force-dynamic";

/** What a failed trip to Discord or Google says. */
const problemOf = (provider: string | undefined, error: string | undefined) => {
  const name =
    PROVIDER_NAMES[provider as SocialProvider] ?? (error ? "That sign-in" : "");
  return name
    ? `${name} didn't sign you in. If your email there isn't verified, verify it first, then try again.`
    : null;
};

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
      logo={<KitLogo className="sign-in__logo" />}
      next={to}
      problem={problemOf(problem, error)}
      social={socialReady()}
    />
  );
}
