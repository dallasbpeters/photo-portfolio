import { ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePick } from "../ImagePick";
import type { StudioEditing } from "../ImageToolView";
import type { StudioFrame } from "../StudioPanel";
import type { StudioRecipe } from "../types";
import { MockupControls } from "./MockupControls";
import { type MockupPick, MockupPicker } from "./MockupPicker";
import {
  BOOK_PREVIEW_WIDTH,
  canvasPng,
  isBookTemplate,
  renderBook,
} from "./mockupBooks";
import { MockupStage } from "./mockupScene";
import {
  MOCKUP_DEFAULTS,
  MOCKUP_TOOL_ID,
  type MockupSettings,
  mockupSettingsFrom,
  withKind,
} from "./settings";
import "../svg3d/Svg3dTool.css";
import "./MockupTool.css";

/**
 * The Mockup Studio: a picture put on a phone, a tablet, a laptop, a
 * monitor, a poster, a framed print or a card, turned, lit and shadowed,
 * then added to the board as a picture. Modelled on Mockupreel's editor.
 * The book templates are here too, as the photographs they are.
 *
 * Live while it is open, a file once added: the placed picture keeps its
 * settings as a recipe, so "Edit in Studio" opens it as it was.
 */

const SIZES = [
  { h: 2048, label: "Square", w: 2048 },
  { h: 1440, label: "Wide", w: 2560 },
  { h: 2000, label: "Portrait", w: 1600 },
] as const;

const TURN_RATE = 0.01;
const RAD_TO_DEG = 180 / Math.PI;

/** An address that will still work tomorrow, for the recipe. */
const lasting = (url: string | null | undefined): string | null =>
  url && !url.startsWith("blob:") && !url.startsWith("data:") ? url : null;

/** The room inside an element, less its padding, kept current. */
const useRoom = (ref: React.RefObject<HTMLElement | null>) => {
  const [room, setRoom] = useState({ h: 0, w: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const measure = () => {
      const cs = getComputedStyle(el);
      setRoom({
        h:
          el.clientHeight -
          Number.parseFloat(cs.paddingTop) -
          Number.parseFloat(cs.paddingBottom),
        w:
          el.clientWidth -
          Number.parseFloat(cs.paddingLeft) -
          Number.parseFloat(cs.paddingRight),
      });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    return () => watch.disconnect();
  }, [ref]);
  return room;
};

/** The book template a recipe names, if it names one. */
const bookFrom = (recipe: StudioRecipe | null): string | null => {
  const id = recipe?.values.book;
  return typeof id === "string" && isBookTemplate(id) ? id : null;
};

/** The largest box of this ratio that fits in the room. */
const fitIn = (room: { h: number; w: number }, ratio: number) =>
  room.w / Math.max(1, room.h) > ratio
    ? { h: room.h, w: room.h * ratio }
    : { h: room.w / ratio, w: room.w };

/** What the add button says. */
const addLabelFor = (busy: boolean, replacing: boolean, inFrame: boolean) => {
  if (busy) {
    return "Drawing…";
  }
  if (replacing) {
    return "Update the layer";
  }
  return inFrame ? "Add to frame" : "Add to the board";
};

/** The sizes on offer: the frame's own first, when there is a frame. */
const sizesFor = (frame?: StudioFrame) =>
  frame?.size
    ? [{ h: frame.size.h, label: "Frame", w: frame.size.w }, ...SIZES]
    : [...SIZES];

/** The book at its full size, as a PNG, to add. */
const drawBook = async (
  book: string,
  picture: string | null
): Promise<{ blob: Blob; h: number; w: number }> => {
  if (!picture) {
    throw new Error("Pick a picture for the cover first.");
  }
  const canvas = await renderBook(book, picture);
  return { blob: await canvasPng(canvas), h: canvas.height, w: canvas.width };
};

const wrapDegrees = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** The settings' pose with the dragged turn folded in. */
const poseAfterDrag = (
  settings: MockupSettings,
  stage: { spinY: number; tiltX: number }
) => ({
  rotX: Math.max(-90, Math.min(90, settings.rotX + stage.tiltX * RAD_TO_DEG)),
  rotY: wrapDegrees(settings.rotY + stage.spinY * RAD_TO_DEG),
});

export function MockupTool({
  editing,
  frame,
  onAdd,
  selectedImage,
}: {
  editing?: StudioEditing;
  frame?: StudioFrame;
  onAdd: (file: File, recipe?: StudioRecipe) => Promise<void> | void;
  selectedImage?: string | null;
}) {
  const mine = editing?.recipe?.tool === MOCKUP_TOOL_ID ? editing.recipe : null;
  const [settings, setSettings] = useState<MockupSettings>(() =>
    mine ? mockupSettingsFrom(mine.values.settings) : MOCKUP_DEFAULTS
  );
  const [book, setBook] = useState<string | null>(() => bookFrom(mine));
  const [picture, setPicture] = useState<string | null>(
    () => mine?.image ?? selectedImage ?? null
  );
  const [source, setSource] = useState<string | null>(() =>
    lasting(mine?.image ?? selectedImage)
  );
  const [backdrop, setBackdrop] = useState<string | null>(
    settings.bgImage || null
  );
  const [sizeKey, setSizeKey] = useState<string>(
    frame?.size ? "Frame" : "Square"
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [bookPreview, setBookPreview] = useState<{
    aspect: number;
    h: number;
    url: string;
    w: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const room = useRoom(previewRef);
  const stageRef = useRef<MockupStage | null>(null);
  const live = useRef(settings);
  live.current = settings;

  // A new picture from the board (the toolbar's button) replaces the one in use.
  useEffect(() => {
    if (selectedImage && !mine) {
      setPicture(selectedImage);
      setSource(lasting(selectedImage));
    }
  }, [selectedImage, mine]);

  const sizes = sizesFor(frame);
  const size = sizes.find((s) => s.label === sizeKey) ?? sizes[0] ?? SIZES[0];
  const ratio = book ? (bookPreview?.aspect ?? 1.5) : size.w / size.h;
  const fit = fitIn(room, ratio);

  // The stage lives as long as the tool: built once, drawn every frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let stage: MockupStage;
    try {
      stage = new MockupStage(canvas);
    } catch {
      setProblem("This browser can't draw 3D (WebGL is off).");
      return;
    }
    stageRef.current = stage;
    const fitStage = () =>
      stage.resize(canvas.clientWidth || 1, canvas.clientHeight || 1);
    const watch = new ResizeObserver(fitStage);
    watch.observe(canvas);
    fitStage();
    let frameId = 0;
    const tick = () => {
      stage.apply(live.current);
      stage.render();
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frameId);
      watch.disconnect();
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    stage
      .setPicture(picture)
      .then(() => setProblem(null))
      .catch((e) => setProblem(e instanceof Error ? e.message : "No picture."));
  }, [picture]);

  const showBackdrop = settings.background === "picture" ? backdrop : null;
  useEffect(() => {
    stageRef.current?.setBackdrop(showBackdrop);
  }, [showBackdrop]);

  // A book is a photograph: drawn small to show, again at full size to add.
  useEffect(() => {
    if (!(book && picture)) {
      setBookPreview(null);
      return;
    }
    let gone = false;
    renderBook(book, picture, BOOK_PREVIEW_WIDTH)
      .then((canvas) => {
        if (!gone) {
          setBookPreview({
            aspect: canvas.width / Math.max(1, canvas.height),
            h: canvas.height,
            url: canvas.toDataURL("image/jpeg", 0.85),
            w: canvas.width,
          });
        }
      })
      .catch((e) =>
        toast.error(e instanceof Error ? e.message : "Couldn't draw the book")
      );
    return () => {
      gone = true;
    };
  }, [book, picture]);

  const change = (patch: Partial<MockupSettings>) =>
    setSettings((was) => ({ ...was, ...patch }));

  const pick = (next: MockupPick) => {
    const { book: id, kind } = next;
    if (kind === undefined) {
      setBook(id);
      return;
    }
    setBook(null);
    setSettings((was) => withKind(was, kind));
  };

  // Dragging turns it by hand, on top of the Tilt and Turn settings.
  const drag = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const stage = stageRef.current;
    if (!(drag.current && stage)) {
      return;
    }
    stage.spinY += (e.clientX - drag.current.x) * TURN_RATE;
    stage.tiltX += (e.clientY - drag.current.y) * TURN_RATE;
    drag.current = { x: e.clientX, y: e.clientY };
  };
  // Let go: the dragged turn folds into the settings, so the sliders say it.
  const onPointerUp = () => {
    drag.current = null;
    const stage = stageRef.current;
    if (!stage || (stage.spinY === 0 && stage.tiltX === 0)) {
      return;
    }
    const pose = poseAfterDrag(settings, stage);
    stage.spinY = 0;
    stage.tiltX = 0;
    live.current = { ...settings, ...pose };
    change(pose);
  };

  const draw = async (): Promise<{ blob: Blob; h: number; w: number }> => {
    if (book) {
      return drawBook(book, picture);
    }
    const stage = stageRef.current;
    if (!stage) {
      throw new Error("The 3D stage is not ready.");
    }
    stage.apply(live.current);
    return { blob: await stage.snapshot(size.w, size.h), h: size.h, w: size.w };
  };

  const run = async (to: (file: File, made: StudioRecipe) => unknown) => {
    if (problem && !book) {
      return;
    }
    setBusy(true);
    try {
      const { blob, h, w } = await draw();
      const file = new File([blob], "mockup.png", { type: "image/png" });
      await to(file, {
        image: source,
        size: { h, w },
        tool: MOCKUP_TOOL_ID,
        values: { book: book ?? "", settings: JSON.stringify(settings) },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't draw the mockup");
    } finally {
      setBusy(false);
    }
  };

  const replacing = Boolean(mine && editing);
  const addLabel = addLabelFor(busy, replacing, Boolean(frame));
  const blocked = busy || (Boolean(problem) && !book);
  const picked: MockupPick = book ? { book } : { kind: settings.kind };

  return (
    <div className="svg3d mockup">
      <p className="studio__blurb">
        Put a picture or a logo on a device, in print, on merch or on a sign.
        Pick a mockup, turn it, set the light and the surface, then add it.
      </p>
      {/* One sticky block: the preview, its sizes and the way out. The
          preview alone was sticky, and made tall it covered the Add button
          for good as the panel scrolled under it. */}
      <div className="mockup__head">
        <div className="studio__preview svg3d__preview" ref={previewRef}>
          <div
            className="svg3d__frame"
            style={{ height: `${fit.h}px`, width: `${fit.w}px` }}
          >
            <canvas
              aria-label="Mockup preview. Drag to turn."
              className="svg3d__canvas"
              hidden={Boolean(book)}
              onPointerCancel={onPointerUp}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              ref={canvasRef}
            />
            {book && bookPreview ? (
              <img
                alt="Book mockup preview"
                className="mockup__book"
                height={bookPreview.h}
                src={bookPreview.url}
                width={bookPreview.w}
              />
            ) : null}
          </div>
          {problem && !book ? (
            <p className="svg3d__problem">{problem}</p>
          ) : null}
        </div>

        {book ? null : (
          <div
            aria-label="Picture size"
            className="svg3d__sizes"
            role="radiogroup"
          >
            {sizes.map((s) => (
              <label className="svg3d__size" key={s.label}>
                <input
                  checked={s.label === size.label}
                  className="svg3d__size-input"
                  name="mockup-size"
                  onChange={() => setSizeKey(s.label)}
                  type="radio"
                  value={s.label}
                />
                {s.label}
                <span className="svg3d__size-px">
                  {s.w}×{s.h}
                </span>
              </label>
            ))}
          </div>
        )}

        <div className="studio__actions">
          <button
            className="studio__button studio__button--primary"
            disabled={blocked}
            onClick={() =>
              void run(replacing && editing ? editing.onReplace : onAdd)
            }
            type="button"
          >
            {addLabel}
          </button>
          {frame && !replacing ? (
            <button
              className="studio__button"
              disabled={blocked}
              onClick={() => void run(frame.onBackground)}
              title="Fills the frame, behind every layer"
              type="button"
            >
              <ImageIcon size={14} /> Set as background
            </button>
          ) : null}
          <button
            className="studio__button"
            onClick={() =>
              setSettings((was) => withKind(MOCKUP_DEFAULTS, was.kind))
            }
            type="button"
          >
            Reset
          </button>
        </div>
      </div>

      <MockupPicker onPick={pick} picked={picked} />

      <ImagePick
        current={picture}
        label={book ? "Cover" : "Picture on the mockup"}
        onPick={(url, from) => {
          setPicture(url);
          setSource(lasting(from ?? url));
        }}
        selectedImage={selectedImage}
      />

      {book ? null : (
        <MockupControls
          backdrop={backdrop}
          onBackdrop={(local, keep) => {
            setBackdrop(local);
            change({ bgImage: keep ?? "" });
          }}
          onChange={change}
          selectedImage={selectedImage}
          settings={settings}
        />
      )}
    </div>
  );
}
