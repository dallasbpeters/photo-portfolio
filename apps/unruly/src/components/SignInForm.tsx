"use client";
import type { ReactNode } from "react";
import type { SocialProvider } from "@/lib/socialProviders";
import { AccountForm } from "./AccountForm";
import { LoginBackdrop } from "./LoginBackdrop";
import "./SignIn.css";

/** Sign in: the form on the left, the shader on the right. */
export function SignInForm({
  logo,
  next,
  problem,
  social,
}: {
  logo: ReactNode;
  /** Where to go once signed in (lib/safeNext). */
  next: string;
  problem: string | null;
  social: readonly SocialProvider[];
}) {
  return (
    <main className="sign-in">
      <AccountForm
        className="sign-in__card"
        logo={logo}
        mode="in"
        next={next}
        problem={problem}
        social={social}
      />
      <div className="sign-in__art">
        <LoginBackdrop />
      </div>
    </main>
  );
}
