import { toast } from "sonner";
import type { BrandKitDoc, LogoEntry } from "../../config/brandKit";
import {
  chosenLogo,
  type Ground,
  logoFor,
  toggleChosen,
} from "../../config/logoSet";
import { Button } from "../ui/button";
import "./BrandKitChosenLogo.css";

const GROUNDS: { ground: Ground; label: string }[] = [
  { ground: "light", label: "Light ground" },
  { ground: "dark", label: "Dark ground" },
];

/**
 * The brand's chosen logo, shown on the two grounds it is placed on. Every
 * layout, the guide, signatures and previews use these two. "Guessed" says a
 * ground has no choice yet and the logo's name picked one.
 */
export function ChosenLogos({ logos }: { logos: readonly LogoEntry[] }) {
  return (
    <fieldset aria-label="Chosen logo" className="chosen-logos">
      {GROUNDS.map(({ ground, label }) => {
        const chosen = chosenLogo(logos, ground);
        const shown = logoFor(logos, ground);
        return (
          <figure
            className="chosen-logos__well"
            data-ground={ground}
            key={ground}
          >
            {shown ? (
              <img
                alt={shown.label || `${label} logo`}
                className="chosen-logos__image"
                height={48}
                src={shown.url}
                width={120}
              />
            ) : (
              <span className="chosen-logos__none">None</span>
            )}
            <figcaption className="chosen-logos__caption">
              {label}
              {chosen || !shown ? null : (
                <span className="chosen-logos__guess"> · guessed</span>
              )}
            </figcaption>
          </figure>
        );
      })}
    </fieldset>
  );
}

/** Two toggles on a logo row: choose it for the light and/or dark ground. */
export function ChooseGround({
  logo,
  onToggle,
}: {
  logo: LogoEntry;
  onToggle: (ground: Ground) => void;
}) {
  return (
    <>
      {GROUNDS.map(({ ground }) => {
        const on = logo.chosenFor === ground || logo.chosenFor === "both";
        return (
          <Button
            aria-label={`Use ${logo.label || "this logo"} on a ${ground} ground`}
            aria-pressed={on}
            key={ground}
            onClick={() => onToggle(ground)}
            size="xs"
            title={
              on
                ? `The brand's logo on a ${ground} ground. Click to unchoose.`
                : `Make this the brand's logo on a ${ground} ground, everywhere`
            }
            type="button"
            variant={on ? "selected" : "ghost"}
          >
            {ground === "light" ? "Light" : "Dark"}
          </Button>
        );
      })}
    </>
  );
}

/**
 * The kit with a client pick chosen (or unchosen) for a ground. A logo the
 * kit inherits is chosen on the parent brand, so it is left alone here.
 */
export const chooseFromPick = (
  doc: BrandKitDoc,
  url: string,
  ground: Ground
): BrandKitDoc => {
  const at = doc.logos.findIndex((logo) => logo.url === url);
  if (at < 0) {
    toast.info("That logo comes from the parent brand. Choose it there.");
    return doc;
  }
  return { ...doc, logos: toggleChosen(doc.logos, at, ground) };
};
