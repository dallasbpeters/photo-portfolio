import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { KitLogo } from "@/components/kit/KitLogo";
import { SignInForm } from "@/components/SignInForm";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const asked = await headers();
  const session = await auth().api.getSession({ headers: asked });
  if (session) {
    redirect("/wire");
  }
  return <SignInForm logo={<KitLogo className="sign-in__logo" />} />;
}
