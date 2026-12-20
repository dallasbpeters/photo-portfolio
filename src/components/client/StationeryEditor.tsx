import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  MAX_STATIONERY_NAME,
  type SideValues,
  STATIONERY_SIDES,
  type Stationery,
} from "../../../config/clientBrand";
import { FixedBrand } from "../../boards/brand/ActiveBrand";
import { brandLayoutsTool } from "../../boards/studio/layouts/brandLayouts";
import { saveBlob } from "../../boards/studio/render";
import { StudioPreview } from "../../boards/studio/StudioPreview";
import { useBrandPicture } from "../../boards/studio/useBrandPicture";
import type { BrandKit } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { canvasLink, makeCanvasDesign } from "./makeCanvasDesign";
import { StationeryDesign } from "./StationeryDesign";
import { StationeryDrag } from "./StationeryDrag";
import { StationeryFields } from "./StationeryFields";
import {
  brandOf,
  contextFor,
  drawValues,
  KIND_LABELS,
  logoFor,
  SIDES,
  sidePng,
  sideSvg,
  sidesPdf,
} from "./stationeryModel";
import "./Stationery.css";

const NOT_FILE = /[^\w.-]+/g;

export type Draft = Omit<Stationery, "id" | "updatedAt"> & {
  /** The design this new copy starts from. */
  from?: string;
  id?: string;
};

/**
 * One card or letterhead: each side drawn live, and the form that fills it.
 * The studio (`designer`) also has every setting for how it looks.
 */
export function StationeryEditor({
  designer,
  item,
  kit,
  onClose,
  onSaved,
}: {
  designer: boolean;
  item: Draft;
  kit: BrandKit;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const { confirm } = useConfirm();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(item);
  const [saved, setSaved] = useState<Draft>(item);
  const sides = STATIONERY_SIDES[item.kind];
  const [side, setSide] = useState(sides[0] ?? "");
  const [busy, setBusy] = useState(false);
  const brand = useMemo(() => brandOf(kit), [kit]);
  const values: SideValues = draft.sides[side] ?? {};
  const { image } = useBrandPicture(logoFor(kit, brand.copy, side, values));
  const label = KIND_LABELS[draft.kind];
  const ctx = useMemo(
    () => contextFor(side, brand, image),
    [side, brand, image]
  );
  const drawnValues = useMemo(
    () => drawValues(kit, side, values),
    [kit, side, values]
  );
  // The same drawing as the preview, for the studio to drag its parts on.
  const dragSvg = useMemo(
    () => (designer ? brandLayoutsTool.render(drawnValues, ctx) : ""),
    [designer, drawnValues, ctx]
  );

  const change = (key: string, value: boolean | number | string) =>
    setDraft((was) => ({
      ...was,
      sides: { ...was.sides, [side]: { ...was.sides[side], [key]: value } },
    }));

  const during = async (work: () => Promise<void>, fallback: string) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    during(async () => {
      // Named for the person on the card when no name was typed.
      const typed = draft.name.trim();
      const first = String(draft.sides[sides[0] ?? ""]?.headline ?? "").trim();
      const name = (typed || first || label).slice(0, MAX_STATIONERY_NAME);
      const { id } = await clientBrandsApi.saveStationery(kit.id, {
        ...draft,
        name,
      });
      const next = { ...draft, from: undefined, id, name };
      setDraft(next);
      setSaved(next);
      await onSaved();
      toast.success("Saved");
    }, "Could not save it");

  const fileName = (rest: string) =>
    `${(draft.name.trim() || label).replace(NOT_FILE, "-")}${rest}`;

  const drawn = (id: string) => sideSvg(kit, id, draft.sides[id] ?? {});

  const download = (kind: "pdf" | "png" | "svg") =>
    during(async () => {
      if (kind === "pdf") {
        const pages = await Promise.all(
          sides.map(async (id) => ({ side: id, svg: await drawn(id) }))
        );
        saveBlob(await sidesPdf(pages), fileName(".pdf"));
        return;
      }
      const svg = await drawn(side);
      const part = sides.length > 1 ? `-${SIDES[side]?.label}` : "";
      saveBlob(
        kind === "svg"
          ? new Blob([svg], { type: "image/svg+xml" })
          : await sidePng(svg, side),
        fileName(`${part}.${kind}`.toLowerCase())
      );
    }, "Could not make the file");

  const toCanvas = async () => {
    const ok = await confirm({
      confirmLabel: "Open on the canvas",
      description:
        "This makes a copy of the design on a board, each part a layer. There you can move, size and turn anything, and add text, shapes and pictures. Clients still change only the words. The design here stays as it is.",
      title: "Design it freely on the canvas?",
    });
    if (!ok) {
      return;
    }
    await during(async () => {
      const { boardId, frameId } = await makeCanvasDesign(kit, draft);
      navigate(canvasLink(boardId, frameId));
    }, "Could not move it to the canvas");
  };

  const close = async () => {
    const changed = draft !== saved;
    const leave =
      !changed ||
      (await confirm({
        confirmLabel: "Leave",
        description: "What you changed since the last save is lost.",
        destructive: true,
        title: "Leave without saving?",
      }));
    if (leave) {
      onClose();
    }
  };

  return (
    <div className="stationery">
      <header className="stationery__head">
        <div className="stationery__name">
          <label htmlFor="stationery-name">{label}</label>
          <Input
            id="stationery-name"
            maxLength={MAX_STATIONERY_NAME}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="Name it, to find it again"
            size="lg"
            value={draft.name}
          />
        </div>
        <div className="stationery__actions">
          <Button onClick={() => void close()} type="button" variant="ghost">
            Close
          </Button>
          {designer ? (
            <Button
              disabled={busy}
              onClick={() => void toCanvas()}
              type="button"
            >
              Design freely on the canvas
            </Button>
          ) : null}
          <Button
            disabled={busy || (draft === saved && Boolean(draft.id))}
            onClick={() => void save()}
            type="button"
            variant="default"
          >
            Save
          </Button>
        </div>
      </header>
      <div className="stationery__body">
        <div className="stationery__view">
          {sides.length > 1 ? (
            <fieldset className="stationery__sides">
              <legend className="sr-only">Side</legend>
              {sides.map((id) => (
                <Button
                  aria-pressed={id === side}
                  key={id}
                  onClick={() => setSide(id)}
                  size="sm"
                  type="button"
                  variant={id === side ? "outline" : "ghost"}
                >
                  {SIDES[id]?.label}
                </Button>
              ))}
            </fieldset>
          ) : null}
          <div className="stationery__sheet" data-side={side}>
            <StudioPreview
              ctx={ctx}
              tool={brandLayoutsTool}
              values={drawnValues}
            />
            {designer ? (
              <StationeryDrag onChange={change} svg={dragSvg} values={values} />
            ) : null}
          </div>
          {designer ? (
            <p className="stationery__hint">
              Drag any part to move it. Arrow keys move the part you picked;
              double-click puts it back.
            </p>
          ) : null}
          <div className="stationery__actions">
            <Button
              disabled={busy}
              onClick={() => void download("svg")}
              size="sm"
              type="button"
            >
              SVG
            </Button>
            <Button
              disabled={busy}
              onClick={() => void download("png")}
              size="sm"
              type="button"
            >
              PNG
            </Button>
            <Button
              disabled={busy}
              onClick={() => void download("pdf")}
              size="sm"
              type="button"
            >
              PDF to print
            </Button>
          </div>
        </div>
        <div className="stationery__forms" key={side}>
          <StationeryFields
            brand={brand.copy}
            onChange={change}
            side={side}
            values={values}
          />
          {designer ? (
            <FixedBrand kit={kit}>
              <StationeryDesign
                brand={brand}
                kit={kit}
                onChange={change}
                side={side}
                values={values}
              />
            </FixedBrand>
          ) : null}
        </div>
      </div>
    </div>
  );
}
