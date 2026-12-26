import { GripVertical, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isKitModel, type KitShader } from "../../config/kitShaders";
import { groundOfLogo, type KitLogoLink } from "../../config/logoSet";
import { useCollectionImages } from "../../hooks/useCollectionImages";
import { useActiveBrand } from "../brand/ActiveBrand";
import { BrandChecklist, type ChecklistBoard } from "../brand/BrandChecklist";
import { KitShaderPreview, shaderConfigOf } from "../brand/KitShaderPreview";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import type { ShaderConfig } from "../shaders/shaderConfig";
import { useImageShelf } from "../studio/imageShelf";
import { BrandDockIcons, type DockIcon } from "./BrandDockIcons";
import { ReferenceSearch } from "./ReferenceSearch";
import "./BrandDock.css";

/**
 * The board's Brand panel: the active brand's colors, logos, image library
 * and references, ready to grab while working.
 *
 * Choosing a brand here also gives every color picker on the board that
 * brand's palette as its swatches (see ActiveBrand). Colors copy their hex on
 * click; logos and library images drop onto the board as image items, and the
 * kit's icons go on as SVGs, by click or drag.
 */

export interface BrandDockInsert {
  /** Set for the brand's chosen logo: the copy follows the choice. */
  config?: { kitLogo: KitLogoLink };
  imageUrl: string;
  thumbUrl: string;
}

const copy = (hex: string) => {
  void navigator.clipboard?.writeText(hex);
  toast.success(`${hex} copied`);
};

function Library({
  collectionId,
  onInsert,
}: {
  collectionId: string;
  onInsert: (image: BrandDockInsert) => void;
}) {
  const { images, isLoading } = useCollectionImages(collectionId);
  if (isLoading) {
    return <p className="brand-dock__empty">Loading…</p>;
  }
  if (images.length === 0) {
    return (
      <p className="brand-dock__empty">
        The library is empty. Add images to its collection from any board.
      </p>
    );
  }
  return (
    <div className="brand-dock__grid">
      {images.map((item) => (
        <button
          className="brand-dock__tile"
          key={item.id}
          onClick={() => onInsert({ imageUrl: item.url, thumbUrl: item.url })}
          title={item.title ?? "Add to board"}
          type="button"
        >
          <img
            alt={item.alt ?? item.title ?? ""}
            height={96}
            loading="lazy"
            src={item.url}
            width={96}
          />
        </button>
      ))}
    </div>
  );
}

/** The kit's shaders, drawn live; a click places one on the board. */
function KitShaders({
  onAddShader,
  shaders,
}: {
  onAddShader?: (shader: ShaderConfig) => void;
  shaders: KitShader[];
}) {
  if (!onAddShader || shaders.length === 0) {
    return null;
  }
  return (
    <section>
      <h4 className="brand-dock__label">Shaders</h4>
      <div className="brand-dock__grid">
        {shaders.map((shader) => (
          <button
            className="brand-dock__tile brand-dock__tile--shader"
            key={shader.id}
            onClick={() => onAddShader(shaderConfigOf(shader))}
            title={`${shader.name} — add to board`}
            type="button"
          >
            <KitShaderPreview shader={shader} />
            <span className="brand-dock__tile-name">{shader.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Pictures generated lately (imageShelf.ts), to place again. */
function MadeImages({
  onInsert,
}: {
  onInsert: (image: BrandDockInsert) => void;
}) {
  const made = useImageShelf().slice(0, 12);
  if (made.length === 0) {
    return null;
  }
  return (
    <section>
      <h4 className="brand-dock__label">Made recently</h4>
      <div className="brand-dock__grid">
        {made.map((url) => (
          <button
            className="brand-dock__tile"
            key={url}
            onClick={() => onInsert({ imageUrl: url, thumbUrl: url })}
            title="Add"
            type="button"
          >
            <img alt="" height={96} loading="lazy" src={url} width={96} />
          </button>
        ))}
      </div>
    </section>
  );
}

export function BrandDock({
  checklistBoard,
  onAddIcon,
  onAddShader,
  onClose,
  onInsert,
}: {
  /** The board in view, so a checklist line can be linked to its frames. */
  checklistBoard?: ChecklistBoard;
  /** Places one of the kit's icons as an SVG; absent where icons can't go. */
  onAddIcon?: (icon: DockIcon) => void;
  /** Places one of the kit's shaders; absent where shaders can't go. */
  onAddShader?: (shader: ShaderConfig) => void;
  onClose: () => void;
  onInsert: (image: BrandDockInsert) => void;
}) {
  const brand = useActiveBrand();
  const [openRef, setOpenRef] = useState<string | null>(null);
  const drag = useDraggablePanel("board-brand-dock:position");
  if (!brand) {
    return null;
  }
  const doc = brand.kit?.resolvedDoc ?? null;

  return (
    <aside
      aria-label="Brand"
      className={
        drag.dragging ? "brand-dock brand-dock--dragging" : "brand-dock"
      }
      style={drag.style}
    >
      {/* Drag the header (anywhere but its controls) to move the panel. */}
      <header className="brand-dock__head" {...drag.handleProps}>
        <GripVertical aria-hidden className="brand-dock__grip" size={14} />
        <Select
          items={[
            { label: "Choose a brand…", value: null },
            ...brand.kits.map((k) => ({ label: k.name, value: k.id })),
          ]}
          // null is "Choose a brand…", which clears the brand as it always did.
          onValueChange={(next: string | null) => brand.setKitId(next || null)}
          value={brand.kit?.id ?? null}
        >
          <SelectTrigger aria-label="Brand" size="sm" tone="board">
            <SelectValue placeholder="Choose a brand…" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={null}>Choose a brand…</SelectItem>
            {brand.kits.map((k) => (
              <SelectItem key={k.id} value={k.id}>
                {k.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          aria-label="Close brand panel"
          className="brand-dock__close"
          onClick={onClose}
          type="button"
        >
          <X size={14} />
        </button>
      </header>

      {doc ? (
        <div className="brand-dock__body">
          <BrandChecklist board={checklistBoard} />
          <ReferenceSearch onInsert={onInsert} />

          <section>
            <h4 className="brand-dock__label">Colors</h4>
            {doc.palette.length > 0 ? (
              <div className="brand-dock__swatches">
                {doc.palette.map((p) => (
                  <button
                    aria-label={`Copy ${p.name || p.value}`}
                    className="brand-dock__swatch"
                    key={p.value}
                    onClick={() => copy(p.value)}
                    style={{ background: p.value }}
                    title={`${p.name || p.value}${p.role ? ` · ${p.role}` : ""} — ${p.value}`}
                    type="button"
                  />
                ))}
              </div>
            ) : (
              <p className="brand-dock__empty">No colors in this kit yet.</p>
            )}
          </section>

          {doc.logos.length > 0 ? (
            <section>
              <h4 className="brand-dock__label">Logos</h4>
              <div className="brand-dock__grid">
                {doc.logos.map((logo) => (
                  <button
                    className="brand-dock__tile brand-dock__tile--logo"
                    key={logo.url}
                    onClick={() => {
                      // The chosen light or dark logo (or the one guessed
                      // from the names) is a linked copy: it follows the
                      // brand's choice.
                      const ground = groundOfLogo(doc.logos, logo.url);
                      const link: KitLogoLink | null =
                        brand.kit && ground
                          ? { ground, kitId: brand.kit.id }
                          : null;
                      onInsert({
                        ...(link ? { config: { kitLogo: link } } : {}),
                        imageUrl: logo.url,
                        thumbUrl: logo.url,
                      });
                    }}
                    title={logo.rules || logo.label || "Add to board"}
                    type="button"
                  >
                    <img
                      alt={logo.label}
                      height={96}
                      src={logo.url}
                      width={96}
                    />
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <BrandDockIcons
            onAddIcon={onAddIcon}
            palette={doc.palette}
            set={doc.icons}
          />

          {doc.typefaces.length > 0 ? (
            <section>
              <h4 className="brand-dock__label">Type</h4>
              <ul className="brand-dock__list">
                {doc.typefaces.map((t) => (
                  <li key={t.name}>
                    <span style={{ fontFamily: t.name }}>{t.name}</span>
                    {t.role ? <small> · {t.role}</small> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <KitShaders
            onAddShader={onAddShader}
            // A 3D piece is no stack to place: it lives in the guide.
            shaders={doc.shaders.filter((s) => !isKitModel(s))}
          />

          <MadeImages onInsert={onInsert} />

          {doc.onBrand.length > 0 ? (
            <section>
              <h4 className="brand-dock__label">Images</h4>
              <div className="brand-dock__grid">
                {doc.onBrand.map((url) => (
                  <button
                    className="brand-dock__tile"
                    key={url}
                    onClick={() => onInsert({ imageUrl: url, thumbUrl: url })}
                    title="Add to board"
                    type="button"
                  >
                    <img
                      alt=""
                      height={96}
                      loading="lazy"
                      src={url}
                      width={96}
                    />
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {doc.libraryCollectionId ? (
            <section>
              <h4 className="brand-dock__label">Library</h4>
              <Library
                collectionId={doc.libraryCollectionId}
                onInsert={onInsert}
              />
            </section>
          ) : null}

          {doc.onBrand.length === 0 && !doc.libraryCollectionId ? (
            <section>
              <h4 className="brand-dock__label">Images</h4>
              <p className="brand-dock__empty">
                No images in this kit yet. Add some in Brand kits.
              </p>
            </section>
          ) : null}

          {doc.references.length > 0 ? (
            <section>
              <h4 className="brand-dock__label">References</h4>
              <ul className="brand-dock__list">
                {doc.references.map((r) => (
                  <li key={r.id}>
                    <button
                      aria-expanded={openRef === r.id}
                      className="brand-dock__ref"
                      onClick={() =>
                        setOpenRef((cur) => (cur === r.id ? null : r.id))
                      }
                      type="button"
                    >
                      {r.title || r.body.slice(0, 60)}
                      {r.date ? <small> · {r.date}</small> : null}
                    </button>
                    {openRef === r.id ? (
                      <div className="brand-dock__ref-body">
                        <p>{r.body}</p>
                        {r.source ? <small>Source: {r.source}</small> : null}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : (
        <div className="brand-dock__body">
          <ReferenceSearch onInsert={onInsert} />
          <p className="brand-dock__empty">
            Pick a brand to see its colors, logos, icons and library here. Its
            colors also become the swatches in every color picker on this board.
          </p>
        </div>
      )}
    </aside>
  );
}
