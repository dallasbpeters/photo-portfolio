import { useState } from "react";
import {
  type CmsList,
  MAX_LIST_ITEMS,
  type PageCms,
} from "../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../config/cmsModel.js";
import type { ConceptSlot } from "../../../../config/conceptSlots.js";
import { PageNumber, PageSelect } from "../PageFields";
import type { usePageCanvas } from "../usePageCanvas";
import { CmsConnectDialog } from "./CmsConnectDialog";
import { withList } from "./cmsEdit";
import { useSiteCms } from "./SiteCms";
import { fillSlot, slotList, unfillSlot } from "./slotFill";

/**
 * A slot filled from the CMS, as Framer's Collection List fills a stack: its
 * first component becomes the template, repeated once per item of the
 * collection picked, and the components made by hand beside it go (⌘Z
 * brings them back). Each copy's words and pictures then come from its
 * item's fields (the template's own CMS group). "By hand" undoes it.
 */

type Editor = ReturnType<typeof usePageCanvas>;

const ANY = "__any";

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
  // Already filled: one collection list, holding the template.
  const filling = slotList(editor, slot);
  const fill = (
    collectionId: string,
    connect: (cms: PageCms | undefined) => PageCms | undefined = (c) => c
  ) => fillSlot(editor, slot, { collectionId, limit: 12 }, connect);
  const byHand = () => unfillSlot(editor, slot);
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
          onConnect={(collectionId, connect) =>
            filling
              ? fillSlot(editor, slot, { ...filling, collectionId }, connect)
              : fill(collectionId, connect)
          }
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
