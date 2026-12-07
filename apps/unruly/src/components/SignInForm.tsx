"use client";
import type { ReactNode } from "react";
import { AccountForm } from "./AccountForm";
import { LoginBackdrop } from "./LoginBackdrop";
import "./SignIn.css";

/** Sign in: the form on the left, the shader on the right. */
export function SignInForm({ logo }: { logo: ReactNode }) {
  return (
    <main className="sign-in">
      <AccountForm className="sign-in__card" logo={logo} mode="in" />
      <div className="sign-in__art">
        <LoginBackdrop />
      </div>
    </main>
  );
}
