"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Toaster, toast } from "sonner";
import { clientAuthApi } from "../../../services/clientAuthService";
import { authStorage } from "../../../services/portfolioService";
import { sharingApi } from "../../../services/sharingService";
import { useSiteSettings } from "../../../theme/SiteSettingsProvider";
import { AdminThemeToggle } from "../../admin/AdminThemeToggle";
import { ClientSignIn } from "../../admin/ClientSignIn";
import { ConfirmProvider } from "../../admin/ConfirmProvider";
import { kitHref } from "../../admin/kitEditor/kitSectionNames";
import { Button } from "../../ui/button";
import { ClientPasswordForm } from "../ClientPasswordForm";
import { legacyClientHref } from "../clientSections";
import { ClientWorkspace } from "./ClientWorkspace";
import "../../../app/spa-pages/AdminPage.css";
import "../../../styles/adminChrome.css";

/**
 * Every client page's frame: the bar under the site's own name, and the
 * sign-in check (app/shared/(area)/layout.tsx). Their sign-in link lands
 * here, and so does a share's email. Signed out, it offers the client's own
 * sign-in only: email and password, or an emailed link.
 *
 * A client signed in by a link with no password yet chooses one first. A
 * "Forgot your password?" link lands here with ?token=.
 *
 * The admin sees a brand's pages as its clients do, at the same addresses.
 */

type State = "checking" | "password" | "client" | "admin" | "out";

export function ClientGate({ children }: { children: ReactNode }) {
  const { settings } = useSiteSettings();
  const router = useRouter();
  const search = useSearchParams();
  const params = useParams<{ brand?: string }>();
  const [state, setState] = useState<State>(() =>
    authStorage.getToken() ? "checking" : "out"
  );
  const [email, setEmail] = useState<string | undefined>();
  const brand = params.brand ? decodeURIComponent(params.brand) : null;
  const resetToken = search.get("token");
  const linkFailed = search.get("error") === "INVALID_TOKEN";

  const check = useCallback(() => {
    sharingApi
      .me()
      .then(async (user) => {
        if (user.role !== "member") {
          setState("admin");
          return;
        }
        setEmail(user.email);
        // Only a definite "no" asks: unknown (no link session) lets them in.
        const has = await clientAuthApi.hasPassword();
        setState(has === false ? "password" : "client");
      })
      .catch(() => {
        authStorage.setToken(null);
        setState("out");
      });
  }, []);

  useEffect(() => {
    if (state === "checking") {
      check();
    }
  }, [state, check]);

  // An admin's old `?kit=` link: the brand's own pages now.
  const adminKit = state === "admin" ? search.get("kit") : null;
  useEffect(() => {
    if (!adminKit) {
      return;
    }
    const legacy = legacyClientHref(search, {
      brands: [{ decks: [], id: adminKit } as never],
      recipes: 0,
    });
    if (legacy) {
      router.replace(legacy);
    }
  }, [adminKit, router, search]);

  const clearReset = () => router.replace("/shared");

  const signOut = () => {
    authStorage.setToken(null);
    void clientAuthApi.signOut();
    setState("out");
    toast.message("Signed out");
    router.replace("/shared");
  };

  return (
    <div className="page admin-page">
      <Toaster position="top-center" theme="dark" />
      <nav className="hairline admin-page__bar">
        <div className="row admin-page__bar-inner row--between">
          <h1 className="admin-page__title">{settings.shortName}</h1>
          <div className="row admin-page__bar-actions">
            <Link className="quiet-link admin-page__back" href="/">
              Back to site
            </Link>
            <AdminThemeToggle />
            {state === "client" || state === "password" ? (
              <Button onClick={signOut} type="button" variant="ghost">
                <LogOut aria-hidden size={16} />
                Sign out
              </Button>
            ) : null}
          </div>
        </div>
      </nav>
      <main className="admin-page__main">
        <ConfirmProvider>
          {state === "checking" ? (
            <p className="admin-page__checking-note">Signing you in…</p>
          ) : null}
          {state === "password" ? (
            <ClientPasswordForm
              email={email}
              heading="Choose your password"
              note={`You're signed in with the link from your email. Choose a password, and from now on you can sign in here any time with ${email ?? "your email"} and that password.`}
              onSubmit={async (password) => {
                await clientAuthApi.setPassword(password);
                toast.success("Password saved");
                setState("client");
              }}
              submitLabel="Save password and continue"
            />
          ) : null}
          {state === "client" ? (
            <ClientWorkspace preview={null}>{children}</ClientWorkspace>
          ) : null}
          {state === "admin" && brand ? (
            <ClientWorkspace
              intro={
                <p className="admin-page__note">
                  You're looking at this as the admin. A client sees this brand
                  the same way, with their own recipes and shared collections.{" "}
                  <Link href={kitHref(brand)}>Back to the brand kit</Link>
                </p>
              }
              preview={brand}
            >
              {children}
            </ClientWorkspace>
          ) : null}
          {state === "admin" && !brand && !adminKit ? (
            <p className="admin-gate__note">
              You're signed in as the admin. Clients see their shared work here.{" "}
              <Link href="/admin">Go to the admin</Link>
            </p>
          ) : null}
          {state === "out" && resetToken ? (
            <ClientPasswordForm
              heading="Choose a new password"
              note="Your old password stops working once you save the new one."
              onSubmit={async (password) => {
                await clientAuthApi.resetPassword(resetToken, password);
                toast.success("Password changed. Sign in with the new one.");
                clearReset();
              }}
              submitLabel="Save new password"
            />
          ) : null}
          {state === "out" && !resetToken ? (
            <div className="admin-gate">
              <h2 className="admin-gate__title">Shared with you</h2>
              <p className="admin-gate__note">
                Sign in with the email address the work was shared with.
              </p>
              {linkFailed ? (
                <p className="admin-gate__note" role="alert">
                  That link has run out or was already used. Sign in with your
                  password, or get a new link below.
                </p>
              ) : null}
              <ClientSignIn
                onSignedIn={() => setState("checking")}
                standalone
              />
            </div>
          ) : null}
        </ConfirmProvider>
      </main>
    </div>
  );
}
