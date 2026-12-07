import type { Metadata } from "next";
import { KitLogo } from "@/components/kit/KitLogo";
import { PasswordForm } from "@/components/PasswordForm";

export const metadata: Metadata = { title: "Forgot password · Unruly Authors" };

export default function ForgotPasswordPage() {
  return (
    <PasswordForm logo={<KitLogo className="sign-in__logo" />} mode="forgot" />
  );
}
