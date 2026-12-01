import { Check, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  type ConnectInfo,
  networkOf,
  SOCIAL_NETWORKS,
} from "../../config/socialPost";
import { Button } from "../components/ui/button";
import { PageLoader } from "../components/ui/PageLoader";
import { clientConnectApi } from "../services/socialPostService";
import "./ConnectAccountsPage.css";

/**
 * Where a client connects their own social accounts, from the link they
 * were sent (/connect/<token>). Each button opens the network's own sign-in:
 * the client signs in there, the network sends them back here, and the
 * account is ready for their brand's posts. No sign-in to this site, and
 * this site never sees a password. The owner can replace the link, which
 * stops this one working.
 */

/** Back from a network's sign-in: what the network said. */
const readReturn = (): { error: string | null; network: string | null } => {
  const params = new URLSearchParams(window.location.search);
  return { error: params.get("error"), network: params.get("connected") };
};

export default function ConnectAccountsPage() {
  const { token = "" } = useParams();
  const [info, setInfo] = useState<ConnectInfo | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [back] = useState(readReturn);

  const load = useCallback(() => {
    clientConnectApi
      .get(token)
      .then((next) => {
        setInfo(next);
        document.title = `Connect accounts · ${next.kitName}`;
      })
      .catch((e: unknown) =>
        setProblem(e instanceof Error ? e.message : "This link isn't available")
      );
  }, [token]);

  useEffect(() => {
    load();
    if (back.network || back.error) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [load, back]);

  const connect = async (network: string) => {
    setOpening(network);
    try {
      window.location.href = await clientConnectApi.connect(token, network);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Couldn't start connecting");
      setOpening(null);
    }
  };

  if (problem && !info) {
    return (
      <main className="connect-page connect-page--empty">
        <h1 className="connect-page__title">This link isn't available</h1>
        <p className="connect-page__hint">Ask whoever sent it for a new one.</p>
      </main>
    );
  }
  if (!info) {
    return (
      <main className="connect-page connect-page--empty">
        <PageLoader className="connect-page__hint" label="Loading" />
      </main>
    );
  }

  return (
    <main className="connect-page">
      <header className="connect-page__head">
        <h1 className="connect-page__title">Connect your accounts</h1>
        <p className="connect-page__hint">
          For {info.kitName}. Connecting lets Dallas Peters publish{" "}
          {info.kitName}'s social posts to these accounts when you're ready to
          go live. You don't need it to review anything, so skip this page until
          then.
        </p>
        <p className="connect-page__hint">
          Pick a network, then sign in to your own account on its page. You come
          back here when it's done. Your password goes only to the network.
        </p>
      </header>

      {back.network ? (
        <p className="connect-page__done" role="status">
          <Check aria-hidden size={16} />{" "}
          {networkOf(back.network)?.label ?? "The account"} is connected.
        </p>
      ) : null}
      {back.error ? (
        <p className="connect-page__problem" role="alert">
          It didn't connect: {back.error}. Try again.
        </p>
      ) : null}
      {problem ? (
        <p className="connect-page__problem" role="alert">
          {problem}
        </p>
      ) : null}

      <ul className="connect-page__networks">
        {SOCIAL_NETWORKS.map((n) => {
          const mine = info.accounts.filter((a) => a.network === n.id);
          return (
            <li className="connect-page__network" key={n.id}>
              <span className="connect-page__name">{n.label}</span>
              <span className="connect-page__accounts">
                {mine.length > 0
                  ? `Connected: ${mine.map((a) => a.name).join(", ")}`
                  : "Not connected"}
              </span>
              <Button
                disabled={opening !== null}
                onClick={() => void connect(n.id)}
                size="sm"
                variant={mine.length > 0 ? "outline" : "default"}
              >
                <Plus aria-hidden size={14} />
                {opening === n.id ? "Opening…" : "Connect"}
              </Button>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
