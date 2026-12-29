"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";
import {
  PRINTERS,
  type PrinterProduct,
  type PrinterService,
  type PrintFile,
  type PrintProduct,
  printerLabel,
} from "../../../config/printers";
import { printOrdersApi } from "../../../services/printOrdersApi";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { OptionSelect } from "../../ui/option-select";
import { GelatoPicker } from "../GelatoPicker";
import { errorOf } from "./printWords";

interface Draft {
  attributes: Record<string, string>;
  chosen: Record<string, string>;
  id?: string;
  label: string;
  service: PrinterService;
  sku: string;
}

const NO_DRAFT: Draft = {
  attributes: {},
  chosen: {},
  label: "",
  service: "gelato",
  sku: "",
};

/** The studio's side: what the client can order, from which files. */
export function ProductSetup({
  files,
  kitId,
  onChange,
  products,
}: {
  files: PrintFile[];
  kitId: string;
  onChange: (products: PrintProduct[]) => void;
  products: PrintProduct[];
}) {
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);
  const [found, setFound] = useState<PrinterProduct | null>(null);
  const [busy, setBusy] = useState<"find" | "save" | null>(null);

  const run = async (step: "find" | "save", act: () => Promise<void>) => {
    setBusy(step);
    try {
      await act();
    } catch (err) {
      toast.error(errorOf(err, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  };

  const find = (start: Draft) =>
    run("find", async () => {
      const product = await printOrdersApi.lookup(
        kitId,
        start.sku.trim(),
        start.service
      );
      setFound(product);
      setDraft({
        ...start,
        attributes: Object.fromEntries(
          Object.entries(product.attributes).map(([name, values]) => [
            name,
            start.attributes[name] ?? values[0] ?? "",
          ])
        ),
        chosen: Object.fromEntries(
          product.printAreas.map((area, i) => [
            area.name,
            start.chosen[area.name] ??
              (area.required ? (files[i]?.id ?? files[0]?.id ?? "") : ""),
          ])
        ),
      });
    });

  const save = (e: FormEvent) => {
    e.preventDefault();
    return run("save", async () => {
      const next = await printOrdersApi.saveProduct(kitId, {
        assets: Object.entries(draft.chosen)
          .filter(([, fileId]) => fileId)
          .map(([printArea, fileId]) => ({ fileId, printArea })),
        attributes: draft.attributes,
        id: draft.id,
        label: draft.label.trim(),
        service: draft.service,
        sku: found?.sku ?? draft.sku.trim(),
      });
      onChange(next);
      setDraft(NO_DRAFT);
      setFound(null);
      toast.success("Saved. The client can order it now.");
    });
  };

  const edit = (product: PrintProduct) =>
    void find({
      attributes: product.attributes,
      chosen: Object.fromEntries(
        product.assets.map((a) => [a.printArea, a.fileId])
      ),
      id: product.id,
      label: product.label,
      service: product.service,
      sku: product.sku,
    });

  const remove = async (product: PrintProduct) => {
    try {
      onChange(await printOrdersApi.deleteProduct(kitId, product.id));
    } catch (err) {
      toast.error(errorOf(err, "Could not remove it"));
    }
  };

  return (
    <form
      aria-label="Set up print products"
      className="print-section__block"
      onSubmit={(e) => void save(e)}
    >
      <h2 className="print-section__title">Products the client can order</h2>
      <p className="client-portal__note">
        Choose a printer, a product and the file for each printed side. The
        client sees the name and pays the printer's price. Gelato makes business
        cards, letterheads, envelopes and flyers. Prodigi makes art prints and
        wall art.{" "}
        <a
          href={PRINTERS.find((p) => p.service === draft.service)?.productsHelp}
          rel="noreferrer"
          target="_blank"
        >
          See {printerLabel(draft.service)}'s products
        </a>
      </p>
      {products.length ? (
        <ul className="print-section__list">
          {products.map((product) => (
            <li className="print-section__row" key={product.id}>
              <span>
                <span className="print-section__name">{product.label}</span>
                <span className="client-portal__note">
                  {printerLabel(product.service)} · {product.sku}
                </span>
              </span>
              <span className="print-section__actions">
                <Button
                  onClick={() => edit(product)}
                  size="sm"
                  variant="outline"
                >
                  Edit
                </Button>
                <Button
                  onClick={() => void remove(product)}
                  size="sm"
                  variant="outline"
                >
                  Remove
                </Button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="print-section__fields">
        <div className="stack stack--tight">
          <Label htmlFor="print-printer">Printer</Label>
          <OptionSelect
            id="print-printer"
            onValueChange={(value) => {
              setFound(null);
              setDraft((now) => ({
                ...now,
                service: value as PrinterService,
                sku: "",
              }));
            }}
            options={PRINTERS.map((p) => ({
              label: p.label,
              value: p.service,
            }))}
            value={draft.service}
          />
        </div>
        <div className="stack stack--tight">
          <Label htmlFor="print-label">Name the client sees</Label>
          <Input
            id="print-label"
            onChange={(e) =>
              setDraft((now) => ({ ...now, label: e.target.value }))
            }
            placeholder="Business cards"
            value={draft.label}
          />
        </div>
        <div className="stack stack--tight">
          <Label htmlFor="print-sku">
            {printerLabel(draft.service)} product code
          </Label>
          <Input
            id="print-sku"
            onChange={(e) =>
              setDraft((now) => ({ ...now, sku: e.target.value }))
            }
            value={draft.sku}
          />
        </div>
        <Button
          disabled={!draft.sku.trim() || busy !== null}
          onClick={() => void find(draft)}
          variant="outline"
        >
          {busy === "find" ? "Finding…" : "Find product"}
        </Button>
        {draft.service === "gelato" && !found ? (
          <GelatoPicker
            kitId={kitId}
            onPick={(sku) => void find({ ...draft, sku })}
          />
        ) : null}
      </div>
      {found ? (
        <>
          <p className="print-section__name">
            {found.description || found.sku}
            {found.size
              ? ` · ${found.size.width} × ${found.size.height} ${found.size.units}`
              : ""}
          </p>
          <div className="print-section__fields">
            {found.printAreas.map((area) => (
              <div className="stack stack--tight" key={area.name}>
                <Label htmlFor={`print-area-${area.name}`}>
                  {area.name === "default" ? "Print file" : `${area.name} side`}
                  {area.required ? "" : " (optional)"}
                </Label>
                <OptionSelect
                  id={`print-area-${area.name}`}
                  onValueChange={(value) =>
                    setDraft((now) => ({
                      ...now,
                      chosen: { ...now.chosen, [area.name]: value },
                    }))
                  }
                  options={[
                    ...(area.required ? [] : [{ label: "None", value: "" }]),
                    ...files.map((f) => ({ label: f.name, value: f.id })),
                  ]}
                  value={draft.chosen[area.name] ?? ""}
                />
              </div>
            ))}
            {Object.entries(found.attributes).map(([name, values]) => (
              <div className="stack stack--tight" key={name}>
                <Label htmlFor={`print-attr-${name}`}>{name}</Label>
                <OptionSelect
                  id={`print-attr-${name}`}
                  onValueChange={(value) =>
                    setDraft((now) => ({
                      ...now,
                      attributes: { ...now.attributes, [name]: value },
                    }))
                  }
                  options={values.map((v) => ({ label: v, value: v }))}
                  value={draft.attributes[name] ?? ""}
                />
              </div>
            ))}
          </div>
          <div className="client-area__actions">
            <Button
              onClick={() => {
                setDraft(NO_DRAFT);
                setFound(null);
              }}
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={busy !== null || !draft.label.trim()}
              type="submit"
            >
              {busy === "save" ? "Saving…" : "Save product"}
            </Button>
          </div>
        </>
      ) : null}
    </form>
  );
}
