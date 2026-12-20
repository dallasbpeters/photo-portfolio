import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { clientAuthApi } from "../../services/clientAuthService";
import { authStorage } from "../../services/portfolioService";
import { ClientPasswordSignIn } from "../client/ClientPasswordSignIn";
import { EmailLinkForm } from "../client/EmailLinkForm";

/**
 * Sign-in for clients, with no Google account needed. A client's account is
 * made when work is shared with them, so only those addresses can sign in
 * (api/_lib/clientAuth.ts). On their own page they sign in with email and
 * password, or ask for a link by email; under the admin's form, only a link.
 *
 * Coming back from a link, Better Auth's session is waiting: it is swapped
 * for the site's own session here, and the portal opens.
 */
export function ClientSignIn({
  onSignedIn,
  standalone = false,
}: {
  onSignedIn: () => void;
  /** On the clients' own page: no "client?" divider under another form. */
  standalone?: boolean;
}) {
  const tried = useRef<boolean>(false);

  useEffect(() => {
    if (tried.current) {
      return;
    }
    tried.current = true;
    let live = true;
    clientAuthApi
      .exchange()
      .then((token) => {
        if (token && live) {
          authStorage.setToken(token);
          toast.success("Signed in");
          onSignedIn();
        }
      })
      .catch((err: unknown) => {
        toast.error(err instanceof Error ? err.message : "Sign-in failed");
      });
    return () => {
      live = false;
    };
  }, [onSignedIn]);

  if (standalone) {
    return <ClientPasswordSignIn onSignedIn={onSignedIn} />;
  }

  return (
    <div className="admin-gate__form stack stack--mid">
      <div aria-hidden className="admin-or">
        <span className="admin-or__rule" />
        <span className="admin-or__word">client?</span>
        <span className="admin-or__rule" />
      </div>
      <EmailLinkForm />
    </div>
  );
}
