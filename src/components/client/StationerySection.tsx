import { Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  STATIONERY_KINDS,
  STATIONERY_SIDES,
  type Stationery,
} from "../../../config/clientBrand";
import { brandLayoutsTool } from "../../boards/studio/layouts/brandLayouts";
import { StudioPreview } from "../../boards/studio/StudioPreview";
import { useBrandPicture } from "../../boards/studio/useBrandPicture";
import type { BrandKit } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { StationeryEditor } from "./StationeryEditor";
import {
  blankStationery,
  brandOf,
  contextFor,
  drawValues,
  KIND_LABELS,
  logoFor,
} from "./stationeryModel";
import "./Stationery.css";

type Open = Omit<Stationery, "id" | "updatedAt"> & { id?: string };

/** The brand's business cards and letterheads: see, fill in, download. */
export function StationerySection({ kit }: { kit: BrandKit }) {
  const { confirm } = useConfirm();
  const [open, setOpen] = useState<Open | null>(null);
  const { data, error, mutate } = useSWR(["client-stationery", kit.id], () =>
    clientBrandsApi.stationery(kit.id)
  );

  const remove = async (item: Stationery) => {
    const ok = await confirm({
      confirmLabel: "Delete",
      description:
        "It is gone for everyone this brand is shared with. This can't be undone.",
      destructive: true,
      title: `Delete "${item.name}"?`,
    });
    if (!ok) {
      return;
    }
    try {
      await clientBrandsApi.deleteStationery(kit.id, item.id);
      await mutate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete it");
    }
  };

  if (open) {
    return (
      <StationeryEditor
        item={open}
        kit={kit}
        onClose={() => setOpen(null)}
        onSaved={mutate}
      />
    );
  }
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <h2 className="client-area__title">Cards and letterheads</h2>
        <div className="client-area__actions">
          {STATIONERY_KINDS.map((kind) => (
            <Button
              key={kind}
              onClick={() => setOpen(blankStationery(kind))}
              type="button"
            >
              New {KIND_LABELS[kind].toLowerCase()}
            </Button>
          ))}
        </div>
      </header>
      {error ? (
        <p className="client-portal__note">
          The cards and letterheads couldn't be loaded.
        </p>
      ) : null}
      {data?.length === 0 ? (
        <p className="client-portal__note">
          None yet. Make one: it starts with the brand's logo, colors and type.
        </p>
      ) : null}
      <ul className="client-portal__grid">
        {data?.map((item) => (
          <li className="stationery-tile" key={item.id}>
            <button
              className="client-portal__tile"
              onClick={() => setOpen(item)}
              type="button"
            >
              <Thumb item={item} kit={kit} />
              <span>{item.name}</span>
            </button>
            <div className="stationery-tile__foot">
              <span className="client-portal__note">
                {KIND_LABELS[item.kind]}
              </span>
              <Button
                aria-label={`Delete ${item.name}`}
                onClick={() => void remove(item)}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <Trash2 size={14} />
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Thumb({ item, kit }: { item: Stationery; kit: BrandKit }) {
  const side = STATIONERY_SIDES[item.kind][0] ?? "";
  const brand = useMemo(() => brandOf(kit), [kit]);
  const { image } = useBrandPicture(logoFor(kit, brand.copy, side));
  return (
    <span className="stationery-tile__sheet">
      <StudioPreview
        ctx={contextFor(side, brand, image)}
        tool={brandLayoutsTool}
        values={drawValues(kit, side, item.sides[side] ?? {})}
      />
    </span>
  );
}
