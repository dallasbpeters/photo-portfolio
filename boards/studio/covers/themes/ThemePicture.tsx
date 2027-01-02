import type { BoardItem } from "../../../../types";
import { FrameSlide } from "../../../present/FrameSlide";

/** A cover as it stands, small: real layers, drawn by the frame editor's own. */
export function ThemePicture({
  frame,
  layers,
}: {
  frame: BoardItem;
  layers: BoardItem[];
}) {
  return (
    <span
      aria-hidden
      className="theme-picture"
      inert
      style={{ aspectRatio: `${frame.width} / ${frame.height}` }}
    >
      <FrameSlide frame={frame} layers={layers} />
    </span>
  );
}
