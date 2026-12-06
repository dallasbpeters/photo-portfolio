import { X } from "lucide-react";
import { type FormEvent, useEffect, useId, useState } from "react";
import { toast } from "sonner";
import type { CollectionClient } from "../../../config/clientPortal";
import { collectionClientsApi } from "../../services/clientPortalApi";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import "./CollectionClients.css";

const EMAILED: Record<string, string> = {
  failed: "Shared, but the email failed: tell them yourself.",
  "not-configured": "Shared. Email isn't set up here, so tell them yourself.",
  sent: "Shared, and emailed.",
};

/**
 * Clients who sign in to see a collection (the client portal): each one
 * comments, approves or asks for changes, and may be allowed to add files.
 * Unlike a gallery link, they sign in (by a link emailed to them, no Google
 * account needed; api/_lib/clientAuth.ts), so a share follows them.
 */
export function CollectionClients({ collectionId }: { collectionId: string }) {
  const id = useId();
  const [clients, setClients] = useState<CollectionClient[] | null>(null);
  const [email, setEmail] = useState("");
  const [canUpload, setCanUpload] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    collectionClientsApi
      .list(collectionId)
      .then(setClients)
      .catch(() => setClients([]));
  }, [collectionId]);

  const share = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const done = await collectionClientsApi.add(
        collectionId,
        email,
        canUpload
      );
      setClients(done.clients);
      setEmail("");
      toast.success(done.emailed ? EMAILED[done.emailed] : "Updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not share it");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (client: CollectionClient) => {
    try {
      setClients(
        await collectionClientsApi.remove(collectionId, client.userId)
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not take it back");
    }
  };

  return (
    <section aria-label="Clients" className="collection-clients">
      <h4 className="collection-clients__title">Clients who sign in</h4>
      <p className="collection-clients__hint">
        Adding someone emails them a link that signs them in: no Google account
        or password needed. They see only what you share, comment, and approve
        or ask for changes on each file.
      </p>
      {clients?.length ? (
        <ul className="collection-clients__list">
          {clients.map((client) => (
            <li className="collection-clients__row" key={client.userId}>
              <span className="collection-clients__email">{client.email}</span>
              <span className="collection-clients__can">
                {client.canUpload ? "Can add files" : "Review only"}
              </span>
              <Button
                aria-label={`Stop sharing with ${client.email}`}
                onClick={() => void remove(client)}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <X size={14} />
              </Button>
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
        <label className="collection-clients__check" htmlFor={`${id}-upload`}>
          <Checkbox
            checked={canUpload}
            id={`${id}-upload`}
            onChange={(e) => setCanUpload(e.target.checked)}
          />
          <span>Can add files</span>
        </label>
        <Button disabled={busy || !email.trim()} size="sm" type="submit">
          Share
        </Button>
      </form>
    </section>
  );
}
