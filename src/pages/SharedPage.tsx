import { LogOut } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Toaster, toast } from "sonner";
import { ClientPortal } from "../components/admin/ClientPortal";
import { ClientRecipes } from "../components/admin/ClientRecipes";
import { ClientSignIn } from "../components/admin/ClientSignIn";
import { ConfirmProvider } from "../components/admin/ConfirmProvider";
import { MemberBoards } from "../components/admin/MemberBoards";
import { Button } from "../components/ui/button";
import { clientAuthApi } from "../services/clientAuthService";
import { authStorage } from "../services/portfolioService";
import { sharingApi } from "../services/sharingService";
import { useSiteSettings } from "../theme/SiteSettingsProvider";
import "./AdminPage.css";
import "../styles/adminChrome.css";

/**
 * Where a client lands: what is shared with them, under the site's own name,
 * and never the admin. Their sign-in link comes here (api/_lib/clientAuth.ts),
 * and so does the email a share sends. Signed out, it offers the client's
 * own sign-in only: an emailed link, no Google and no admin password.
 */

type State = "checking" | "client" | "admin" | "out";

export function SharedPage() {
  const { settings } = useSiteSettings();
  const [state, setState] = useState<State>(() =>
    authStorage.getToken() ? "checking" : "out"
  );
  const [shared, setShared] = useState(0);
  const [recipes, setRecipes] = useState(0);
  // Read again when a picture is added, so it shows among the shared files.
  const [round, setRound] = useState(0);

  const check = useCallback(() => {
    sharingApi
      .me()
      .then((user) => setState(user.role === "member" ? "client" : "admin"))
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
            {state === "client" ? (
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
          {state === "client" ? (
            <div className="admin-page__member">
              <ClientRecipes
                onCount={setRecipes}
                onSaved={() => setRound((n) => n + 1)}
              />
              <ClientPortal key={round} onCount={setShared} />
              <MemberBoards quietWhenEmpty={shared + recipes > 0} />
            </div>
          ) : null}
          {state === "admin" ? (
            <p className="admin-gate__note">
              You're signed in as the admin. Clients see their shared work here.{" "}
              <Link to="/admin">Go to the admin</Link>
            </p>
          ) : null}
          {state === "out" ? (
            <div className="admin-gate">
              <h2 className="admin-gate__title">Shared with you</h2>
              <p className="admin-gate__note">
                Sign in with the email address the work was shared with.
              </p>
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
