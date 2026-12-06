import { Download } from "lucide-react";
import { toast } from "sonner";
import type { LogoEntry } from "../../../config/brandKit.js";
import { useAnimatedSvg } from "./animatedSvg";
import { copyText } from "./GuideHub";
import { downloadFile, downloadPng } from "./logoFiles";

const saveLogo = async (
  how: (label: string, url: string) => Promise<void>,
  logo: LogoEntry
) => {
  try {
    await how(logo.label, logo.url);
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't download the logo");
  }
};

const copySvg = async (logo: LogoEntry) => {
  try {
    const res = await fetch(logo.url);
    copyText(await res.text(), `${logo.label || "Logo"} SVG`);
  } catch {
    toast.error("Couldn't copy the logo.");
  }
};

/**
 * A logo's downloads as one group of buttons: Copy SVG, SVG and PNG. A
 * moving logo has no PNG, as its first frame is blank; a logo that isn't an
 * SVG downloads as the file it is.
 */
export function LogoDownloads({
  copy = true,
  logo,
}: {
  /** Offer Copy SVG too. */
  copy?: boolean;
  logo: LogoEntry;
}) {
  const isSvg = logo.url.toLowerCase().includes(".svg");
  const animated = useAnimatedSvg(logo.url);
  return (
    <fieldset
      aria-label={`${logo.label || "Logo"} downloads`}
      className="guide-btn-group"
    >
      {isSvg && copy ? (
        <button
          className="guide-btn"
          onClick={() => void copySvg(logo)}
          type="button"
        >
          Copy SVG
        </button>
      ) : null}
      <button
        className="guide-btn"
        onClick={() => void saveLogo(downloadFile, logo)}
        type="button"
      >
        <Download aria-hidden size={14} /> {isSvg ? "SVG" : "Download"}
      </button>
      {isSvg && !animated ? (
        <button
          className="guide-btn"
          onClick={() => void saveLogo(downloadPng, logo)}
          type="button"
        >
          <Download aria-hidden size={14} /> PNG
        </button>
      ) : null}
    </fieldset>
  );
}
