import { useState } from "react";
import { toast } from "sonner";
import type { PageCms } from "../../../../config/cmsBinding.js";
import {
  type CardPart,
  cardParts,
  PART_FIELD_TYPE,
  PART_LABEL,
  partValue,
  suggestedNames,
} from "../../../../config/cmsConnect.js";
import {
  type CmsCollection,
  type CmsField,
  fieldIdOf,
} from "../../../../config/cmsModel.js";
import type { ConceptSlot } from "../../../../config/conceptSlots.js";
import { slugify } from "../../../../config/pageRoute.js";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { bindableFields, linkFields, withLink, withProp } from "./cmsEdit";
import { useSiteCms } from "./SiteCms";
import "./CmsConnectDialog.css";

/**
 * Connect a section's cards to the CMS in one place, as BYQ does: pick a
 * collection, or make one from these cards; then see every part of a card
 * (its title, words, pictures, icon, link), what it shows now, and what it
 * reads. A new collection takes the cards as its items, so nothing typed is
 * lost; the first card becomes the template the items fill.
 */

const NEW = "__new";
const OFF = "__off";

interface Row {
  /** An existing collection's field it reads; OFF for none. */
  field: string;
  /** A new collection's field name. */
  name: string;
  on: boolean;
}

/** The fields of a collection a part can read. */
const fieldsFor = (collection: CmsCollection, part: CardPart) => {
  if (part.kind === "link") {
    return linkFields(collection);
  }
  if (part.kind === "image" || part.kind === "icon") {
    return bindableFields(collection, part.kind);
  }
  return bindableFields(collection, "text");
};

/** Each part's first fitting field: by name, else the first unused. */
const guessFields = (
  collection: CmsCollection,
  parts: readonly CardPart[],
  names: readonly string[]
): Row[] => {
  const used = new Set<string>();
  return parts.map((part, i) => {
    const options = fieldsFor(collection, part);
    const named = options.find(
      (o) => o.label.toLowerCase() === names[i]?.toLowerCase()
    );
    const pick = named ??
      options.find((o) => !used.has(o.value)) ?? { value: OFF };
    used.add(pick.value);
    return { field: pick.value, name: names[i] ?? "", on: pick.value !== OFF };
  });
};

/** Unique field ids for the new fields, by their names. */
const newFields = (
  parts: readonly CardPart[],
  rows: readonly Row[]
): (CmsField | "title" | null)[] => {
  const taken = new Set<string>(["title", "slug"]);
  return parts.map((part, i) => {
    const row = rows[i];
    if (!row?.on) {
      return null;
    }
    if (row.name.trim().toLowerCase() === "title" && !taken.has("·title")) {
      taken.add("·title");
      return "title";
    }
    let id = fieldIdOf(row.name || PART_LABEL[part.kind]);
    for (let n = 2; taken.has(id); n += 1) {
      id = `${fieldIdOf(row.name || PART_LABEL[part.kind])}${n}`;
    }
    taken.add(id);
    return {
      id,
      name: row.name.trim() || PART_LABEL[part.kind],
      type: PART_FIELD_TYPE[part.kind],
    };
  });
};

/** The page's connections with each part reading its field. */
const bound = (
  cms: PageCms | undefined,
  parts: readonly CardPart[],
  fields: readonly (string | null)[]
) =>
  parts.reduce<PageCms | undefined>((next, part, i) => {
    const field = fields[i];
    if (!field) {
      return next;
    }
    return part.prop === "link"
      ? withLink(next, part.elementId, field)
      : withProp(next, part.elementId, part.prop, field);
  }, cms);

/** A card as an item: its title, and each part's value by its field id. */
const itemOf = (
  card: ConceptSlot["elements"][number],
  parts: readonly CardPart[],
  ids: readonly (string | null)[]
) => {
  const values: Record<string, string> = {};
  let itemTitle = "";
  for (const [j, part] of parts.entries()) {
    const id = ids[j];
    const value = partValue(card, part);
    if (id === "title") {
      itemTitle = value;
    } else if (id && value) {
      values[id] = value;
    }
  }
  return { itemTitle, values };
};

export function CmsConnectDialog({
  connected,
  onClose,
  onConnect,
  open,
  slot,
}: {
  /** The collection the slot already repeats, if any. */
  connected?: string;
  onClose: () => void;
  /** Repeat the template for the collection, with these connections. */
  onConnect: (
    collectionId: string,
    cms: (current: PageCms | undefined) => PageCms | undefined
  ) => void;
  open: boolean;
  slot: ConceptSlot;
}) {
  const site = useSiteCms();
  const collections = site?.content?.collections ?? [];
  // Already connected: the list holds the template; else the first card.
  const template = connected
    ? (slot.elements[0]?.group?.elements[0] ?? slot.elements[0])
    : slot.elements[0];
  const templateCards = template ? [template] : [];
  const cards = connected ? templateCards : slot.elements;
  const parts = template ? cardParts(template) : [];
  const names = suggestedNames(parts);
  const [choice, setChoice] = useState(connected ?? NEW);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const chosen = collections.find((c) => c.id === choice);
  const [rows, setRows] = useState<Row[]>(() =>
    chosen
      ? guessFields(chosen, parts, names)
      : names.map((n) => ({ field: OFF, name: n, on: true }))
  );
  const pick = (id: string) => {
    setChoice(id);
    const c = collections.find((one) => one.id === id);
    setRows(
      c
        ? guessFields(c, parts, names)
        : names.map((n) => ({ field: OFF, name: n, on: true }))
    );
  };
  const setRow = (i: number, patch: Partial<Row>) =>
    setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const connectNew = async () => {
    if (!site) {
      return;
    }
    const made = newFields(parts, rows);
    const title = name.trim() || "Items";
    const collection = await site.saveCollection({
      fields: made.filter((f): f is CmsField => Boolean(f && f !== "title")),
      name: title,
      slug: slugify(slug || title) || "items",
    });
    if (!collection) {
      return;
    }
    const ids = made.map((f) => {
      if (!f) {
        return null;
      }
      return f === "title"
        ? "title"
        : (collection.fields.find((field) => field.name === f.name)?.id ??
            null);
    });
    // The cards as they are, each an item, in order, saved one after another.
    await cards.reduce(async (previous, card, i) => {
      await previous;
      const { itemTitle, values } = itemOf(card, parts, ids);
      const shown = itemTitle || `Item ${i + 1}`;
      await site.saveItem({
        collectionId: collection.id,
        slug: slugify(shown) || `item-${i + 1}`,
        sortOrder: i,
        status: "published",
        title: shown,
        values,
      });
    }, Promise.resolve());
    onConnect(collection.id, (cms) => bound(cms, parts, ids));
  };

  const connect = async () => {
    setBusy(true);
    try {
      if (chosen) {
        const fields = rows.map((r) =>
          r.on && r.field !== OFF ? r.field : null
        );
        onConnect(chosen.id, (cms) => bound(cms, parts, fields));
      } else {
        await connectNew();
      }
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't connect it");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog onOpenChange={(next) => (next ? null : onClose())} open={open}>
      <DialogContent layout="form" size="lg">
        <div className="cms-connect">
          <DialogHeader>
            <DialogTitle>Connect to CMS</DialogTitle>
            <p className="cms-connect__lead">
              {connected
                ? "What each part of a card shows, from its item."
                : `This section has ${cards.length} ${cards.length === 1 ? "card" : "cards"}. Choose where they come from, and what each part of a card shows.`}
            </p>
          </DialogHeader>
          <label className="cms-connect__field">
            <span>Collection</span>
            <select
              className="cms-connect__input"
              onChange={(e) => pick(e.target.value)}
              value={choice}
            >
              {connected ? null : (
                <option value={NEW}>New collection from these cards</option>
              )}
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {chosen ? null : (
            <div className="cms-connect__names">
              <label className="cms-connect__field">
                <span>Name</span>
                <input
                  className="cms-connect__input"
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Services"
                  value={name}
                />
              </label>
              <label className="cms-connect__field">
                <span>Own pages at (optional)</span>
                <input
                  className="cms-connect__input"
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder={`/${slugify(name) || "services"}`}
                  value={slug}
                />
              </label>
            </div>
          )}
          <span className="cms-connect__caption">Each part of a card</span>
          <ul className="cms-connect__parts">
            {parts.map((part, i) => {
              const row = rows[i] ?? { field: OFF, name: "", on: false };
              return (
                <li
                  className="cms-connect__part"
                  data-off={row.on ? undefined : ""}
                  key={`${part.elementId}-${part.prop}`}
                >
                  <span className="cms-connect__thumb">
                    {part.kind === "image" && part.value ? (
                      <img alt="" height={40} src={part.value} width={40} />
                    ) : (
                      PART_LABEL[part.kind].charAt(0)
                    )}
                  </span>
                  <span className="cms-connect__now" title={part.value}>
                    {part.value || "Empty"}
                  </span>
                  {chosen ? (
                    <select
                      aria-label={`${part.value || PART_LABEL[part.kind]} from`}
                      className="cms-connect__input"
                      onChange={(e) =>
                        setRow(i, {
                          field: e.target.value,
                          on: e.target.value !== OFF,
                        })
                      }
                      value={row.field}
                    >
                      <option value={OFF}>Designed</option>
                      {fieldsFor(chosen, part).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      aria-label={`Field for ${part.value || PART_LABEL[part.kind]}`}
                      className="cms-connect__input"
                      onChange={(e) => setRow(i, { name: e.target.value })}
                      value={row.name}
                    />
                  )}
                  <span className="cms-connect__type">
                    {PART_LABEL[part.kind]}
                  </span>
                  <input
                    aria-checked={row.on}
                    aria-label={`Connect ${part.value || PART_LABEL[part.kind]}`}
                    checked={row.on}
                    className="cms-connect__switch"
                    onChange={(e) => setRow(i, { on: e.target.checked })}
                    role="switch"
                    type="checkbox"
                  />
                </li>
              );
            })}
          </ul>
          <div className="cms-connect__actions">
            <button className="cms-button" onClick={onClose} type="button">
              Cancel
            </button>
            <button
              className="cms-button cms-button--primary"
              disabled={busy || parts.length === 0}
              onClick={() => void connect()}
              type="button"
            >
              {busy ? "Connecting…" : "Connect"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
