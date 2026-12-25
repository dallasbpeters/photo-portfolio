import { LogOut } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Toaster, toast } from "sonner";
import { Link, useSearchParams } from "@/lib/nextRouterCompat";
import { AdminThemeToggle } from "../../components/admin/AdminThemeToggle";
import { ClientSignIn } from "../../components/admin/ClientSignIn";
import { ConfirmProvider } from "../../components/admin/ConfirmProvider";
import { ClientArea } from "../../components/client/ClientArea";
import { ClientPasswordForm } from "../../components/client/ClientPasswordForm";
import { Button } from "../../components/ui/button";
import { clientAuthApi } from "../../services/clientAuthService";
import { authStorage } from "../../services/portfolioService";
import { sharingApi } from "../../services/sharingService";
import { useSiteSettings } from "../../theme/SiteSettingsProvider";
import "./AdminPage.css";
import "../../styles/adminChrome.css";

/**
 * Where a client lands: what is shared with them, under the site's own name,
 * and never the admin. Their sign-in link comes here (api/_lib/clientAuth.ts),
 * and so does the email a share sends. Signed out, it offers the client's
 * own sign-in only: their email and password, or an emailed link. No Google
 * and no admin password.
 *
 * A client signed in by a link who has no password yet is asked to choose
 * one before anything else ("password"), so next time they sign in with it.
 * A "Forgot your password?" email's link lands here too, with ?token=.
 */

type State = "checking" | "password" | "client" | "admin" | "out";

export function SharedPage() {
  const { settings } = useSiteSettings();
  const [state, setState] = useState<State>(() =>
    authStorage.getToken() ? "checking" : "out"
  );
  const [email, setEmail] = useState<string | undefined>();
  // The admin opens it for one brand, to see what its clients see.
  const [search, setSearch] = useSearchParams();
  const preview = search.get("kit");
  // From a "Forgot your password?" email (api/_lib/clientPassword.ts).
  const resetToken = search.get("token");
  // Better Auth's answer to a used or run-out link, sign-in or reset alike.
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

  const clearReset = () => {
    const next = new URLSearchParams(search);
    next.delete("token");
    next.delete("error");
    setSearch(next, { replace: true });
  };

  useEffect(() => {
    if (state === "checking") {
      check();
    }
  }, [state, check]);

  const signOut = () => {
    authStorage.setToken(null);
    void clientAuthApi.signOut();
    setState("out");
    toast.message("Signed out");
  };

  return (
    <div className="page admin-page">
      <Toaster position="top-center" theme="dark" />
      <nav className="hairline admin-page__bar">
        <div className="row admin-page__bar-inner row--between">
          <h1 className="admin-page__title">{settings.shortName}</h1>
          <div className="row admin-page__bar-actions">
            <Link className="quiet-link admin-page__back" to="/">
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
            <p className="admin-page__checking-note">
              Something is taking a long time. Hunting for what that might be...
            </p>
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
          {state === "client" ? <ClientArea /> : null}
          {state === "admin" && preview ? (
            <ClientArea
              intro={
                <p className="admin-page__note">
                  You're looking at this as the admin. A client sees this brand
                  the same way, with their own recipes and shared collections.{" "}
                  <Link to="/admin/brand-kits">Back to brand kits</Link>
                </p>
              }
              preview={preview}
            />
          ) : null}
          {state === "admin" && !preview ? (
            <p className="admin-gate__note">
              You're signed in as the admin. Clients see their shared work here.{" "}
              <Link to="/admin">Go to the admin</Link>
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
