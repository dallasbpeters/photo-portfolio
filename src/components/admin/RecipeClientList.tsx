import { X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import type { RecipeClient } from "../../../config/clientRecipes";
import { recipeSetupApi } from "../../services/clientRecipesApi";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import "./CollectionClients.css";

const EMAILED: Record<string, string> = {
  failed: "Shared, but the email failed: tell them yourself.",
  "not-configured": "Shared. Email isn't set up here, so tell them yourself.",
  sent: "Shared, and emailed.",
};

/** Who may run the recipe, and how much of the month each has used. */
export function RecipeClientList({
  limit,
  onClients,
  ready,
  recipeId,
  setupClients,
}: {
  limit: number;
  onClients: (clients: RecipeClient[]) => void;
  /** The setup was saved, so there is something to share. */
  ready: boolean;
  recipeId: string;
  setupClients: RecipeClient[];
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const share = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const done = await recipeSetupApi.share(recipeId, email);
      onClients(done.clients);
      setEmail("");
      toast.success(done.emailed ? EMAILED[done.emailed] : "Already shared");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not share it");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (client: RecipeClient) => {
    try {
      const done = await recipeSetupApi.unshare(recipeId, client.userId);
      onClients(done.clients);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not take it back");
    }
  };

  return (
    <section aria-label="Clients" className="collection-clients">
      <h4 className="collection-clients__title">Clients who can run it</h4>
      <p className="collection-clients__hint">
        {ready
          ? "Adding someone emails them a link that signs them in. They see the fields and their pictures, never the base prompt or the models."
          : "Save the setup first. Then you can share it."}
      </p>
      {setupClients.length > 0 ? (
        <ul className="collection-clients__list">
          {setupClients.map((client) => (
            <li className="collection-clients__row" key={client.userId}>
              <span className="collection-clients__email">{client.email}</span>
              <span className="collection-clients__can">
                {client.used} of {limit} this month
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
          disabled={!ready}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="client@example.com"
          type="email"
          value={email}
        />
        <Button
          disabled={busy || !ready || !email.trim()}
          size="sm"
          type="submit"
          variant="outline"
        >
          Share
        </Button>
      </form>
    </section>
  );
}
