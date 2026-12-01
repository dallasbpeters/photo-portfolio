import { Copy, Link2, Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { networkOf, SOCIAL_NETWORKS } from "../../../config/socialPost";
import { connectLink, kitSocialApi } from "../../services/socialPostService";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import "./SocialPosting.css";

/**
 * The kit's connected accounts, at the top of the Social posts page: who
 * its posts can go to, a way to connect more (here, or from a link sent to
 * the client, who signs in to the network themselves), and a way to
 * disconnect. Each kit has accounts of its own.
 */

/** The kit's accounts and client link, shared by the page's rows. */
export const useKitSocial = (kitId: string) =>
  useSWR(["kit-social", kitId], () => kitSocialApi.get(kitId), {
    revalidateOnFocus: true,
  });

/** Coming back from a network's sign-in: say how it went, once. */
const useConnectReturn = (onBack: () => void) => {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const failed = params.get("error");
    if (!(connected || failed)) {
      return;
    }
    if (connected) {
      toast.success(
        `${networkOf(connected)?.label ?? "The account"} is connected`
      );
    } else {
      toast.error(`It didn't connect: ${failed}`);
    }
    window.history.replaceState(null, "", window.location.pathname);
    onBack();
  }, [onBack]);
};

function ClientLink({ kitId, token }: { kitId: string; token: string }) {
  const { mutate } = useKitSocial(kitId);
  const { confirm } = useConfirm();
  const link = connectLink(token);
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    toast.success(
      "Publishing link copied. Send it when the client is ready to go live, not for review."
    );
  };
  const replace = async () => {
    const ok = await confirm({
      confirmLabel: "Make a new link",
      description:
        "The link you sent stops working. Accounts already connected stay connected.",
      title: "Make a new link?",
    });
    if (!ok) {
      return;
    }
    try {
      const next = await kitSocialApi.newLink(kitId);
      await mutate((was) => (was ? { ...was, token: next } : was), {
        revalidate: false,
      });
      toast.success("New link made");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make a new link");
    }
  };
  return (
    <div className="social-accounts__link">
      <span className="social-accounts__label">
        <Link2 aria-hidden size={14} /> Publishing link for the client
      </span>
      <p className="social-accounts__hint">
        Only for publishing: the client opens it and connects their own social
        accounts so approved posts can go out. Not a review link. To show them
        the posts, share the brand guide instead. They need no login here, and
        we never see their password.
      </p>
      <div className="social-accounts__link-row">
        <input
          aria-label="Publishing link for the client"
          className="social-row__text social-accounts__url"
          onFocus={(e) => e.currentTarget.select()}
          readOnly
          value={link}
        />
        <Button onClick={() => void copy()} size="sm" variant="default">
          <Copy aria-hidden size={14} /> Copy publishing link
        </Button>
        <Button onClick={() => void replace()} size="sm" variant="ghost">
          <RefreshCw aria-hidden size={14} /> New link
        </Button>
      </div>
    </div>
  );
}

export function SocialAccounts({ kitId }: { kitId: string }) {
  const { data, error, mutate } = useKitSocial(kitId);
  const { confirm } = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);
  useConnectReturn(() => void mutate());

  const connect = async (network: string) => {
    setBusy(network);
    try {
      window.location.href = await kitSocialApi.connect(kitId, network);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't start connecting");
      setBusy(null);
    }
  };

  const disconnect = async (id: string, name: string) => {
    const ok = await confirm({
      confirmLabel: "Disconnect",
      description:
        "Posts can no longer go to it. Posts already scheduled for it may fail.",
      destructive: true,
      title: `Disconnect ${name}?`,
    });
    if (!ok) {
      return;
    }
    try {
      await kitSocialApi.disconnect(kitId, id);
      await mutate();
      toast.success("Disconnected");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't disconnect it");
    }
  };

  if (error) {
    return (
      <section className="social-accounts">
        <p className="social-accounts__hint">
          {error instanceof Error
            ? error.message
            : "Couldn't read the accounts"}
        </p>
      </section>
    );
  }
  if (!data) {
    return (
      <section className="social-accounts">
        <p className="social-accounts__hint">Reading the accounts…</p>
      </section>
    );
  }
  if (!data.configured) {
    return (
      <section className="social-accounts">
        <p className="social-accounts__hint">
          Posting is not set up on this site: ZERNIO_API_KEY is missing.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="social-accounts-title"
      className="social-accounts"
    >
      <h2 className="social-accounts__title" id="social-accounts-title">
        Accounts
      </h2>
      {data.accounts.length === 0 ? (
        <p className="social-accounts__hint">
          No accounts yet. Connect one here, or send the client the link below.
        </p>
      ) : (
        <ul className="social-accounts__list">
          {data.accounts.map((a) => (
            <li className="social-accounts__account" key={a.id}>
              <span>
                <strong>{networkOf(a.network)?.label}</strong> {a.name}
              </span>
              <Button
                aria-label={`Disconnect ${a.name}`}
                onClick={() => void disconnect(a.id, a.name)}
                size="xs"
                variant="ghost"
              >
                <X aria-hidden size={14} />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="social-accounts__connect">
        <span className="social-accounts__label">Connect</span>
        {SOCIAL_NETWORKS.map((n) => (
          <Button
            disabled={busy !== null}
            key={n.id}
            onClick={() => void connect(n.id)}
            size="sm"
            variant="outline"
          >
            <Plus aria-hidden size={14} />
            {busy === n.id ? "Opening…" : n.label}
          </Button>
        ))}
      </div>
      {data.token ? <ClientLink kitId={kitId} token={data.token} /> : null}
    </section>
  );
}

/**
 * Why a post can't be sent yet, for a row whose kind can be posted: the
 * accounts not read, or posting not set up. Null when the accounts are in.
 * Said in the row, where the Post button would be, rather than nothing.
 */
export function AccountsNotReady({ kitId }: { kitId: string }) {
  const { data, error } = useKitSocial(kitId);
  if (error) {
    return (
      <p className="social-post__note">
        Can't post yet: the accounts couldn't be read (
        {error instanceof Error ? error.message : "no answer"}). See Accounts at
        the top.
      </p>
    );
  }
  if (!data) {
    return <p className="social-post__note">Reading the accounts…</p>;
  }
  if (!data.configured) {
    return (
      <p className="social-post__note">
        Can't post yet: posting is not set up on this site (ZERNIO_API_KEY).
      </p>
    );
  }
  return null;
}
