import { Download } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Link } from "@/lib/nextRouterCompat";
import { parseFontRef } from "../../config/fontRef";
import type { BrandKit } from "../../services/brandKitService";
import { loadFontRef } from "../../theme/remoteFonts";
import { downloadHref } from "./downloadHref";

const copy = async (value: string) => {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${value} copied`);
  } catch {
    toast.error(`Couldn't copy. The color is ${value}`);
  }
};

/** The brand at a glance: logos, colors, type and music, and the full guide. */
export function BrandSection({ kit }: { kit: BrandKit }) {
  const { logos, palette, sounds = [], typefaces } = kit.resolvedDoc;
  useEffect(() => {
    for (const face of typefaces) {
      loadFontRef(face.ref);
    }
  }, [typefaces]);
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <h2 className="client-area__title">{kit.name}</h2>
        <Link
          className="client-area__guide"
          to={`/shared/brand/${encodeURIComponent(kit.id)}`}
        >
          Open the brand guide
        </Link>
      </header>
      {logos.length > 0 ? (
        <div className="client-area__block">
          <h3 className="client-portal__name">Logos</h3>
          <ul className="client-portal__grid">
            {logos.map((logo) => (
              <li className="client-area__logo" key={logo.url}>
                <span className="client-area__logo-view">
                  <img
                    alt={logo.label}
                    height={120}
                    src={logo.url}
                    width={200}
                  />
                </span>
                <a className="client-area__file" href={downloadHref(logo.url)}>
                  <span>{logo.label || "Logo"}</span>
                  <Download aria-hidden size={14} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {palette.length > 0 ? (
        <div className="client-area__block">
          <h3 className="client-portal__name">Colors</h3>
          <ul className="client-area__colors">
            {palette.map((color) => (
              <li key={color.id ?? `${color.name}-${color.value}`}>
                <button
                  className="client-area__color"
                  onClick={() => void copy(color.value)}
                  title="Copy the color"
                  type="button"
                >
                  <span
                    className="client-area__swatch"
                    style={{ backgroundColor: color.value }}
                  />
                  <span>{color.name || color.role}</span>
                  <span className="client-portal__note">{color.value}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {typefaces.length > 0 ? (
        <div className="client-area__block">
          <h3 className="client-portal__name">Type</h3>
          <ul className="client-area__faces">
            {typefaces.map((face) => {
              const family = parseFontRef(face.ref)?.family;
              return (
                <li key={face.id ?? `${face.role}-${face.name}`}>
                  <span
                    className="client-area__face"
                    style={family ? { fontFamily: `"${family}"` } : undefined}
                  >
                    {face.name}
                  </span>
                  <span className="client-portal__note">{face.role}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {sounds.length > 0 ? (
        <div className="client-area__block">
          <h3 className="client-portal__name">Music</h3>
          <ul className="client-area__faces">
            {sounds.map((sound) => (
              <li key={sound.url}>
                <a className="client-area__file" href={downloadHref(sound.url)}>
                  <span>{sound.label}</span>
                  <Download aria-hidden size={14} />
                </a>
                {/* biome-ignore lint/a11y/useMediaCaption: music, with no words to caption */}
                <audio controls preload="none" src={sound.url} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
