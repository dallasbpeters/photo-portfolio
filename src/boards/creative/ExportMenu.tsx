import { ChevronDown, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { groupFromTitle } from "../../../config/adLayout";
import type { BoardItem } from "../../types";
import { withDpi } from "../io/pngDensity";
import { AD_WEIGHT_LIMIT, exportHtml5 } from "./exportHtml5";
import { deckSlides, exportDeckPdf, exportEmail } from "./exportOutputs";
import { downloadBlob, exportWidthFor, renderCreative } from "./exportPng";
import {
  exportPrintPdf,
  type PrintOptions,
  type PrintSpec,
  printSpecFor,
} from "./exportPrint";
import { VideoExport } from "./VideoExport";

/**
 * The editor's export: always a PNG at the frame's real size, plus the file
 * the frame is for, read from its size group. An email frame gives an email
 * zip, a landing hero a web page, a slide the whole deck as a PDF, and
 * anything else an HTML5 display ad.
 */

const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`;

const inches = (n: number) => `${Math.round(n * 100) / 100}`;
const trimLabel = (spec: PrintSpec) =>
  `${inches(spec.widthIn)} × ${inches(spec.heightIn)} in`;
const bleedLabel = (spec: PrintSpec) =>
  spec.bleedIn < 0.125 ? "3 mm" : "⅛ in";

/** What the output's line under its title says. */
const hintFor = (
  output: Output,
  frame: BoardItem,
  slideCount: number
): string => {
  if (output === "deck") {
    return `Every slide on this board, in reading order: ${slideCount} ${slideCount === 1 ? "page" : "pages"}`;
  }
  if (output === "print") {
    return `${trimLabel(printSpecFor(frame))}, ready for a print shop`;
  }
  return OUTPUTS[output].hint;
};

const savePrintPdf = async (
  frame: BoardItem,
  layers: BoardItem[],
  textElementFor: (id: string) => HTMLElement | null,
  options: PrintOptions,
  name: string
) => {
  const { blob, spec } = await exportPrintPdf(
    frame,
    layers,
    textElementFor,
    options
  );
  downloadBlob(blob, name, "pdf");
  const extras = [
    options.cmyk ? "CMYK" : "",
    options.bleed ? `${bleedLabel(spec)} bleed` : "",
    options.marks ? "crop marks" : "",
  ].filter(Boolean);
  toast.success("Print PDF exported", {
    description: [`${trimLabel(spec)}, outlined text`, ...extras].join(", "),
  });
};

/** Bleed and crop marks, both on by default: what a print shop asks for; CMYK when the press wants it. */
function PrintChoices({
  onChange,
  value,
}: {
  onChange: (next: PrintOptions) => void;
  value: PrintOptions;
}) {
  return (
    <span className="creative-export__checks">
      <label>
        <input
          checked={value.bleed}
          onChange={(e) => onChange({ ...value, bleed: e.target.checked })}
          type="checkbox"
        />
        Bleed
      </label>
      <label>
        <input
          checked={value.marks}
          onChange={(e) => onChange({ ...value, marks: e.target.checked })}
          type="checkbox"
        />
        Crop marks
      </label>
      <label title="Converts every color and picture to CMYK, for presses that want it. Type and shapes stay vector.">
        <input
          checked={value.cmyk}
          onChange={(e) => onChange({ ...value, cmyk: e.target.checked })}
          type="checkbox"
        />
        CMYK
      </label>
    </span>
  );
}

type Output = "ad" | "deck" | "email" | "page" | "print";

interface OutputCopy {
  action: string;
  hint: string;
  /** What the link field is called, when the output has one. */
  link: string | null;
  title: string;
}

const OUTPUTS: Record<Output, OutputCopy> = {
  ad: {
    action: "Export zip",
    hint: "A zip for Google Ads and other ad servers",
    link: "Landing page",
    title: "HTML5 display ad",
  },
  deck: {
    action: "Export PDF",
    hint: "",
    link: null,
    title: "Deck PDF",
  },
  email: {
    action: "Export zip",
    hint: "HTML that mail apps render, with the design as a linked image",
    link: "Link to",
    title: "Email",
  },
  page: {
    action: "Export zip",
    hint: "One HTML page that scales to the window",
    link: "Link (optional)",
    title: "Web page",
  },
  print: {
    action: "Export PDF",
    hint: "",
    link: null,
    title: "Print PDF",
  },
};

const OUTPUT_FOR: Record<string, Output> = {
  Deck: "deck",
  Email: "email",
  Landing: "page",
  Print: "print",
};

export function ExportMenu({
  frame,
  items,
  layers,
  name,
  textElementFor,
}: {
  frame: BoardItem;
  items: BoardItem[];
  layers: BoardItem[];
  name: string;
  textElementFor: (id: string) => HTMLElement | null;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"file" | "png" | "png2" | "video" | null>(
    null
  );
  const [link, setLink] = useState("https://");
  const [print, setPrint] = useState<PrintOptions>({
    bleed: true,
    cmyk: false,
    marks: true,
  });
  const root = useRef<HTMLDivElement>(null);
  const output = OUTPUT_FOR[groupFromTitle(frame.body)] ?? "ad";
  const copy = OUTPUTS[output];
  const slideCount = output === "deck" ? deckSlides(items).length : 0;

  useEffect(() => {
    if (!open) {
      return;
    }
    const away = (e: PointerEvent) => {
      const target = e.target as Element | null;
      // A dropdown the menu opened (the video's Size and Length) draws its
      // options outside the menu, in a portal: a press there is a choice in
      // the menu, not a press away from it. Closing on it lost the choice.
      const inOwnPopup = Boolean(
        target?.closest?.('[data-slot="select-content"]')
      );
      if (!(root.current?.contains(target) || inOwnPopup)) {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);

  const url = link.trim() === "https://" ? "" : link.trim();

  const exportFile = async () => {
    if (output === "print") {
      await savePrintPdf(frame, layers, textElementFor, print, name);
      return;
    }
    if (output === "deck") {
      downloadBlob(await exportDeckPdf(items), name, "pdf");
      toast.success(`Deck exported · ${slideCount} slides`);
      return;
    }
    if (output === "email") {
      downloadBlob(
        await exportEmail(frame, layers, textElementFor, url),
        name,
        "zip"
      );
      toast.success("Email exported", {
        description: "Open index.html, or paste it into your mail tool.",
      });
      return;
    }
    const { blob, linked } = await exportHtml5(
      frame,
      layers,
      exportWidthFor(frame),
      textElementFor,
      url,
      output === "page" ? "page" : "ad"
    );
    downloadBlob(blob, name, "zip");
    const notes = [
      output === "ad" && blob.size > AD_WEIGHT_LIMIT
        ? `${kb(blob.size)}, over the usual ${kb(AD_WEIGHT_LIMIT)} limit. Use smaller pictures.`
        : kb(blob.size),
      linked > 0
        ? `${linked} picture${linked === 1 ? "" : "s"} couldn't be copied in and stay linked.`
        : "",
    ].filter(Boolean);
    toast.success(`${copy.title} exported`, { description: notes.join(" ") });
  };

  const run = async (kind: "file" | "png" | "png2") => {
    setBusy(kind);
    try {
      if (kind === "png" || kind === "png2") {
        // At 2× it is marked 144 DPI: the frame's size in a layout, sharper.
        const density = kind === "png2" ? 2 : 1;
        const blob = await withDpi(
          await renderCreative(
            frame,
            layers,
            exportWidthFor(frame) * density,
            textElementFor
          ),
          72 * density
        );
        downloadBlob(blob, density === 2 ? `${name}@2x` : name);
        toast.success(density === 2 ? "PNG exported at 2×" : "PNG exported");
      } else {
        await exportFile();
      }
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't export");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="creative-export" ref={root}>
      <button
        aria-expanded={open}
        className="creative__button"
        onClick={() => setOpen((v) => !v)}
        type="button"
      >
        <Download size={15} />
        {busy ? "Exporting…" : "Export"}
        <ChevronDown size={14} />
      </button>
      {open ? (
        <div className="creative-export__menu">
          <button
            className="creative-export__item"
            disabled={busy !== null}
            onClick={() => void run("png")}
            type="button"
          >
            <strong>PNG</strong>
            <span>The image at its real size</span>
          </button>
          <button
            className="creative-export__item"
            disabled={busy !== null}
            onClick={() => void run("png2")}
            type="button"
          >
            <strong>PNG at 2×</strong>
            <span>
              Twice the size, for sharp type on any screen and in print
            </span>
          </button>
          <div className="creative-export__item creative-export__item--form">
            <strong>{copy.title}</strong>
            <span>{hintFor(output, frame, slideCount)}</span>
            {output === "print" ? (
              <PrintChoices onChange={setPrint} value={print} />
            ) : null}
            {copy.link ? (
              <label className="creative-export__field">
                <span>{copy.link}</span>
                <input
                  className="creative__input"
                  onChange={(e) => setLink(e.target.value)}
                  type="url"
                  value={link}
                />
              </label>
            ) : null}
            <button
              className="creative__button creative__button--primary"
              disabled={busy !== null}
              onClick={() => void run("file")}
              type="button"
            >
              {busy === "file" ? "Building…" : copy.action}
            </button>
          </div>
          <VideoExport
            busy={busy !== null}
            frame={frame}
            layers={layers}
            onBusy={(on) => setBusy(on ? "video" : null)}
            textElementFor={textElementFor}
          />
        </div>
      ) : null}
    </div>
  );
}
