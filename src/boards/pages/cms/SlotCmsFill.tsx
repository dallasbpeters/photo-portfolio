import { useState } from "react";
import {
  type CmsList,
  MAX_LIST_ITEMS,
  type PageCms,
} from "../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../config/cmsModel.js";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import type { ConceptSlot } from "../../../../config/conceptSlots.js";
import type { PageContentSection } from "../../../../config/pageSections.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { PageNumber, PageSelect } from "../PageFields";
import type { usePageCanvas } from "../usePageCanvas";
import { CmsConnectDialog } from "./CmsConnectDialog";
import { withList } from "./cmsEdit";
import { useSiteCms } from "./SiteCms";

/**
 * A slot filled from the CMS, as Framer's Collection List fills a stack: its
 * first component becomes the template, repeated once per item of the
 * collection picked, and the components made by hand beside it go (⌘Z
 * brings them back). Each copy's words and pictures then come from its
 * item's fields (the template's own CMS group). "By hand" undoes it.
 */

type Editor = ReturnType<typeof usePageCanvas>;

const ANY = "__any";

/** The page's sections with one slot (found by its first component) replaced. */
const withSlot = (
  sections: PageContentSection[],
  slot: ConceptSlot,
  next: ConceptSlot
): PageContentSection[] => {
  const first = slot.elements[0]?.id;
  const swap = (s?: ConceptSlot) => (s?.elements[0]?.id === first ? next : s);
  return sections.map((section) => ({
    ...section,
    ...(section.slot ? { slot: swap(section.slot) } : {}),
    ...(section.story
      ? {
          story: {
            ...section.story,
            chapters: section.story.chapters.map((chapter) =>
              chapter.slot ? { ...chapter, slot: swap(chapter.slot) } : chapter
            ),
          },
        }
      : {}),
  }));
};

export function SlotCmsFill({
  editor,
  slot,
}: {
  editor: Editor;
  slot: ConceptSlot;
}) {
  const content = useSiteCms()?.content;
  const [connecting, setConnecting] = useState(false);
  const [first] = slot.elements;
  // With no collection yet, the cards can still make the first.
  if (!(content && first)) {
    return null;
  }
  const lists = editor.page.cms?.lists ?? {};
  // Already filled: one collection list, holding the template.
  const filling =
    slot.elements.length === 1 && lists[first.id] ? lists[first.id] : null;
  const sections = editor.page.sections ?? [];
  const fill = (
    collectionId: string,
    connect: (cms: PageCms | undefined) => PageCms | undefined = (c) => c
  ) => {
    const group = createConceptElement("group", editor.doc);
    const list: ReviewConceptElement = {
      ...group,
      group: {
        ...(group.group ?? { elements: [] }),
        // Laid out as the slot lays its components: a grid stays a grid.
        align: slot.align,
        columnMin: slot.columnMin,
        columns: slot.columns,
        elements: [first],
        gap: slot.gap,
        layout: slot.layout,
        wrap: slot.wrap,
      },
      layoutItem: { width: { mode: "fill" } },
    };
    const cms = connect(
      withList(editor.resolved.cms, group.id, {
        collectionId,
        limit: 12,
      })
    );
    editor.write({
      ...editor.resolved,
      ...(cms ? { cms } : {}),
      // The list lays the copies out as the slot did; the slot now holds the
      // list alone, stacked, so a grid of copies isn't squeezed in one cell.
      sections: withSlot(sections, slot, {
        ...slot,
        elements: [list],
        layout: "column",
      }),
    });
  };
  const byHand = () => {
    const template = first.group?.elements[0];
    if (!(filling && template)) {
      return;
    }
    const cms = withList(editor.resolved.cms, first.id, null);
    editor.write({
      ...editor.resolved,
      ...(cms ? { cms } : {}),
      // Back as it was laid out: the list's own layout.
      sections: withSlot(sections, slot, {
        ...slot,
        align: first.group?.align,
        columnMin: first.group?.columnMin,
        columns: first.group?.columns,
        elements: [template],
        gap: first.group?.gap,
        layout: first.group?.layout,
        wrap: first.group?.wrap,
      }),
    });
  };
  const others = slot.elements.length - 1;
  const named = content.collections.find(
    (c) => c.id === filling?.collectionId
  )?.name;
  return (
    <>
      <div className="page-builder__row">
        {filling ? (
          <span className="page-builder__hint">
            Repeats for each item of {named ?? "its collection"}.
          </span>
        ) : null}
        <button
          className="page-builder__button"
          onClick={() => setConnecting(true)}
          type="button"
        >
          {filling ? "Edit connection" : "Connect to CMS"}
        </button>
        {filling ? (
          <button
            className="page-builder__button"
            onClick={byHand}
            type="button"
          >
            Disconnect
          </button>
        ) : null}
      </div>
      {connecting ? (
        <CmsConnectDialog
          connected={filling?.collectionId}
          onClose={() => setConnecting(false)}
          onConnect={(collectionId, connect) => {
            if (filling) {
              const cms = connect(
                withList(editor.resolved.cms, first.id, {
                  ...filling,
                  collectionId,
                })
              );
              editor.write({ ...editor.resolved, ...(cms ? { cms } : {}) });
            } else {
              fill(collectionId, connect);
            }
          }}
          open
          slot={slot}
        />
      ) : null}
      {filling ? (
        <FillOptions
          collection={content.collections.find(
            (c) => c.id === filling.collectionId
          )}
          list={filling}
          save={(next) => {
            const cms = withList(editor.resolved.cms, first.id, next);
            editor.write({ ...editor.resolved, ...(cms ? { cms } : {}) });
          }}
        />
      ) : null}
      {filling ? null : (
        <p className="page-builder__hint">
          The first component becomes the template, repeated for each item
          {others > 0
            ? `; the other ${others} become items of a new collection, or go (⌘Z brings them back)`
            : ""}
          .
        </p>
      )}
    </>
  );
}

/** Which items fill the slot: those with a toggle on, and how many. */
function FillOptions({
  collection,
  list,
  save,
}: {
  collection: CmsCollection | undefined;
  list: CmsList;
  save: (list: CmsList) => void;
}) {
  const toggles = (collection?.fields ?? []).filter((f) => f.type === "toggle");
  return (
    <div className="page-builder__numbers">
      {toggles.length ? (
        <PageSelect
          label="Only items where"
          onChange={(field) => {
            const { onlyWhere: _old, ...rest } = list;
            save(field === ANY ? rest : { ...rest, onlyWhere: field });
          }}
          options={[
            { label: "Any item", value: ANY },
            ...toggles.map((f) => ({ label: `${f.name} is on`, value: f.id })),
          ]}
          value={list.onlyWhere ?? ANY}
        />
      ) : null}
      <PageNumber
        label="Show at most"
        max={MAX_LIST_ITEMS}
        min={1}
        onChange={(limit) => save({ ...list, limit })}
        value={list.limit}
      />
    </div>
  );
}
