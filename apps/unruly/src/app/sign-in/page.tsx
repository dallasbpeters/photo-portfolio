import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { KitLogo } from "@/components/kit/KitLogo";
import { SignInForm } from "@/components/SignInForm";
import { auth } from "@/lib/auth";
import { safeNext } from "@/lib/safeNext";

export const dynamic = "force-dynamic";

/** Sign in, then on to ?next= (a page here) or the Wire. */
export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [asked, { next }] = await Promise.all([headers(), searchParams]);
  const to = safeNext(next);
  const session = await auth().api.getSession({ headers: asked });
  if (session) {
    redirect(to);
  }
  return <SignInForm logo={<KitLogo className="sign-in__logo" />} next={to} />;
}
