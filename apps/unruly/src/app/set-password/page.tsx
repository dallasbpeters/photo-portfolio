import type { Metadata } from "next";
import { KitLogo } from "@/components/kit/KitLogo";
import { PasswordForm } from "@/components/PasswordForm";

export const metadata: Metadata = { title: "Set password · Unruly Authors" };
export const dynamic = "force-dynamic";

/**
 * Where a password link lands: Better Auth checks the link, then sends the
 * person here with ?token=…, or with ?error=INVALID_TOKEN when it was bad.
 */
export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; token?: string }>;
}) {
  const { error, token } = await searchParams;
  return (
    <PasswordForm
      logo={<KitLogo className="sign-in__logo" />}
      mode="set"
      token={error ? null : (token ?? null)}
    />
  );
}
