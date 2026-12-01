import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { clientSocialPath } from "../../config/kitSlug";
import { PageLoader } from "../components/ui/PageLoader";
import { clientSocialApi } from "../services/socialPostService";
import "./ConnectAccountsPage.css";

/**
 * An older client link (/connect/<token>). Connecting accounts now lives on
 * the client's own Social posts page, beside the posts themselves, so this
 * sends them there with the same token (and a network's answer, if they came
 * back from signing in). Replacing the link stops both.
 */
export default function ConnectAccountsPage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let live = true;
    clientSocialApi
      .kit(token)
      .then((kit) => {
        if (!live) {
          return;
        }
        const back = new URLSearchParams(window.location.search);
        const extra = ["connected", "error"]
          .filter((key) => back.has(key))
          .map((key) => `&${key}=${encodeURIComponent(back.get(key) ?? "")}`)
          .join("");
        navigate(`${clientSocialPath(kit.slug, token)}${extra}`, {
          replace: true,
        });
      })
      .catch(() => live && setGone(true));
    return () => {
      live = false;
    };
  }, [navigate, token]);

  if (gone) {
    return (
      <main className="connect-page connect-page--empty board-fixed">
        <h1 className="connect-page__title">This link isn't available</h1>
        <p className="connect-page__hint">Ask whoever sent it for a new one.</p>
      </main>
    );
  }
  return (
    <main className="connect-page connect-page--empty board-fixed">
      <PageLoader className="connect-page__hint" label="Loading" />
    </main>
  );
}
