import { useState } from "react";
import { toast } from "sonner";
import { useActiveBrand } from "../../brand/ActiveBrand";

/**
 * Where the SVG comes from: the brand's SVG logos, a file, the picture
 * selected on the board when it is an SVG, or SVG pasted as text.
 */

const SVG_URL = /\.svg(?:$|[?#])/i;
const SVG_TEXT = /<svg[\s>]/i;

export const isSvgUrl = (url: string | null | undefined): url is string =>
  Boolean(url && (SVG_URL.test(url) || url.startsWith("data:image/svg")));

const fetchSvg = async (url: string): Promise<string> => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Couldn't load that SVG (${res.status})`);
  }
  const text = await res.text();
  if (!SVG_TEXT.test(text)) {
    throw new Error("That file is not an SVG.");
  }
  return text;
};

export function SvgSource({
  current,
  onLoad,
  selectedImage,
}: {
  /** The name of what is loaded now, shown beside the choices. */
  current: string;
  onLoad: (svg: string, name: string) => void;
  selectedImage?: string | null;
}) {
  const brand = useActiveBrand();
  const logos = (brand?.kit?.resolvedDoc.logos ?? []).filter((l) =>
    isSvgUrl(l.url)
  );
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");

  const load = (url: string, name: string) => {
    fetchSvg(url)
      .then((svg) => onLoad(svg, name))
      .catch((e: unknown) =>
        toast.error(e instanceof Error ? e.message : "Couldn't load that SVG")
      );
  };

  const readFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    const text = await file.text();
    if (SVG_TEXT.test(text)) {
      onLoad(text, file.name);
    } else {
      toast.error("That file is not an SVG.");
    }
  };

  const usePasted = () => {
    if (SVG_TEXT.test(pasted)) {
      onLoad(pasted, "Pasted SVG");
      setPasting(false);
      setPasted("");
    } else {
      toast.error("Paste the SVG's code, starting with <svg.");
    }
  };

  return (
    <section className="svg3d__source">
      <span className="svg3d__heading">
        SVG <span className="svg3d__current">{current}</span>
      </span>
      {logos.length > 0 ? (
        <div className="svg3d__logos">
          {logos.map((logo) => (
            <button
              className="svg3d__logo"
              key={logo.url}
              onClick={() => load(logo.url, logo.label || "Logo")}
              title={`Use ${logo.label || "this logo"}`}
              type="button"
            >
              <img alt="" height={32} src={logo.url} width={32} />
              <span className="svg3d__logo-name">{logo.label || "Logo"}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className="svg3d__source-row">
        <label className="studio__button svg3d__upload">
          Upload SVG
          <input
            accept=".svg,image/svg+xml"
            className="svg3d__file"
            onChange={(e) => {
              readFile(e.target.files?.[0]).catch(() => undefined);
              e.target.value = "";
            }}
            type="file"
          />
        </label>
        {isSvgUrl(selectedImage) ? (
          <button
            className="studio__button"
            onClick={() => load(selectedImage, "Selected picture")}
            type="button"
          >
            Use the selected picture
          </button>
        ) : null}
        <button
          aria-expanded={pasting}
          className="studio__button"
          onClick={() => setPasting((open) => !open)}
          type="button"
        >
          Paste SVG
        </button>
      </div>
      {pasting ? (
        <div className="svg3d__paste">
          <textarea
            aria-label="SVG code"
            className="studio__input studio__input--lines svg3d__code"
            onChange={(e) => setPasted(e.target.value)}
            placeholder="<svg …>…</svg>"
            value={pasted}
          />
          <button className="studio__button" onClick={usePasted} type="button">
            Use this SVG
          </button>
        </div>
      ) : null}
    </section>
  );
}
