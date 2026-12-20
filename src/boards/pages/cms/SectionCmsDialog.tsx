import { useState } from "react";
import type { CmsContent, PageCms } from "../../../../config/cmsBinding.js";
import { type CmsCollection, fieldValue } from "../../../../config/cmsModel.js";
import {
  SECTION_CMS_LABELS,
  SECTION_CMS_PARTS,
  type SectionCms,
  type SectionCmsPart,
  sectionItem,
} from "../../../../config/cmsSections.js";
import {
  type ConceptSlot,
  everyElement,
} from "../../../../config/conceptSlots.js";
import type { PageContentSection } from "../../../../config/pageSections.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import type { usePageCanvas } from "../usePageCanvas";
import { CmsConnectDialog } from "./CmsConnectDialog";
import { bindableFields, linkFields } from "./cmsEdit";
import { useSiteCms } from "./SiteCms";
import {
  fillGroup,
  fillSlot,
  slotList,
  unfillGroup,
  unfillSlot,
} from "./slotFill";
import "./CmsConnectDialog.css";

/**
 * A section's content in one place, opened from its row in Layers: which
 * item it shows (its heading, words, picture and link each read a field of
 * it), and whether its cards repeat, for each item of a collection or for
 * the items its item names (a section's own Features). Each card's parts are
 * then connected in Connect to CMS. The right panel shows only the values.
 */

type Editor = ReturnType<typeof usePageCanvas>;

const NONE = "__none";
const PAGE = "__page";
const EACH = "each:";
const NAMED = "named:";
const SLOT = "__slot";

const withSectionCms = (
  cms: PageCms | undefined,
  id: string,
  binding: SectionCms | null
): PageCms | undefined => {
  const { [id]: _old, ...rest } = cms?.sections ?? {};
  const sections = binding ? { ...rest, [id]: binding } : rest;
  const { sections: _s, ...without }: PageCms = {
    bindings: {},
    lists: {},
    ...cms,
  };
  return Object.keys(sections).length ? { ...without, sections } : without;
};

const partFields = (collection: CmsCollection, part: SectionCmsPart) => {
  if (part === "link") {
    return linkFields(collection);
  }
  return bindableFields(collection, part === "image" ? "image" : "text");
};

/**
 * What repeats in a section: everything in it, or one group inside it (a
 * grid of cards under a heading), whose own layout the copies then keep.
 */
const useCardsTarget = (editor: Editor, slot: ConceptSlot) => {
  const own = editor.page.cms;
  const whole = slotList(editor, slot);
  const groups = everyElement(slot.elements).filter(
    (el) =>
      el.group &&
      el.group.elements.length > 0 &&
      !(whole && el === slot.elements[0])
  );
  const [picked, setPicked] = useState<string | null>(null);
  const listed = groups.find((g) => own?.lists[g.id])?.id;
  const targetId = picked ?? (whole ? SLOT : (listed ?? SLOT));
  const target = groups.find((g) => g.id === targetId);
  const list = target ? (own?.lists[target.id] ?? null) : whole;
  const fill = (
    next: Parameters<typeof fillSlot>[2],
    connect?: Parameters<typeof fillSlot>[3]
  ) =>
    target
      ? fillGroup(editor, target, next, connect)
      : fillSlot(editor, slot, next, connect);
  const unfill = () =>
    target ? unfillGroup(editor, target) : unfillSlot(editor, slot);
  // The cards the Connect dialog maps: the group's, or the section's.
  const mapSlot: ConceptSlot = target ? { elements: [target] } : slot;
  return { fill, groups, list, mapSlot, setPicked, targetId, unfill };
};

/** Which part of the section repeats: all of it, or one group inside. */
function RepeatTarget({
  groups,
  onPick,
  targetId,
}: {
  groups: readonly ReviewConceptElement[];
  onPick: (id: string) => void;
  targetId: string;
}) {
  if (!groups.length) {
    return null;
  }
  return (
    <label className="cms-connect__field">
      <span>What repeats</span>
      <select
        aria-label="What repeats"
        className="cms-connect__input"
        onChange={(e) => onPick(e.target.value)}
        value={targetId}
      >
        <option value={SLOT}>Everything in the section</option>
        {groups.map((g, i) => (
          <option key={g.id} value={g.id}>
            {g.layerName || `Group ${i + 1}`}: the {g.group?.elements.length}{" "}
            inside it
          </option>
        ))}
      </select>
    </label>
  );
}

/** The item a connected section shows now, when the CMS is loaded. */
const shownItem = (
  binding: SectionCms | undefined,
  content: CmsContent | null | undefined
) => (binding && content ? sectionItem(binding, content, null) : null);

/** What the section's Layers row says it shows. */
export const sectionCmsSummary = (
  page: Editor["page"],
  section: PageContentSection,
  collections: readonly CmsCollection[]
): string | null => {
  const binding = page.cms?.sections?.[section.id];
  const name = (id?: string) => collections.find((c) => c.id === id)?.name;
  const shows = binding
    ? (name(binding.collectionId ?? page.cms?.pageOf) ?? "Page item")
    : null;
  const [first] = section.slot?.elements ?? [];
  const list =
    section.slot?.elements.length === 1 && first
      ? page.cms?.lists[first.id]
      : undefined;
  const cards = list ? name(list.collectionId) : null;
  if (shows && cards) {
    return `${shows} · ${cards}`;
  }
  return shows ?? cards ?? null;
};

export function SectionCmsDialog({
  editor,
  onClose,
  section,
}: {
  editor: Editor;
  onClose: () => void;
  section: PageContentSection;
}) {
  const site = useSiteCms();
  const [mapping, setMapping] = useState(false);
  const collections = site?.content?.collections ?? [];
  const items = site?.content?.items ?? [];
  const own = editor.page.cms;
  const binding = own?.sections?.[section.id];
  const sourceId = binding ? (binding.collectionId ?? own?.pageOf) : undefined;
  const source = collections.find((c) => c.id === sourceId);
  const save = (next: SectionCms | null) =>
    editor.setCms(withSectionCms(editor.resolved.cms, section.id, next));
  const slot = section.slot ?? { elements: [] };
  const { fill, groups, list, mapSlot, setPicked, targetId, unfill } =
    useCardsTarget(editor, slot);
  // The item it shows now: a part reading a field that item leaves empty
  // (a background picture it has none of) stays as designed, said here.
  const shown = shownItem(binding, site?.content);
  const emptyIn = (part: SectionCmsPart) => {
    const field = binding?.fields[part];
    return Boolean(field && shown && !fieldValue(shown, field));
  };
  const shows = binding ? (binding.collectionId ?? PAGE) : NONE;
  // The fields of the item it shows that name other items: its cards can
  // repeat for just those.
  const naming = (source?.fields ?? []).filter(
    (f) => (f.type === "references" || f.type === "reference") && f.collectionId
  );
  let cards = NONE;
  if (list?.from) {
    cards = `${NAMED}${list.from}`;
  } else if (list) {
    cards = `${EACH}${list.collectionId}`;
  }
  const setCards = (value: string) => {
    if (value === NONE) {
      unfill();
      return;
    }
    if (value.startsWith(NAMED)) {
      const field = naming.find((f) => f.id === value.slice(NAMED.length));
      if (field?.collectionId) {
        fill({
          collectionId: field.collectionId,
          from: field.id,
          limit: list?.limit ?? 12,
        });
      }
      return;
    }
    fill({
      collectionId: value.slice(EACH.length),
      limit: list?.limit ?? 12,
    });
  };
  return (
    <>
      <Dialog onOpenChange={(next) => (next ? null : onClose())} open>
        <DialogContent layout="form" size="lg">
          <div className="cms-connect">
            <DialogHeader>
              <DialogTitle>Section content</DialogTitle>
              <p className="cms-connect__lead">
                Where this section's words and cards come from. The right panel
                then shows what they say.
              </p>
            </DialogHeader>
            <label className="cms-connect__field">
              <span>The section shows</span>
              <select
                aria-label="The section shows"
                className="cms-connect__input"
                onChange={(e) => {
                  const { value } = e.target;
                  if (value === NONE) {
                    save(null);
                  } else if (value === PAGE) {
                    save({ fields: binding?.fields ?? {} });
                  } else {
                    save({ collectionId: value, fields: {}, pick: "first" });
                  }
                }}
                value={shows}
              >
                <option value={NONE}>Its own words</option>
                {own?.pageOf ? (
                  <option value={PAGE}>This page's item</option>
                ) : null}
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    An item of {c.name}
                  </option>
                ))}
              </select>
            </label>
            {binding?.collectionId ? (
              <label className="cms-connect__field">
                <span>Which item</span>
                <select
                  aria-label="Which item"
                  className="cms-connect__input"
                  onChange={(e) => save({ ...binding, pick: e.target.value })}
                  value={binding.pick ?? "first"}
                >
                  <option value="first">The first published</option>
                  <option value="featured">The first featured</option>
                  {items
                    .filter(
                      (i) =>
                        i.collectionId === binding.collectionId &&
                        i.status === "published"
                    )
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.title}
                      </option>
                    ))}
                </select>
              </label>
            ) : null}
            {binding && source ? (
              <>
                <span className="cms-connect__caption">Its words</span>
                <ul className="cms-connect__parts">
                  {SECTION_CMS_PARTS.map((part) => (
                    <li className="cms-connect__part" key={part}>
                      <span className="cms-connect__thumb">
                        {SECTION_CMS_LABELS[part].charAt(0)}
                      </span>
                      <span className="cms-connect__now">
                        {SECTION_CMS_LABELS[part]}
                        {emptyIn(part) ? (
                          <small className="cms-connect__empty">
                            {" "}
                            Empty in “{shown?.title}”: shows as designed
                          </small>
                        ) : null}
                      </span>
                      <select
                        aria-label={`${SECTION_CMS_LABELS[part]} from`}
                        className="cms-connect__input"
                        onChange={(e) => {
                          const { [part]: _old, ...fields } = binding.fields;
                          save({
                            ...binding,
                            fields:
                              e.target.value === NONE
                                ? fields
                                : { ...fields, [part]: e.target.value },
                          });
                        }}
                        value={binding.fields[part] ?? NONE}
                      >
                        <option value={NONE}>Designed</option>
                        {partFields(source, part).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {slot.elements.length ? (
              <>
                <RepeatTarget
                  groups={groups}
                  onPick={setPicked}
                  targetId={targetId}
                />
                <label className="cms-connect__field">
                  <span>Its cards</span>
                  <select
                    aria-label="Its cards"
                    className="cms-connect__input"
                    onChange={(e) => setCards(e.target.value)}
                    value={cards}
                  >
                    <option value={NONE}>Designed by hand</option>
                    {naming.map((f) => (
                      <option key={f.id} value={`${NAMED}${f.id}`}>
                        One for each of this item's {f.name}
                      </option>
                    ))}
                    {collections.map((c) => (
                      <option key={c.id} value={`${EACH}${c.id}`}>
                        One for each item of {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="cms-connect__actions">
                  <button
                    className="cms-button"
                    onClick={() => setMapping(true)}
                    type="button"
                  >
                    {list
                      ? "What each part of a card shows…"
                      : "Make a collection from these cards…"}
                  </button>
                </div>
              </>
            ) : null}
            <div className="cms-connect__actions">
              <button
                aria-label="Close content"
                className="cms-button cms-button--primary"
                onClick={onClose}
                type="button"
              >
                Close
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {mapping ? (
        <CmsConnectDialog
          connected={list?.collectionId}
          onClose={() => setMapping(false)}
          onConnect={(collectionId, connect) =>
            fill({ ...(list ?? { limit: 12 }), collectionId }, connect)
          }
          open
          slot={mapSlot}
        />
      ) : null}
    </>
  );
}
