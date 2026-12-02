import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  type SignatureFields,
  signatureHtml,
  signatureLogoPath,
  signatureLogoSize,
  signatureLogoUrl,
  signatureLookOf,
  signatureText,
} from "../../../config/emailSignature.js";
import { layersOf } from "../../boards/creative/creativeModel";
import { exportLayers } from "../../boards/creative/exportLayers";
import type { BrandKit } from "../../services/brandKitService";
import { frameSignature } from "./frameSignature";
import { useSlotItem } from "./GuideHub";
import "./GuideSignature.css";

/**
 * The brand's email signature: fill in your details, see it, copy it.
 *
 * "Copy signature" puts rich HTML on the clipboard, which pastes straight into
 * Gmail's or Apple Mail's signature box. "Copy HTML" puts the markup itself on
 * the clipboard, for Outlook's HTML file or a signature manager. Both are the
 * same tables (config/emailSignature.ts); the logo is a PNG this site serves.
 *
 * A frame placed in the Email signature guide slot is the signature instead:
 * its layers become the tables (frameSignature.ts), with {name}, {title},
 * {phone}, {email} and {website} filled from the fields here.
 */

const FIELDS: { key: keyof SignatureFields; label: string; type: string }[] = [
  { key: "name", label: "Name", type: "text" },
  { key: "title", label: "Title", type: "text" },
  { key: "phone", label: "Phone", type: "tel" },
  { key: "email", label: "Email", type: "email" },
  { key: "website", label: "Website", type: "url" },
];

const SCHEME = /^https?:\/\//i;
const WWW = /^www\./i;

const domainOf = (website: string | undefined) =>
  (website ?? "").replace(SCHEME, "").replace(WWW, "").split("/")[0] ?? "";

const defaultsFor = (kit: BrandKit): SignatureFields => {
  const website = kit.resolvedDoc.websites[0] ?? "";
  const domain = domainOf(website);
  return {
    email: domain ? `name@${domain}` : "name@example.com",
    name: "Your Name",
    phone: "(555) 010-0199",
    title: "Your title",
    website,
  };
};

/** The logo's shown size, read from the kit's own file. */
const useLogoSize = (url: string | null) => {
  const [size, setSize] = useState<{ height: number; width: number } | null>(
    null
  );
  useEffect(() => {
    if (!url) {
      setSize(null);
      return;
    }
    const img = new Image();
    img.onload = () =>
      // An SVG without width and height reads 0; a wordmark is roughly 3:1.
      setSize(
        signatureLogoSize(img.naturalWidth || 144, img.naturalHeight || 48)
      );
    img.onerror = () => setSize(null);
    img.src = url;
  }, [url]);
  return size;
};

type Copied = "html" | "signature" | null;

export function GuideSignature({ kit }: { kit: BrandKit }) {
  const doc = kit.resolvedDoc;
  const [fields, setFields] = useState<SignatureFields>(() => defaultsFor(kit));
  const [withLogo, setWithLogo] = useState(true);
  const [copied, setCopied] = useState<Copied>(null);
  const source = signatureLogoUrl(doc);
  const size = useLogoSize(source);
  const slot = doc.guideSlots.find((s) => s.slot === "email-signature");
  const { item: frame, items } = useSlotItem(
    slot?.boardId ?? null,
    slot?.itemId ?? ""
  );

  const fromFrame = useMemo(() => {
    if (frame?.kind !== "frame") {
      return null;
    }
    const { origin } = window.location;
    return frameSignature(frame, exportLayers(layersOf(frame, items)), {
      fields,
      ink: signatureLookOf(doc, kit.name, null).ink,
      logo: source
        ? { png: `${origin}${signatureLogoPath(kit.id)}`, source }
        : null,
      origin,
    });
  }, [doc, fields, frame, items, kit.id, kit.name, source]);

  const html = useMemo(() => {
    if (fromFrame) {
      return fromFrame.html;
    }
    const logo =
      withLogo && source && size
        ? {
            ...size,
            url: `${window.location.origin}${signatureLogoPath(kit.id)}`,
          }
        : null;
    return signatureHtml(fields, signatureLookOf(doc, kit.name, logo));
  }, [doc, fields, fromFrame, kit.id, kit.name, size, source, withLogo]);
  const plain = fromFrame ? fromFrame.text : signatureText(fields);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const t = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copyHtml = async () => {
    try {
      await navigator.clipboard.writeText(html);
      setCopied("html");
    } catch {
      toast.error("The browser blocked the clipboard. Try again.");
    }
  };

  const copySignature = async () => {
    try {
      if (typeof ClipboardItem === "undefined") {
        throw new Error("no rich clipboard");
      }
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([plain], {
            type: "text/plain",
          }),
        }),
      ]);
      setCopied("signature");
    } catch {
      toast.error(
        "This browser can't copy formatted text. Use Copy HTML instead."
      );
    }
  };

  return (
    <div className="guide-sig">
      <form className="guide-sig__fields" onSubmit={(e) => e.preventDefault()}>
        {FIELDS.map((f) => (
          <label className="guide-sig__field" key={f.key}>
            <span>{f.label}</span>
            <input
              autoComplete="off"
              onChange={(e) =>
                setFields((prev) => ({ ...prev, [f.key]: e.target.value }))
              }
              type={f.type}
              value={fields[f.key]}
            />
          </label>
        ))}
        {source && !fromFrame ? (
          <label className="guide-sig__check">
            <input
              checked={withLogo}
              onChange={(e) => setWithLogo(e.target.checked)}
              type="checkbox"
            />
            <span>Include the logo</span>
          </label>
        ) : null}
      </form>

      <div className="guide-sig__output">
        <iframe
          className="guide-sig__preview"
          sandbox=""
          srcDoc={`<!doctype html><html><body style="margin:24px;background:#ffffff;">${html}</body></html>`}
          // The frame's own height, and the 24px margin above and below it.
          style={fromFrame ? { height: fromFrame.height + 48 } : undefined}
          title={`${kit.name} email signature preview`}
        />
        <div className="guide-sig__actions">
          <button
            className="guide-btn guide-btn--fill"
            onClick={() => void copySignature()}
            type="button"
          >
            {copied === "signature" ? (
              <Check aria-hidden size={14} />
            ) : (
              <Copy aria-hidden size={14} />
            )}
            {copied === "signature" ? "Copied" : "Copy signature"}
          </button>
          <button
            className="guide-btn"
            onClick={() => void copyHtml()}
            type="button"
          >
            {copied === "html" ? (
              <Check aria-hidden size={14} />
            ) : (
              <Copy aria-hidden size={14} />
            )}
            {copied === "html" ? "Copied" : "Copy HTML"}
          </button>
        </div>
        {fromFrame ? (
          <div className="guide-sig__note">
            <p>
              Built from the frame{" "}
              {frame?.body?.trim() ? `“${frame.body.trim()}”` : ""} in the Email
              signature slot. Type {"{name}"}, {"{title}"}, {"{phone}"},{" "}
              {"{email}"} or {"{website}"} in its text to fill them from these
              fields.
            </p>
            {fromFrame.warnings.length > 0 ? (
              <ul className="guide-sig__warnings">
                {fromFrame.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <p className="guide-sig__note">
          Copy signature pastes into Gmail or Apple Mail signature settings.
          Copy HTML is for Outlook and signature tools. Built from tables with
          inline styles, so mail clients keep the layout.
        </p>
      </div>
    </div>
  );
}
