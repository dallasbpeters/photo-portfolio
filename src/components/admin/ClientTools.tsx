import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import type { BrandClient, BrandSharing } from "../../../config/clientBrand";
import { PICTURE_TOOLS } from "../../boards/studio/StudioImagePick";
import { brandSharingApi } from "../../services/clientBrandsApi";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";

const ALL = PICTURE_TOOLS.map((tool) => tool.id);

type Saved = (next: BrandSharing) => unknown;

/** The Studio's picture tools as boxes to tick, saved at each change. */
function ToolList({
  children,
  legend,
  name,
  on,
  save,
}: {
  /** More actions, after All and None. */
  children?: ReactNode;
  legend: string;
  /** Tells one list's boxes from another's. */
  name: string;
  on: ReadonlySet<string>;
  save: (ids: string[]) => Promise<BrandSharing>;
}) {
  const [busy, setBusy] = useState(false);

  const keep = async (ids: string[]) => {
    setBusy(true);
    try {
      await save(ids);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the tools");
    } finally {
      setBusy(false);
    }
  };

  return (
    <fieldset className="client-tools-pick" disabled={busy}>
      <legend className="client-tools-pick__legend">{legend}</legend>
      <ul className="client-tools-pick__list">
        {PICTURE_TOOLS.map((tool) => (
          <li key={tool.id}>
            <label
              className="client-tools-pick__tool"
              htmlFor={`${name}-${tool.id}`}
            >
              <Checkbox
                checked={on.has(tool.id)}
                id={`${name}-${tool.id}`}
                onChange={(event) => {
                  const { checked } = event.target;
                  void keep(
                    ALL.filter((id) => (id === tool.id ? checked : on.has(id)))
                  );
                }}
              />
              <span>{tool.name}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="client-tools-pick__actions">
        <Button
          onClick={() => void keep(ALL)}
          size="sm"
          type="button"
          variant="ghost"
        >
          All
        </Button>
        <Button
          onClick={() => void keep([])}
          size="sm"
          type="button"
          variant="ghost"
        >
          None
        </Button>
        {children}
      </div>
    </fieldset>
  );
}

/**
 * The Studio's picture tools the brand's clients find on their Make pictures
 * page. It is set here before anyone is invited, and a client without a list
 * of their own follows it.
 */
export function BrandTools({
  kitId,
  onSaved,
  tools,
}: {
  kitId: string;
  onSaved: Saved;
  tools: string[] | null;
}) {
  return (
    <ToolList
      legend="Studio tools for clients"
      name={`brand-${kitId}`}
      on={new Set(tools ?? ALL)}
      save={async (ids) => {
        // Every tool is kept as "all", so a tool added later is theirs too.
        const all = ALL.every((id) => ids.includes(id));
        const next = await brandSharingApi.setBrandTools(
          kitId,
          all ? null : ids
        );
        await onSaved(next);
        return next;
      }}
    />
  );
}

/** One client's own list, in place of the brand's, until it is given back. */
export function ClientTools({
  brandTools,
  client,
  kitId,
  onSaved,
}: {
  brandTools: string[] | null;
  client: BrandClient;
  kitId: string;
  onSaved: Saved;
}) {
  const save = async (ids: string[] | null) => {
    const next = await brandSharingApi.setTools(kitId, client.userId, ids);
    await onSaved(next);
    return next;
  };

  return (
    <ToolList
      legend={`Studio tools for ${client.email} only`}
      name={client.userId}
      on={new Set(client.tools ?? brandTools ?? ALL)}
      save={save}
    >
      <Button
        disabled={client.tools === null}
        onClick={() =>
          void save(null).catch((e: unknown) =>
            toast.error(
              e instanceof Error ? e.message : "Could not save the tools"
            )
          )
        }
        size="sm"
        type="button"
        variant="ghost"
      >
        Same as the brand
      </Button>
    </ToolList>
  );
}
