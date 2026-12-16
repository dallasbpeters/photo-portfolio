import { useState } from "react";
import { toast } from "sonner";
import type { BrandClient, BrandSharing } from "../../../config/clientBrand";
import { PICTURE_TOOLS } from "../../boards/studio/StudioImagePick";
import { brandSharingApi } from "../../services/clientBrandsApi";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";

const ALL = PICTURE_TOOLS.map((tool) => tool.id);

/**
 * The Studio's picture tools one client may use on their Make pictures page.
 * All of them until some are taken away; the list is this client's alone.
 */
export function ClientTools({
  client,
  kitId,
  onSaved,
}: {
  client: BrandClient;
  kitId: string;
  onSaved: (next: BrandSharing) => unknown;
}) {
  const [busy, setBusy] = useState(false);
  const on = new Set(client.tools ?? ALL);

  const save = async (ids: string[]) => {
    setBusy(true);
    try {
      // Every tool is kept as "all", so a tool added later is theirs too.
      const all = ALL.every((id) => ids.includes(id));
      await onSaved(
        await brandSharingApi.setTools(kitId, client.userId, all ? null : ids)
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the tools");
    } finally {
      setBusy(false);
    }
  };

  return (
    <fieldset className="client-tools-pick" disabled={busy}>
      <legend className="collection-clients__hint">
        Picture tools for {client.email}
      </legend>
      <div className="client-tools-pick__actions">
        <Button
          onClick={() => void save(ALL)}
          size="sm"
          type="button"
          variant="ghost"
        >
          All
        </Button>
        <Button
          onClick={() => void save([])}
          size="sm"
          type="button"
          variant="ghost"
        >
          None
        </Button>
      </div>
      <ul className="client-tools-pick__list">
        {PICTURE_TOOLS.map((tool) => (
          <li key={tool.id}>
            <label
              className="client-tools-pick__tool"
              htmlFor={`${client.userId}-${tool.id}`}
            >
              <Checkbox
                checked={on.has(tool.id)}
                id={`${client.userId}-${tool.id}`}
                onChange={(event) => {
                  const { checked } = event.target;
                  void save(
                    ALL.filter((id) => (id === tool.id ? checked : on.has(id)))
                  );
                }}
              />
              <span>{tool.name}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
