import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import type { BrandKit } from "../../services/brandKitService";
import { drawGuide, type GuidePage, guidePdf, PAGE } from "./guidePages";
import "./GuideGuidelines.css";

/**
 * The brand's guideline pages, drawn by the Studio's Brand Guidelines layouts
 * from this kit, so the guide shows the same pages a board gets from Add as
 * frame. Landscape, in the kit's dark or light, as its background says. One
 * button takes all of them, and the print files, as a single PDF.
 */

const NOT_FILE = /[^\w.-]+/g;

const fileName = (kit: BrandKit, rest: string) =>
  `${kit.name.replace(NOT_FILE, "-")}-${rest}`;

const save = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

function PdfButton({
  kit,
  pages,
  print,
}: {
  kit: BrandKit;
  pages: GuidePage[];
  print: GuidePage[];
}) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      save(await guidePdf(pages, print), fileName(kit, "brand-guidelines.pdf"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the PDF");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      className="guide-guidelines__pdf"
      disabled={busy}
      onClick={() => void download()}
      type="button"
    >
      <Download aria-hidden size={14} />
      {busy ? "Making the PDF…" : "Download all as PDF"}
    </button>
  );
}

export function GuideGuidelines({ kit }: { kit: BrandKit }) {
  const { data, error } = useSWR(
    ["guide-guidelines", kit.id, kit.version, kit.updatedAt],
    () => drawGuide(kit),
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );
  if (error) {
    return <p role="status">Couldn’t draw the guideline pages.</p>;
  }
  if (!data) {
    return <p role="status">Drawing the guideline pages…</p>;
  }
  const { pages, print } = data;
  return (
    <div className="guide-guidelines">
      <div className="guide-guidelines__bar">
        <p>
          {pages.length} pages, then the print files: the business card front
          and back at 3.5 × 2 in and the letterhead at 8.5 × 11 in.
        </p>
        <PdfButton kit={kit} pages={pages} print={print} />
      </div>
      {pages.map((page, i) => (
        <figure className="guide-guidelines__page" key={page.id}>
          <img
            alt={`${page.label}, page ${i + 1}`}
            height={PAGE.h}
            src={page.url}
            width={PAGE.w}
          />
          <figcaption className="guide-guidelines__caption">
            <span>{page.label}</span>
            <a download={fileName(kit, `${page.id}.svg`)} href={page.url}>
              SVG
            </a>
          </figcaption>
        </figure>
      ))}
      <ul className="guide-guidelines__print">
        {print.map((page) => (
          <li key={page.id}>
            <span>{page.label}</span>
            <a download={fileName(kit, `${page.id}.svg`)} href={page.url}>
              SVG
            </a>
          </li>
        ))}
      </ul>
      <p className="guide-guidelines__note">
        Made in the Studio: Layouts › Brand Guidelines, and Brand Layouts for
        the card and letterhead. Add as frame puts any page on a board as
        editable layers.
      </p>
    </div>
  );
}
