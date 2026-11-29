import { ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { KitShader } from "../../../../config/kitShaders.js";
import type { StudioEditing } from "../ImageToolView";
import type { StudioFrame } from "../StudioPanel";
import type { StudioRecipe } from "../types";
import { overShader } from "./overShader";
import { type KitPiece, SavedPieces } from "./SavedPieces";
import { ShaderBackdrop, useKitStacks } from "./ShaderBackdrop";
import { Svg3dControls } from "./Svg3dControls";
import { Svg3dExports } from "./Svg3dExports";
import { SvgSource } from "./SvgSource";
import { SVG3D_DEFAULTS, type Svg3dSettings, settingsFrom } from "./settings";
import { Svg3dStage } from "./svgScene";
import "./Svg3dTool.css";

/**
 * The 3D SVG Studio: an SVG pushed out into a solid and set in a lit room,
 * in glass, chrome, gold or anything between. Turn it by dragging or let it
 * spin, then add the picture at full size. The picture keeps its SVG and
 * settings, so "Edit in Studio" opens it as it was.
 */

export const SVG3D_TOOL_ID = "svg-3d";

/** A star, so the stage is never empty before an SVG is picked. */
const STARTER =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 4l13.5 29.6 32.3 3.4-24.2 21.7 6.8 31.8L50 74.3 21.6 90.5l6.8-31.8L4.2 37l32.3-3.4z"/></svg>';

const SIZES = [
  { h: 2048, label: "Square", w: 2048 },
  { h: 1440, label: "Wide", w: 2560 },
  { h: 2000, label: "Portrait", w: 1600 },
] as const;

const TURN = Math.PI * 2;
/** Radians turned per pixel dragged. */
const DRAG_RATE = 0.01;
const RAD_TO_DEG = 180 / Math.PI;

const svgOf = (recipe: StudioRecipe | null | undefined): string | null => {
  const svg = recipe?.values.svg;
  return typeof svg === "string" && svg.includes("<svg") ? svg : null;
};

/**
 * The shader behind the solid: the kit's, by id; else, for a piece opened
 * from the brand, the copy of it the piece was saved with.
 */
const backShaderFor = (
  settings: Svg3dSettings,
  stacks: KitShader[],
  opened: KitPiece | null
): KitShader | null => {
  if (settings.background !== "shader") {
    return null;
  }
  const kits = stacks.find((x) => x.id === settings.bgShader);
  if (kits) {
    return kits;
  }
  return opened && opened.layers.length > 0
    ? { ...opened, id: settings.bgShader, model: undefined }
    : null;
};

export function Svg3dTool({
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
  const mine = editing?.recipe?.tool === SVG3D_TOOL_ID ? editing.recipe : null;
  const [svg, setSvg] = useState(() => svgOf(mine) ?? STARTER);
  const [name, setName] = useState(mine ? "As it was made" : "Star");
  const [settings, setSettings] = useState<Svg3dSettings>(() =>
    mine ? settingsFrom(mine.values.settings) : SVG3D_DEFAULTS
  );
  const [sizeKey, setSizeKey] = useState<string>(
    frame?.size ? "Frame" : "Square"
  );
  const [busy, setBusy] = useState(false);
  // The picture behind, as a local URL for drawing; its lasting address, if
  // it has one, goes on the settings so the recipe can find it again.
  const [backdrop, setBackdrop] = useState<string | null>(
    settings.bgImage || null
  );
  const [problem, setProblem] = useState<string | null>(null);
  // The brand's saved piece open now, which a save updates in place.
  const [opened, setOpened] = useState<KitPiece | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  // The room inside the preview, which the picture's shape is fitted into.
  const [room, setRoom] = useState({ h: 0, w: 0 });
  useEffect(() => {
    const el = previewRef.current;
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
  }, []);
  const stageRef = useRef<Svg3dStage | null>(null);
  const live = useRef(settings);
  live.current = settings;

  const sizes = frame?.size
    ? [{ h: frame.size.h, label: "Frame", w: frame.size.w }, ...SIZES]
    : [...SIZES];
  const size = sizes.find((s) => s.label === sizeKey) ?? sizes[0] ?? SIZES[0];
  const ratio = size.w / size.h;
  const fit =
    room.w / Math.max(1, room.h) > ratio
      ? { h: room.h, w: room.h * ratio }
      : { h: room.w / ratio, w: room.w };

  // The stage lives as long as the tool: built once, drawn every frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let stage: Svg3dStage;
    try {
      stage = new Svg3dStage(canvas);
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
    let last = performance.now();
    let frameId = 0;
    const tick = (now: number) => {
      const s = live.current;
      if (s.autoRotate) {
        stage.spinY += ((now - last) / 1000) * (s.spin / 10) * TURN;
      }
      last = now;
      stage.apply(s);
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

  // A new SVG, depth or bevel builds the solid again; a new line style, the
  // lines.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    try {
      stage.setShape(
        svg,
        settings.depth,
        settings.bevel,
        settings.wireStyle,
        settings.wireframe
      );
      setProblem(null);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Couldn't build that SVG.");
    }
  }, [
    svg,
    settings.depth,
    settings.bevel,
    settings.wireStyle,
    settings.wireframe,
  ]);

  const showBackdrop = settings.background === "picture" ? backdrop : null;
  useEffect(() => {
    stageRef.current?.setBackdrop(showBackdrop);
  }, [showBackdrop]);

  const change = (patch: Partial<Svg3dSettings>) =>
    setSettings((was) => ({ ...was, ...patch }));

  // Dragging turns it by hand, on top of the Turn and Tilt settings.
  const drag = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY };
    change({ autoRotate: false });
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const stage = stageRef.current;
    if (!(drag.current && stage)) {
      return;
    }
    stage.spinY += (e.clientX - drag.current.x) * DRAG_RATE;
    stage.tiltX += (e.clientY - drag.current.y) * DRAG_RATE;
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  /** The settings with the dragged and spun turn folded in. */
  const posed = (): Svg3dSettings => {
    const stage = stageRef.current;
    const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
    return {
      ...settings,
      autoRotate: false,
      rotX: Math.max(
        -90,
        Math.min(90, settings.rotX + (stage?.tiltX ?? 0) * RAD_TO_DEG)
      ),
      rotY: wrap(settings.rotY + (stage?.spinY ?? 0) * RAD_TO_DEG),
    };
  };

  // The kit shader picked as the background, while it is still in the kit.
  const stacks = useKitStacks();
  const backShader = backShaderFor(settings, stacks, opened);

  const openPiece = (piece: KitPiece) => {
    const next = settingsFrom(piece.model.settings);
    const stage = stageRef.current;
    if (stage) {
      stage.spinY = 0;
      stage.tiltX = 0;
    }
    setSvg(piece.model.svg);
    setName(piece.name);
    setSettings(next);
    setBackdrop(next.bgImage || null);
    setOpened(piece);
  };

  const run = async (to: (file: File, made: StudioRecipe) => unknown) => {
    const stage = stageRef.current;
    if (!stage || problem) {
      return;
    }
    setBusy(true);
    try {
      const pose = posed();
      // Stop where it is: the picture is the pose on screen now.
      stage.spinY = 0;
      stage.tiltX = 0;
      setSettings(pose);
      live.current = pose;
      stage.apply(pose);
      const solid = await stage.snapshot(size.w, size.h);
      // A shader behind: drawn at the picture's size, the solid over it.
      const blob = backShader
        ? await overShader(backShader, solid, size)
        : solid;
      const file = new File([blob], "svg-3d.png", { type: "image/png" });
      await to(file, {
        image: null,
        size: { h: size.h, w: size.w },
        tool: SVG3D_TOOL_ID,
        values: { settings: JSON.stringify(pose), svg },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't draw the picture");
    } finally {
      setBusy(false);
    }
  };

  const replacing = Boolean(mine && editing);
  let addLabel = frame ? "Add to frame" : "Add to the board";
  if (replacing) {
    addLabel = "Update the layer";
  }
  if (busy) {
    addLabel = "Drawing…";
  }

  return (
    <div className="svg3d">
      <p className="studio__blurb">
        Push an SVG out into a solid and light it in glass, chrome or gold, or
        show it as a wireframe mesh. Drag the preview to turn it.
      </p>
      <div className="studio__preview svg3d__preview" ref={previewRef}>
        <div
          className="svg3d__frame"
          style={{ height: `${fit.h}px`, width: `${fit.w}px` }}
        >
          {backShader ? <ShaderBackdrop shader={backShader} /> : null}
          <canvas
            aria-label="3D preview. Drag to turn."
            className="svg3d__canvas"
            onPointerCancel={onPointerUp}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            ref={canvasRef}
          />
        </div>
        {problem ? <p className="svg3d__problem">{problem}</p> : null}
      </div>

      <div aria-label="Picture size" className="svg3d__sizes" role="radiogroup">
        {sizes.map((s) => (
          <label className="svg3d__size" key={s.label}>
            <input
              checked={s.label === size.label}
              className="svg3d__size-input"
              name="svg3d-size"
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

      {/* Up here, by the picture: below the settings, the ways out sat a
          long scroll down and were never found. */}
      <div className="studio__actions">
        <button
          className="studio__button studio__button--primary"
          disabled={busy || Boolean(problem)}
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
            disabled={busy || Boolean(problem)}
            onClick={() => void run(frame.onBackground)}
            title="Fills the frame, behind every layer"
            type="button"
          >
            <ImageIcon size={14} /> Set as background
          </button>
        ) : null}
        <Svg3dExports
          backShader={backShader}
          disabled={Boolean(problem)}
          name={name}
          onSaved={(piece) =>
            setOpened(piece.model ? (piece as KitPiece) : null)
          }
          opened={opened}
          // Turned as it is on screen, spinning only if Spin is on.
          settings={() => ({
            ...posed(),
            autoRotate: live.current.autoRotate,
          })}
          stage={() => stageRef.current}
          svg={svg}
        />
        <button
          className="studio__button"
          onClick={() => {
            const stage = stageRef.current;
            if (stage) {
              stage.spinY = 0;
              stage.tiltX = 0;
            }
            setSettings(SVG3D_DEFAULTS);
          }}
          type="button"
        >
          Reset
        </button>
      </div>

      <SavedPieces onOpen={openPiece} opened={opened?.id ?? null} />

      <SvgSource
        current={name}
        onLoad={(next, label) => {
          setSvg(next);
          setName(label);
        }}
        selectedImage={selectedImage}
      />

      <Svg3dControls
        backdrop={backdrop}
        onBackdrop={(local, lasting) => {
          setBackdrop(local);
          change({ bgImage: lasting ?? "" });
        }}
        onChange={change}
        selectedImage={selectedImage}
        settings={settings}
      />
    </div>
  );
}
