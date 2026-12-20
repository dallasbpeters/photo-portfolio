import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import Facebook01Icon from "@hugeicons-pro/core-stroke-standard/Facebook01Icon";
import GoogleIcon from "@hugeicons-pro/core-stroke-standard/GoogleIcon";
import InstagramIcon from "@hugeicons-pro/core-stroke-standard/InstagramIcon";
import Linkedin01Icon from "@hugeicons-pro/core-stroke-standard/Linkedin01Icon";
import NewTwitterIcon from "@hugeicons-pro/core-stroke-standard/NewTwitterIcon";
import PinterestIcon from "@hugeicons-pro/core-stroke-standard/PinterestIcon";
import TiktokIcon from "@hugeicons-pro/core-stroke-standard/TiktokIcon";
import { Copy, Link2, Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { CONNECT_NETWORKS, networkOf } from "../../../config/socialPost";
import { clientLink, kitSocialApi } from "../../services/socialPostService";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { PageLoader } from "../ui/PageLoader";
import "./SocialPosting.css";

/**
 * The kit's connected accounts, at the top of the Social posts page: who
 * its posts can go to, a way to connect more (here, or from a link sent to
 * the client, who signs in to the network themselves), and a way to
 * disconnect. Each kit has accounts of its own.
 */

/** Each network's own mark, so its button is known at a glance. */
const NETWORK_ICONS: Record<string, IconSvgElement> = {
  facebook: Facebook01Icon,
  googlebusiness: GoogleIcon,
  instagram: InstagramIcon,
  linkedin: Linkedin01Icon,
  pinterest: PinterestIcon,
  tiktok: TiktokIcon,
  twitter: NewTwitterIcon,
};

/** The network's mark; a plus for one that has none here. */
function NetworkIcon({ network }: { network: string }) {
  const icon = NETWORK_ICONS[network];
  return icon ? (
    <HugeiconsIcon aria-hidden icon={icon} size={16} />
  ) : (
    <Plus aria-hidden size={14} />
  );
}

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
    // Only the sign-in's answer goes: a client's ?k= link stays as it is.
    params.delete("connected");
    params.delete("error");
    const rest = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${rest ? `?${rest}` : ""}`
    );
    onBack();
  }, [onBack]);
};

function ClientLink({
  kitId,
  slug,
  token,
}: {
  kitId: string;
  slug: string;
  token: string;
}) {
  const { mutate } = useKitSocial(kitId);
  const { confirm } = useConfirm();
  const link = clientLink(slug, token);
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    toast.success("Client link copied");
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
        <Link2 aria-hidden size={14} /> Client link
      </span>
      <p className="social-accounts__hint">
        This page for the client, with no login and this kit only. They can edit
        captions and the words on the pictures, download PNGs, connect their own
        accounts and post. They can't remove or add posts, open boards or
        disconnect accounts. We never see their password.
      </p>
      <div className="social-accounts__link-row">
        <input
          aria-label="Client link"
          className="social-row__text social-accounts__url"
          onFocus={(e) => e.currentTarget.select()}
          readOnly
          value={link}
        />
        <Button onClick={() => void copy()} size="sm" variant="default">
          <Copy aria-hidden size={14} /> Copy client link
        </Button>
        <Button onClick={() => void replace()} size="sm" variant="ghost">
          <RefreshCw aria-hidden size={14} /> New link
        </Button>
      </div>
    </div>
  );
}

export function SocialAccounts({
  client = false,
  kitId,
}: {
  /** The client's own page: no disconnecting, no link to hand out. */
  client?: boolean;
  kitId: string;
}) {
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
        <PageLoader label="Reading the accounts" size={20} />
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
          {client
            ? "No accounts yet. Pick a network below and sign in to your own account on its page. Your password goes only to the network."
            : "No accounts yet. Connect one here, or send the client the link below."}
        </p>
      ) : (
        <ul className="social-accounts__list">
          {data.accounts.map((a) => (
            <li className="social-accounts__account" key={a.id}>
              <span>
                <strong>{networkOf(a.network)?.label}</strong> {a.name}
              </span>
              {client ? null : (
                <Button
                  aria-label={`Disconnect ${a.name}`}
                  onClick={() => void disconnect(a.id, a.name)}
                  size="xs"
                  variant="ghost"
                >
                  <X aria-hidden size={14} />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="social-accounts__connect">
        <span className="social-accounts__label">Connect</span>
        {CONNECT_NETWORKS.map((n) => (
          <Button
            disabled={busy !== null}
            key={n.id}
            onClick={() => void connect(n.id)}
            size="sm"
            variant="outline"
          >
            <NetworkIcon network={n.id} />
            {busy === n.id ? "Opening…" : n.label}
          </Button>
        ))}
      </div>
      {data.token && !client ? (
        <ClientLink
          kitId={kitId}
          slug={data.slug ?? kitId}
          token={data.token}
        />
      ) : null}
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
    return <PageLoader label="Reading the accounts" size={16} />;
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
