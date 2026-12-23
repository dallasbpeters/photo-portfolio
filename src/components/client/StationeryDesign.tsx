import { useEffect, useMemo, useState } from "react";
import type { SideValues } from "../../../config/clientBrand";
import { parseFontRef } from "../../../config/fontRef";
import { BrandImagePick } from "../../boards/creative/components/BrandImagePick";
import { outlineFontFailed } from "../../boards/studio/generators/vectorType";
import type { BrandCopy } from "../../boards/studio/layouts/brandCopy";
import {
  PICTURE_BLOCKS,
  pictureKey,
} from "../../boards/studio/layouts/printPictures";
import { studioPickOf } from "../../boards/studio/layouts/studioBackground";
import { StudioControls } from "../../boards/studio/StudioControls";
import { SectionFold } from "../../boards/studio/StudioFields";
import { StudioPictureField } from "../../boards/studio/StudioPictureField";
import { setValue } from "../../boards/studio/setValue";
import { defaultsOf, IMAGE_TOOLS } from "../../boards/studio/tools";
import type { BrandKit } from "../../services/brandKitService";
import { Button } from "../ui/button";
import {
  BACKGROUND_KEY,
  type brandOf,
  DESIGN_PARAMS,
  DESIGN_SECTIONS,
  drawValues,
  LOGO_KEY,
} from "./stationeryModel";
import "../../boards/studio/Studio.css";

type Change = (key: string, value: boolean | number | string) => void;

/** What the logo and the background don't take: they have pickers of their own. */
const noPicture = () => undefined;

/**
 * How one side looks, for the studio: its logo, the Studio picture behind it,
 * and every type, color and placing setting the print layouts have.
 */
export function StationeryDesign({
  brand,
  kit,
  onChange,
  side,
  values,
}: {
  brand: ReturnType<typeof brandOf>;
  kit: BrandKit;
  onChange: Change;
  side: string;
  values: SideValues;
}) {
  const drawn = useMemo(
    () => drawValues(kit, side, values),
    [kit, side, values]
  );
  return (
    <div className="board-fixed client-tools stationery-design">
      <FontNote brand={brand.copy} values={values} />
      <LogoPick kit={kit} onChange={onChange} value={values[LOGO_KEY]} />
      <PicturePicks kit={kit} onChange={onChange} values={values} />
      <Background
        onChange={onChange}
        palette={brand.palette}
        value={values[BACKGROUND_KEY]}
      />
      <StudioControls
        brand={brand.copy}
        image={null}
        onChange={onChange}
        onImage={noPicture}
        palette={brand.palette}
        params={DESIGN_PARAMS}
        sections={DESIGN_SECTIONS}
        values={drawn}
      />
    </div>
  );
}

const nameOf = (ref: string) => parseFontRef(ref)?.family ?? ref;

/** Counts faces arriving or failing, so a note about them stays true. */
const useFaceNews = () => {
  const [news, setNews] = useState(0);
  useEffect(() => {
    const heard = () => setNews((n) => n + 1);
    document.fonts.addEventListener("loadingdone", heard);
    return () => document.fonts.removeEventListener("loadingdone", heard);
  }, []);
  return news;
};

/** Says so when a brand's face can't be drawn, rather than quietly use another. */
function FontNote({ brand, values }: { brand: BrandCopy; values: SideValues }) {
  useFaceNews();
  const head = String(values.headFont || brand.headFont || "");
  const body = String(values.bodyFont || brand.bodyFont || "");
  if (!(head || body)) {
    return (
      <p className="stationery-design__note">
        This brand kit has no fonts, so DM Sans is used. Add its fonts in the
        brand kit, or pick one under Type.
      </p>
    );
  }
  const weights = [
    Number(values.headWeight) || brand.headWeight || 800,
    Number(values.bodyWeight) || 400,
  ];
  const missing = [head, body].filter(
    (ref, i) => ref && outlineFontFailed(ref, weights[i] ?? 400)
  );
  if (missing.length === 0) {
    return null;
  }
  return (
    <p className="stationery-design__note" role="status">
      {[...new Set(missing)].map(nameOf).join(" and ")} can't be drawn here, so
      DM Sans stands in. Upload the font's file in the brand kit, or pick
      another under Type.
    </p>
  );
}

/** The kit's logos as pictures, to pick one for this side. */
function LogoPick({
  kit,
  onChange,
  value,
}: {
  kit: BrandKit;
  onChange: Change;
  value: unknown;
}) {
  const { logos } = kit.resolvedDoc;
  const picked = typeof value === "string" ? value : "";
  const stillInKit = logos.some((logo) => logo.url === picked);
  if (logos.length === 0) {
    return (
      <p className="stationery-design__note">
        {picked
          ? "This design keeps its saved logo, but the brand kit has no logos to choose from."
          : "This brand kit has no logos. Add one in the brand kit to pick it here."}
      </p>
    );
  }
  return (
    <fieldset className="stationery-design__logos">
      <legend className="stationery-form__legend">Logo</legend>
      {picked && !stillInKit ? (
        <p className="stationery-design__note" role="status">
          This design keeps a saved logo that is no longer in the brand kit.
          Pick a listed logo to replace it.
        </p>
      ) : null}
      <button
        aria-pressed={picked === ""}
        className="stationery-design__logo"
        onClick={() => onChange(LOGO_KEY, "")}
        type="button"
      >
        <span className="stationery-design__logo-view">Auto</span>
        <span className="stationery-design__logo-name">Fits the ground</span>
      </button>
      {logos.map((logo) => (
        <button
          aria-pressed={picked === logo.url}
          className="stationery-design__logo"
          key={logo.url}
          onClick={() => {
            onChange(LOGO_KEY, logo.url);
            onChange("logoHidden", false);
          }}
          type="button"
        >
          <span className="stationery-design__logo-view">
            <img alt="" height={64} loading="lazy" src={logo.url} width={96} />
          </span>
          <span className="stationery-design__logo-name">
            {logo.label || "Logo"}
          </span>
        </button>
      ))}
    </fieldset>
  );
}

/**
 * Pictures placed on the side: any of the brand kit's, its library's or
 * another collection's (BrandImagePick's More pictures). One more slot opens
 * as each is filled; each is then sized and moved in its own section, or
 * dragged on the preview.
 */
function PicturePicks({
  kit,
  onChange,
  values,
}: {
  kit: BrandKit;
  onChange: Change;
  values: SideValues;
}) {
  const urls = PICTURE_BLOCKS.map((block) => {
    const url = values[pictureKey(block)];
    return typeof url === "string" ? url : "";
  });
  const shown = Math.min(
    PICTURE_BLOCKS.length,
    urls.filter(Boolean).length + 1
  );
  return (
    <fieldset className="stationery-design__pictures">
      <legend className="stationery-form__legend">Pictures</legend>
      {PICTURE_BLOCKS.slice(0, shown).map((block, i) => {
        const url = urls[i] ?? "";
        return (
          <div className="stationery-design__picture" key={block}>
            <BrandImagePick
              doc={kit.resolvedDoc}
              label={url ? `Picture ${i + 1}` : "Place a picture"}
              onChange={(next) => onChange(pictureKey(block), next)}
              value={url}
            />
            {url ? (
              <Button
                onClick={() => onChange(pictureKey(block), "")}
                size="xs"
                type="button"
                variant="ghost"
              >
                Remove
              </Button>
            ) : null}
          </div>
        );
      })}
    </fieldset>
  );
}

const BACKGROUND = {
  id: "background",
  open: true,
  title: "Studio background",
};

/** A picture from any Studio tool behind the side, with that tool's settings. */
function Background({
  onChange,
  palette,
  value,
}: {
  onChange: Change;
  palette: string[];
  value: unknown;
}) {
  const pick = studioPickOf(value);
  const tool = IMAGE_TOOLS.find((t) => t.id === pick?.tool);
  // Drawn with no photo behind a card, so there is none to pick.
  const params = tool?.params.filter((p) => p.type !== "image") ?? [];
  return (
    <SectionFold enabled onEnable={noPicture} section={BACKGROUND}>
      <StudioPictureField
        editable
        label="Picture"
        onChange={(next) => onChange(BACKGROUND_KEY, next)}
        value={value}
      />
      {tool && pick ? (
        <StudioControls
          image={null}
          onChange={(key, next) =>
            onChange(
              BACKGROUND_KEY,
              JSON.stringify({
                tool: tool.id,
                values: setValue(
                  tool.params,
                  { ...defaultsOf(tool.params), ...pick.values },
                  key,
                  next
                ),
              })
            )
          }
          onImage={noPicture}
          palette={palette}
          params={params}
          sections={tool.sections}
          values={pick.values}
        />
      ) : null}
    </SectionFold>
  );
}
