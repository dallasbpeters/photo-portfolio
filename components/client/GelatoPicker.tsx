"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { CatalogSearch } from "../../config/printers";
import { printOrdersApi } from "../../services/printOrdersApi";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { OptionSelect } from "../ui/option-select";

/**
 * The studio finds a Gelato product without its long code: choose a catalog
 * (business cards, letterheads…), narrow it by paper, size, finish, then
 * pick one of the products left. Picking one fills the product code.
 */
export function GelatoPicker({
  kitId,
  onPick,
}: {
  kitId: string;
  onPick: (sku: string) => void;
}) {
  const [catalogs, setCatalogs] = useState<{ title: string; uid: string }[]>(
    []
  );
  const [catalog, setCatalog] = useState("");
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [found, setFound] = useState<CatalogSearch | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    printOrdersApi
      .catalogs(kitId)
      .then((r) => setCatalogs(r.catalogs))
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : "No catalogs")
      );
  }, [kitId]);

  useEffect(() => {
    if (!catalog) {
      setFound(null);
      return;
    }
    let live = true;
    setLoading(true);
    printOrdersApi
      .catalog(kitId, catalog, chosen)
      .then((r) => {
        if (live) {
          setFound(r);
        }
      })
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : "No products")
      )
      .finally(() => {
        if (live) {
          setLoading(false);
        }
      });
    return () => {
      live = false;
    };
  }, [kitId, catalog, chosen]);

  return (
    <div className="print-section__wide stack">
      <div className="print-section__fields">
        <div className="stack stack--tight">
          <Label htmlFor="gelato-catalog">Gelato product</Label>
          <OptionSelect
            id="gelato-catalog"
            onValueChange={(value) => {
              setCatalog(value);
              setChosen({});
            }}
            options={[
              { label: "Choose a kind", value: "" },
              ...catalogs.map((c) => ({ label: c.title, value: c.uid })),
            ]}
            value={catalog}
          />
        </div>
        {found?.attributes.map((a) => (
          <div className="stack stack--tight" key={a.name}>
            <Label htmlFor={`gelato-${a.name}`}>{a.title}</Label>
            <OptionSelect
              id={`gelato-${a.name}`}
              onValueChange={(value) =>
                setChosen((now) => ({ ...now, [a.name]: value }))
              }
              options={[
                { label: "Any", value: "" },
                ...a.values.map((v) => ({
                  label: `${v.title} (${v.count})`,
                  value: v.value,
                })),
              ]}
              value={chosen[a.name] ?? ""}
            />
          </div>
        ))}
      </div>
      {loading ? <p className="client-portal__note">Loading…</p> : null}
      {found && !loading ? (
        <ul className="print-section__list">
          {found.products.length === 0 ? (
            <li className="client-portal__note">
              Nothing has all of these. Set one back to Any.
            </li>
          ) : null}
          {found.products.map((p) => (
            <li className="print-section__row" key={p.sku}>
              <span>
                <span className="print-section__name">
                  {p.size
                    ? `${p.size.width} × ${p.size.height} ${p.size.units}`
                    : p.sku}
                </span>
                <span className="client-portal__note">{p.description}</span>
              </span>
              <span className="print-section__actions">
                <Button
                  onClick={() => onPick(p.sku)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Use this
                </Button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
