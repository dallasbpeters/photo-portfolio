import { X } from "lucide-react";
import { type FormEvent, lazy, Suspense, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Link } from "@/lib/nextRouterCompat";
import type { BrandSharing } from "../../config/clientBrand";
import { brandSharingApi } from "../../services/clientBrandsApi";
import { clientHref } from "../client/clientSections";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import "./CollectionClients.css";

// Brings the Studio's tools, which this page has no other use for.
const ClientTools = lazy(() =>
  import("./ClientTools").then((m) => ({ default: m.ClientTools }))
);
const BrandTools = lazy(() =>
  import("./ClientTools").then((m) => ({ default: m.BrandTools }))
);

const EMAILED: Record<string, string> = {
  failed: "Shared, but the email failed: tell them yourself.",
  "not-configured": "Shared. Email isn't set up here, so tell them yourself.",
  sent: "Shared, and emailed.",
};

/** What a client's button says: their own list, or the brand's. */
const ownLabel = (tools: string[] | null) => {
  if (!tools) {
    return "Brand's tools";
  }
  return tools.length === 1
    ? "1 tool of their own"
    : `${tools.length} tools of their own`;
};

/** The brand's clients and decks, read once for both blocks that show them. */
export const useBrandSharing = (kitId: string) =>
  useSWR(["brand-sharing", kitId], () => brandSharingApi.load(kitId));

/** Who the whole brand is shared with: their page is /shared. */
export function BrandKitClients({ kitId }: { kitId: string }) {
  const { data, error, mutate } = useBrandSharing(kitId);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [toolsOf, setToolsOf] = useState<string | null>(null);

  const put = (next: BrandSharing) => mutate(next, { revalidate: false });

  const share = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { emailed, ...next } = await brandSharingApi.share(kitId, email);
      await put(next);
      setEmail("");
      toast.success(emailed ? EMAILED[emailed] : "Already shared");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not share it");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (userId: string) => {
    try {
      await put(await brandSharingApi.unshare(kitId, userId));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not take it back");
    }
  };

  return (
    <section aria-label="Clients" className="collection-clients">
      <p className="collection-clients__hint">
        {error instanceof Error
          ? error.message
          : "Adding someone emails them a link that signs them in. They see the brand guide, its Library, picture tools, logo selection, slide decks, and the cards and letterheads you design, where they change only the words. Your reference notes stay with you."}
      </p>
      {data && data.clients.length > 0 ? (
        <ul className="collection-clients__list">
          {data.clients.map((client) => (
            <li className="collection-clients__client" key={client.userId}>
              <div className="collection-clients__row">
                <span className="collection-clients__email">
                  {client.email}
                </span>
                <Button
                  aria-expanded={toolsOf === client.userId}
                  onClick={() =>
                    setToolsOf((was) =>
                      was === client.userId ? null : client.userId
                    )
                  }
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {ownLabel(client.tools)}
                </Button>
                <Button
                  aria-label={`Stop sharing with ${client.email}`}
                  onClick={() => void remove(client.userId)}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <X size={14} />
                </Button>
              </div>
              {toolsOf === client.userId ? (
                <Suspense fallback={null}>
                  <ClientTools
                    brandTools={data.tools}
                    client={client}
                    kitId={kitId}
                    onSaved={put}
                  />
                </Suspense>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <form className="collection-clients__form" onSubmit={share}>
        <Input
          aria-label="Client's email"
          onChange={(e) => setEmail(e.target.value)}
          placeholder="client@example.com"
          type="email"
          value={email}
        />
        <Button
          disabled={busy || !email.trim()}
          size="sm"
          type="submit"
          variant="outline"
        >
          Share
        </Button>
      </form>
      {data ? (
        <Suspense fallback={null}>
          <BrandTools kitId={kitId} onSaved={put} tools={data.tools} />
        </Suspense>
      ) : null}
      <p className="collection-clients__hint">
        <Link
          to={clientHref({ brand: kitId, section: "overview" })}
          transitionTypes={["nav-forward"]}
        >
          See it as a client
        </Link>
        {" · "}
        <Link
          to={clientHref({ brand: kitId, section: "logo-selection" })}
          transitionTypes={["nav-forward"]}
        >
          See logo selection
        </Link>
        {" · "}
        <Link
          to={clientHref({
            brand: kitId,
            deliverable: "stationery",
            section: "deliverables",
          })}
          transitionTypes={["nav-forward"]}
        >
          Design cards and letterheads
        </Link>
      </p>
    </section>
  );
}
