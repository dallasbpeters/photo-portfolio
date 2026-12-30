import type { ReactNode } from "react";
import { KitFolderButton } from "../../../boards/brand/kitSync/KitFolderButton";
import { MAX_VOICE } from "../../../config/brandKit";
import { BrandLogoSelectionAdmin } from "../../client/BrandLogoSelection";
import { TypefaceEditor } from "../BrandFontsEditor";
import { BrandKitCanvasComponents } from "../BrandKitCanvasComponents";
import { chooseFromPick } from "../BrandKitChosenLogo";
import { BrandKitClients } from "../BrandKitClients";
import { BrandKitComponents } from "../BrandKitComponents";
import { BrandKitDecks } from "../BrandKitDecks";
import { CssImport, LookPicker, PaletteEditor } from "../BrandKitFields";
import { BrandKitFiles } from "../BrandKitFiles";
import { BrandKitFilm } from "../BrandKitFilm";
import { BrandKitIcons } from "../BrandKitIcons";
import { LibraryPicker } from "../BrandKitLibrary";
import { LogoEditor } from "../BrandKitLogoEditor";
import { BrandKitLogoLink } from "../BrandKitLogoLink";
import { BrandKitMotion } from "../BrandKitMotion";
import { BrandKitPaletteLink } from "../BrandKitPaletteLink";
import { FormatPreviews, PalettePreview } from "../BrandKitPreviews";
import { BrandKitShaders } from "../BrandKitShaders";
import { BrandKitShadows } from "../BrandKitShadows";
import { BrandKitSounds } from "../BrandKitSounds";
import { BrandSources } from "../BrandKitWebsites";
import { KitA11yScan } from "../KitA11yScan";
import { KitNodeStyle } from "../KitNodeStyle";
import type { KitEditorValue } from "./KitEditorContext";

/**
 * A brand kit's pages: each a few related parts of the kit, at its own
 * address (/admin/brand-kits/[kitId]/[section]). The overview has no slug.
 * Once all twenty parts were one long screen to scroll and fold.
 */

export interface KitBlock {
  id: string;
  render: (kit: KitEditorValue) => ReactNode;
  title: string;
}

export interface KitSection {
  blocks: KitBlock[];
  slug: string;
  title: string;
}

const block = (
  id: string,
  title: string,
  render: (kit: KitEditorValue) => ReactNode
): KitBlock => ({ id, render, title });

export const KIT_SECTIONS: KitSection[] = [
  {
    blocks: [
      // Previewed from the resolved document: a sub-brand that states
      // nothing still produces its parent's brand.
      block("preview", "Preview", ({ effective, name }) => (
        <div className="stack stack--mid">
          <section className="stack stack--snug">
            <h3 className="admin-caps">Colors</h3>
            <PalettePreview doc={effective} />
          </section>
          <section className="stack stack--snug">
            <h3 className="admin-caps">In the formats it will be used in</h3>
            <FormatPreviews doc={effective} name={name || "Your brand"} />
          </section>
        </div>
      )),
      block("clients", "Clients", ({ kit }) => (
        <BrandKitClients kitId={kit.id} />
      )),
    ],
    slug: "",
    title: "Overview",
  },
  {
    blocks: [
      block(
        "logoSelection",
        "Logo selection",
        ({ doc, effective, kit, setDoc }) => (
          <BrandLogoSelectionAdmin
            kitId={kit.id}
            logos={effective.logos}
            onUse={(url, ground) => setDoc(chooseFromPick(doc, url, ground))}
          />
        )
      ),
      block("logos", "Logos", ({ doc, kit, proofHandlerFor, setDoc }) => (
        <div className="stack stack--snug">
          <LogoEditor
            doc={doc}
            kitId={kit.id}
            onChange={setDoc}
            onProof={proofHandlerFor(kit)}
          />
          <BrandKitLogoLink doc={doc} kitId={kit.id} setDoc={setDoc} />
          <KitFolderButton kitId={kit.id} kitName={kit.name} />
        </div>
      )),
    ],
    slug: "logos",
    title: "Logos",
  },
  {
    blocks: [
      block("palette", "Palette", ({ doc, kit, setDoc }) => (
        <div className="stack stack--snug">
          <BrandKitPaletteLink doc={doc} kitId={kit.id} onChange={setDoc} />
          <PaletteEditor doc={doc} onChange={setDoc} />
        </div>
      )),
      block("css", "Colors from CSS", ({ doc, setDoc }) => (
        <CssImport doc={doc} onChange={setDoc} />
      )),
    ],
    slug: "color",
    title: "Color",
  },
  {
    blocks: [
      block("typefaces", "Typefaces", ({ doc, setDoc }) => (
        <TypefaceEditor doc={doc} onChange={setDoc} />
      )),
    ],
    slug: "type",
    title: "Type",
  },
  {
    blocks: [
      block("look", "Look", ({ doc, setDoc }) => (
        <LookPicker doc={doc} onChange={setDoc} />
      )),
      block("icons", "Icons", ({ doc, effective, setDoc }) => (
        <BrandKitIcons doc={doc} effective={effective} onChange={setDoc} />
      )),
      block("shadows", "Shadows", ({ doc, effective, setDoc }) => (
        <BrandKitShadows doc={doc} effective={effective} onChange={setDoc} />
      )),
    ],
    slug: "look",
    title: "Look and icons",
  },
  {
    blocks: [
      block("components", "Components", ({ doc, effective, kit, setDoc }) => (
        <BrandKitComponents
          doc={doc}
          effective={effective}
          kitId={kit.id}
          onChange={setDoc}
        />
      )),
      block(
        "canvasComponents",
        "Canvas components",
        ({ doc, effective, kit, setDoc }) => (
          <BrandKitCanvasComponents
            doc={doc}
            effective={effective}
            kitId={kit.id}
            setDoc={setDoc}
          />
        )
      ),
      block("nodeStyle", "Node styles", ({ doc, effective, kit, setDoc }) => (
        <KitNodeStyle
          doc={doc}
          effective={effective}
          kitId={kit.id}
          setDoc={setDoc}
        />
      )),
    ],
    slug: "components",
    title: "Components",
  },
  {
    blocks: [
      block("motion", "Motion", ({ doc, setDoc }) => (
        <BrandKitMotion doc={doc} onChange={setDoc} />
      )),
      block("film", "Film", ({ doc, kit, setDoc }) => (
        <BrandKitFilm doc={doc} kit={kit} onChange={setDoc} />
      )),
      block("sounds", "Sounds", ({ doc, kit, setDoc }) => (
        <BrandKitSounds
          doc={doc}
          kitId={kit.id}
          kitName={kit.name}
          onChange={setDoc}
        />
      )),
      block("shaders", "Shaders", ({ doc, effective, setDoc }) => (
        <BrandKitShaders doc={doc} effective={effective} onChange={setDoc} />
      )),
    ],
    slug: "motion",
    title: "Motion and sound",
  },
  {
    blocks: [
      block("voice", "Voice", ({ doc, setDoc }) => (
        <div className="stack stack--snug">
          <textarea
            aria-label="Voice"
            className="admin-control brand-kit__voice"
            maxLength={MAX_VOICE}
            onChange={(e) => setDoc({ ...doc, voice: e.target.value })}
            placeholder="Plain, unfussy, never salesy. Short sentences."
            value={doc.voice}
          />
          <p className="brand-kit__count">
            {doc.voice.length} / {MAX_VOICE}
          </p>
        </div>
      )),
    ],
    slug: "voice",
    title: "Voice",
  },
  {
    blocks: [
      block("decks", "Slide decks", ({ kit }) => (
        <div className="stack stack--snug">
          <BrandKitDecks kit={kit} />
          <KitFolderButton
            kitId={kit.id}
            kitName={kit.name}
            part="Deliverables"
          />
        </div>
      )),
    ],
    slug: "deliverables",
    title: "Deliverables",
  },
  {
    blocks: [
      block("accessibility", "Accessibility", ({ doc, effective, setDoc }) => (
        <KitA11yScan doc={doc} effective={effective} setDoc={setDoc} />
      )),
    ],
    slug: "accessibility",
    title: "Accessibility",
  },
  {
    blocks: [
      block("library", "Library and collections", ({ doc, kit, setDoc }) => (
        <>
          <BrandKitFiles kitId={kit.id} />
          <LibraryPicker doc={doc} onChange={setDoc} />
          {doc.libraryCollectionId ? (
            <KitFolderButton
              kitId={kit.id}
              kitName={kit.name}
              part="Pictures"
            />
          ) : null}
        </>
      )),
      block(
        "sources",
        "Websites and sources",
        ({ doc, effective, kit, name, setDoc }) => (
          <BrandSources
            doc={doc}
            effective={effective}
            kitName={name.trim() || kit.name}
            onChange={setDoc}
          />
        )
      ),
    ],
    slug: "library",
    title: "Library and sources",
  },
];

export const kitSectionBySlug = (slug: string): KitSection | undefined =>
  KIT_SECTIONS.find((section) => section.slug === slug);
