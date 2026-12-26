import { groundOfLogo } from "../../config/logoSet";
import { useActiveBrand } from "../brand/ActiveBrand";
import type { BrandDockInsert } from "../panels/BrandDock";
import { FoldSection } from "./FoldSection";
import "./LogoSection.css";

/**
 * The brand's logos in the frame editor's panel. Click one to place it.
 * The brand's chosen light or dark logo goes in linked and on Auto: it
 * shows the logo made for the colour behind it, and follows the kit when
 * another logo is chosen (config/logoSet.ts). Any other version goes in as
 * a plain picture; its bar offers Link.
 */
export function LogoSection({
  onPlace,
}: {
  onPlace: (image: BrandDockInsert) => void;
}) {
  const kit = useActiveBrand()?.kit ?? null;
  const logos = kit?.resolvedDoc?.logos ?? [];
  return (
    <FoldSection id="rail-logos" title="Logos">
      {kit && logos.length > 0 ? (
        <div className="logo-section">
          {logos.map((logo) => {
            const ground = groundOfLogo(logos, logo.url);
            return (
              <button
                className="logo-section__tile"
                key={logo.url}
                onClick={() =>
                  onPlace({
                    ...(ground
                      ? {
                          config: {
                            kitLogo: { auto: true, ground, kitId: kit.id },
                          },
                        }
                      : {}),
                    imageUrl: logo.url,
                    thumbUrl: logo.url,
                  })
                }
                title={
                  ground
                    ? `${logo.label}: the brand logo, light or dark by the colour behind it`
                    : `${logo.label}: place this version`
                }
                type="button"
              >
                <img
                  alt={logo.label}
                  className="logo-section__image"
                  height={64}
                  src={logo.url}
                  width={64}
                />
                {ground ? (
                  <span className="logo-section__badge">Auto</span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="creative__hint">
          {kit
            ? "No logos in this brand yet. Add them in Brand kits."
            : "Choose a brand in the Brand section to see its logos."}
        </p>
      )}
    </FoldSection>
  );
}
