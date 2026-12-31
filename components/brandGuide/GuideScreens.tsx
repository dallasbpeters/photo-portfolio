import { useState } from "react";
import { toast } from "sonner";
import type { KitScreen } from "../../config/kitScreens";
import { HubBlock } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";
import "./GuideScreens.css";

/**
 * The kit's product screens: each picture in the theme picked for the
 * section, with both versions to save as PNG, which slides, documents and
 * social tools all take.
 */

type Theme = "dark" | "light";
const THEMES: { label: string; value: Theme }[] = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
];

/** The picture as a PNG file, whatever format it is kept in. */
const savePng = async (screen: KitScreen, theme: Theme) => {
  const response = await fetch(screen[theme]);
  if (!response.ok) {
    throw new Error("The picture didn't load.");
  }
  const picture = await createImageBitmap(await response.blob());
  const canvas = document.createElement("canvas");
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.getContext("2d")?.drawImage(picture, 0, 0);
  picture.close();
  const png = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!png) {
    throw new Error("The picture couldn't be saved as PNG.");
  }
  const url = URL.createObjectURL(png);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${screen.id}-${theme}.png`;
  link.click();
  URL.revokeObjectURL(url);
};

const save = (screen: KitScreen, theme: Theme) => {
  savePng(screen, theme).catch((e: unknown) =>
    toast.error(e instanceof Error ? e.message : "Couldn't save the picture.")
  );
};

export function ScreensSection({ screens = [] }: { screens?: KitScreen[] }) {
  const [theme, setTheme] = useState<Theme>("light");
  if (screens.length === 0) {
    return null;
  }
  return (
    <section className="guide-sec" id="screens">
      <GuideSectionHead
        intro="A picture for each feature, in light and dark. Save either one as PNG."
        title="Product screens"
      />
      <HubBlock label={`${screens.length} screens`} wide>
        <fieldset className="guide-screens__themes">
          <legend className="guide-screens__legend">Theme</legend>
          {THEMES.map(({ label, value }) => (
            <label className="guide-screens__theme" key={value}>
              <input
                checked={theme === value}
                name="guide-screens-theme"
                onChange={() => setTheme(value)}
                type="radio"
                value={value}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <ul className="guide-screens__grid">
          {screens.map((screen) => (
            <li className="guide-screens__card" key={screen.id}>
              <img
                alt={screen.note || screen.name}
                className="guide-screens__picture"
                height={screen.height}
                loading="lazy"
                src={screen[theme]}
                width={screen.width}
              />
              <p className="guide-screens__name">{screen.name}</p>
              {screen.note ? (
                <p className="guide-screens__note">{screen.note}</p>
              ) : null}
              <div className="guide-screens__actions">
                {THEMES.map(({ label, value }) => (
                  <button
                    aria-label={`Save ${screen.name}, ${value}, as PNG`}
                    className="guide-btn"
                    key={value}
                    onClick={() => save(screen, value)}
                    type="button"
                  >
                    {label} PNG
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </HubBlock>
    </section>
  );
}
