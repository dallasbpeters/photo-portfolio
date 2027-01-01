import { ArrowLeft, ChevronRight, RefreshCw, Table2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  type AirtableContent,
  type AirtableRecord,
  rowTitle,
} from "../../../config/airtable";
import { MAX_COVER_REFERENCES } from "../../../config/coverModels";
import { airtableApi } from "../../../services/airtableApi";
import type { BrandKit } from "../../../services/brandKitService";
import { AirtableTablePick } from "../../AirtableTablePick";
import { useActiveBrand } from "../../brand/ActiveBrand";
import {
  inBrandOrder,
  type RowScene,
  rowColors,
  sceneOf,
} from "./airtableRows";
import { PromptPop } from "./PromptPop";
import type { CoverStudio } from "./useCoverStudio";
import { useCoverTable } from "./useCoverTable";

/**
 * Rows from the studio's Airtable, for the prompt. A row with a scene fills
 * the words and the four colors in one press. Any other row opens to its
 * cells: text goes in the words, a picture becomes a reference.
 */

/** More than this and there is a box to find a row by. */
const ENOUGH_TO_FIND = 8;

interface RowsProps {
  close: () => void;
  kit: BrandKit;
  studio: CoverStudio;
}

/** One row's cells, each of them a press. */
function Cells({
  close,
  content,
  onBack,
  onPicture,
  record,
  studio,
}: Omit<RowsProps, "kit"> & {
  content: AirtableContent;
  onBack: () => void;
  onPicture: (recordId: string, pictureId: string) => Promise<string>;
  record: AirtableRecord;
}) {
  const [busy, setBusy] = useState(false);
  const { references, setReferences } = studio;
  const refer = async (pictureId: string) => {
    if (references.length >= MAX_COVER_REFERENCES) {
      toast.error(`A cover takes up to ${MAX_COVER_REFERENCES} references`);
      return;
    }
    setBusy(true);
    try {
      const url = await onPicture(record.id, pictureId);
      if (!references.some((r) => r.url === url)) {
        setReferences([...references, { url, use: "style" }]);
      }
      close();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not get the picture"
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="cover-pop__part">
      <button
        className="cover-maker__quiet cover-rows__back"
        onClick={onBack}
        type="button"
      >
        <ArrowLeft aria-hidden size={13} /> All rows
      </button>
      <h3>{rowTitle(content, record)}</h3>
      <ul className="cover-choices">
        {content.fields.map(({ id, name }) => {
          const value = record.values[id];
          return value ? (
            <li key={id}>
              <button
                className="cover-choice"
                disabled={busy}
                onClick={() => {
                  if (value.kind === "picture") {
                    void refer(value.pictureId);
                    return;
                  }
                  studio.addWords(value.text);
                  close();
                }}
                type="button"
              >
                {value.kind === "picture" ? (
                  <img alt="" height={40} src={value.preview} width={60} />
                ) : null}
                <span className="cover-choice__words">
                  <span className="cover-choice__note">{name}</span>
                  <span className="cover-rows__text">
                    {value.kind === "picture"
                      ? "Use as a reference"
                      : value.text}
                  </span>
                </span>
              </button>
            </li>
          ) : null;
        })}
      </ul>
    </section>
  );
}

function Rows({
  close,
  content,
  kit,
  onPicture,
  studio,
}: RowsProps & {
  content: AirtableContent;
  onPicture: (recordId: string, pictureId: string) => Promise<string>;
}) {
  const kits = useActiveBrand()?.kits ?? [];
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState("");
  const opened = content.records.find((r) => r.id === openId);
  if (opened) {
    return (
      <Cells
        close={close}
        content={content}
        onBack={() => setOpenId("")}
        onPicture={onPicture}
        record={opened}
        studio={studio}
      />
    );
  }
  const fill = ({ colors: names, scene }: RowScene) => {
    // The brand in use first, then its parent and the brands beside it, as
    // one of them may call the same color by another name.
    const family = kits.filter(
      (k) =>
        k.id !== kit.id &&
        (k.id === kit.parentId ||
          k.parentId === kit.id ||
          (k.parentId && k.parentId === kit.parentId))
    );
    const { colors, missing } = rowColors(
      names,
      [kit, ...family].map((k) => k.resolvedDoc.palette)
    );
    studio.fillScene(scene, colors);
    if (missing.length > 0) {
      toast.warning(
        `${kit.name} has no color called ${missing.join(" or ")}, so the brand's own is used there`
      );
    }
    close();
  };
  const wanted = query.trim().toLowerCase();
  const rows = inBrandOrder(content, kit.name).filter((r) =>
    rowTitle(content, r).toLowerCase().includes(wanted)
  );
  if (content.records.length === 0) {
    return <p className="cover-maker__label">The table has no rows yet.</p>;
  }
  return (
    <>
      {content.records.length > ENOUGH_TO_FIND ? (
        <input
          aria-label="Find a row"
          className="studio__input"
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Find in ${content.records.length} rows`}
          type="search"
          value={query}
        />
      ) : null}
      <ul aria-label="Rows" className="cover-choices cover-rows">
        {rows.map((record) => {
          const row = sceneOf(content, record);
          return (
            <li key={record.id}>
              <button
                className="cover-choice"
                onClick={() => (row ? fill(row) : setOpenId(record.id))}
                type="button"
              >
                <span className="cover-choice__words">
                  <span>{rowTitle(content, record)}</span>
                  {row?.idea ? (
                    <span className="cover-choice__note">{row.idea}</span>
                  ) : null}
                </span>
                {row?.brand ? (
                  <span className="cover-choice__aside">{row.brand}</span>
                ) : null}
                {row ? null : <ChevronRight aria-hidden size={14} />}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function FromTable({ close, kit, studio }: RowsProps) {
  const { content, link, pickTable, picked, table } = useCoverTable(kit.id);
  const [changing, setChanging] = useState(false);
  const say = (words: string) => <p className="cover-maker__label">{words}</p>;
  if (link.error) {
    return say("Could not load the brand's Airtable");
  }
  if (!link.data) {
    return say("Loading…");
  }
  if (!link.data.ready) {
    return say("Airtable is not set up yet.");
  }
  if (!table || changing) {
    return (
      <AirtableTablePick
        hint="Pick the table covers are filled from. The Canvas keeps its own."
        kitId={kit.id}
        onPick={(next) => {
          pickTable(next);
          setChanging(false);
        }}
        verb="Use this table"
      />
    );
  }
  return (
    <>
      <div className="cover-rows__head">
        <span>{table.label}</span>
        <button
          className="cover-maker__quiet"
          onClick={() => setChanging(true)}
          type="button"
        >
          Change table
        </button>
        <button
          aria-label="Refresh from Airtable"
          className="cover-rows__refresh"
          onClick={() => void content.mutate()}
          title="Refresh from Airtable"
          type="button"
        >
          <RefreshCw aria-hidden size={14} />
        </button>
      </div>
      {content.error ? say("Could not load the Airtable rows") : null}
      {content.data ? (
        <Rows
          close={close}
          content={content.data}
          kit={kit}
          onPicture={async (recordId, pictureId) =>
            (await airtableApi.picture(kit.id, recordId, pictureId, picked)).url
          }
          studio={studio}
        />
      ) : null}
      {content.data || content.error ? null : say("Loading the rows…")}
    </>
  );
}

export function AirtablePill({ studio }: { studio: CoverStudio }) {
  const kit = useActiveBrand()?.kit;
  return (
    <PromptPop
      className="prompt__start"
      label="Fill from Airtable"
      title="Fill from Airtable"
      trigger={
        <>
          <Table2 aria-hidden size={14} />
          <span className="prompt__start-word">Airtable</span>
        </>
      }
    >
      {(close) =>
        kit ? (
          <FromTable close={close} key={kit.id} kit={kit} studio={studio} />
        ) : (
          <p className="cover-maker__label">
            Pick a brand first. Each brand has its own table.
          </p>
        )
      }
    </PromptPop>
  );
}
