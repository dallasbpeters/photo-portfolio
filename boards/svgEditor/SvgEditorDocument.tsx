import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { portfolioService } from "../../services/portfolioService";
import type { SvgEditorEngine } from "./engine";

/**
 * The file itself, at the top of the side panel: its artboard (the viewBox)
 * and the images placed in it. Images are linked: an upload is hosted on
 * the site's storage and placed by its address, and so is any address
 * pasted in.
 */

const round = (n: number) => Math.round(n * 100) / 100;

function FrameField({
  label,
  onCommit,
  value,
}: {
  label: string;
  onCommit: (value: number) => void;
  value: number;
}) {
  return (
    <label className="svg-editor-panel__field svg-editor-panel__field--short">
      <span>{label}</span>
      <input
        className="svg-editor-panel__number"
        // Set when the field is left or Enter is pressed, not on each key,
        // so typing "1200" doesn't make an artboard 1, 12 and 120 wide.
        defaultValue={round(value)}
        key={value}
        onBlur={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next) && next !== value) {
            onCommit(next);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            (e.target as HTMLInputElement).blur();
          }
        }}
        step="any"
        type="number"
      />
    </label>
  );
}

export function SvgEditorDocument({ engine }: { engine: SvgEditorEngine }) {
  const { frame } = engine;
  const file = useRef<HTMLInputElement>(null);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);

  const place = async (url: string) => {
    setBusy(true);
    const ok = await engine.placeImage(url);
    setBusy(false);
    if (!ok) {
      toast.error(
        "That image couldn't be loaded. Its host may not allow other sites."
      );
    }
    return ok;
  };

  const upload = async (picked: File) => {
    setBusy(true);
    try {
      // Filed with the board's working material, not the site's photographs.
      const { url } = await portfolioService.uploadImageFile(
        picked,
        undefined,
        "boards/uploads"
      );
      await place(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't upload it");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="svg-editor-panel__section">
        <label className="svg-editor-panel__field">
          <span>Name</span>
          <input
            className="svg-editor-panel__number"
            // Set when the field is left or Enter is pressed, like the
            // artboard's fields, so each key isn't its own change.
            defaultValue={engine.title}
            key={engine.title}
            onBlur={(e) => {
              if (e.target.value.trim() !== engine.title) {
                engine.setTitle(e.target.value);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                (e.target as HTMLInputElement).blur();
              }
            }}
            placeholder="Saved as the file's title"
            type="text"
          />
        </label>
      </section>

      <section className="svg-editor-panel__section">
        <p className="svg-editor-panel__heading">Artboard (viewBox)</p>
        <div className="svg-editor-panel__grid">
          <FrameField
            label="X"
            onCommit={(x) => engine.setFrame({ x })}
            value={frame.x}
          />
          <FrameField
            label="Y"
            onCommit={(y) => engine.setFrame({ y })}
            value={frame.y}
          />
          <FrameField
            label="W"
            onCommit={(width) => engine.setFrame({ width })}
            value={frame.width}
          />
          <FrameField
            label="H"
            onCommit={(height) => engine.setFrame({ height })}
            value={frame.height}
          />
        </div>
        <Button
          onClick={() => engine.fitFrameToDrawing()}
          size="xs"
          title="Fit the artboard tight round everything in the drawing"
          variant="outline"
        >
          Fit to drawing
        </Button>
      </section>

      <section className="svg-editor-panel__section">
        <p className="svg-editor-panel__heading">Images</p>
        <input
          accept="image/*"
          className="svg-editor-panel__file"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = "";
            if (picked) {
              void upload(picked);
            }
          }}
          ref={file}
          type="file"
        />
        <Button
          disabled={busy}
          onClick={() => file.current?.click()}
          size="xs"
          title="Upload a picture to the site and link it into the drawing"
          variant="outline"
        >
          {busy ? "Placing…" : "Upload image"}
        </Button>
        <form
          className="svg-editor-panel__link"
          onSubmit={async (e) => {
            e.preventDefault();
            const url = address.trim();
            if (url && (await place(url))) {
              setAddress("");
            }
          }}
        >
          <input
            aria-label="Image address"
            className="svg-editor-panel__number"
            onChange={(e) => setAddress(e.target.value)}
            placeholder="https://… image address"
            type="url"
            value={address}
          />
          <Button
            disabled={busy || !address.trim()}
            size="xs"
            type="submit"
            variant="outline"
          >
            Link
          </Button>
        </form>
      </section>
    </>
  );
}
