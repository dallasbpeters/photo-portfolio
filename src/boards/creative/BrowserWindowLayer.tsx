import type { BoardItem } from "../../types";
import { currentImageUrl } from "../itemOutput";
import { pageHeight, windowParts } from "./browserWindow";
import { imageRadius } from "./imageRadius";

/**
 * A browser node on the artboard: its window bar, then the page's
 * screenshot under it from the top down (browserWindow.ts).
 */
export function BrowserWindowLayer({ item }: { item: BoardItem }) {
  const p = windowParts(item, item.width);
  const url = currentImageUrl(item);
  const radius = imageRadius(item);
  return (
    <div
      className="creative__window"
      style={{ borderRadius: radius > 0 ? radius : undefined }}
    >
      <svg
        aria-hidden="true"
        className="creative__window-bar"
        height={p.bar}
        viewBox={`0 0 ${item.width} ${p.bar}`}
        width={item.width}
      >
        <rect fill={p.colors.bar} height={p.bar} width={item.width} />
        <rect
          fill={p.colors.edge}
          height={1}
          width={item.width}
          y={p.bar - 1}
        />
        {p.lights.map((l) => (
          <circle cx={l.cx} cy={l.cy} fill={l.fill} key={l.fill} r={l.r} />
        ))}
        <rect
          fill={p.colors.field}
          height={p.field.h}
          rx={p.field.r}
          width={p.field.w}
          x={p.field.x}
          y={p.field.y}
        />
        {p.text.value ? (
          <text
            fill={p.colors.ink}
            fontFamily="system-ui, -apple-system, sans-serif"
            fontSize={p.text.size}
            textAnchor="middle"
            x={p.text.x}
            y={p.text.y}
          >
            {p.text.value}
          </text>
        ) : null}
      </svg>
      {url ? (
        <img
          alt=""
          className="creative__window-page"
          draggable={false}
          height={pageHeight(item)}
          src={url}
          width={item.width}
        />
      ) : null}
    </div>
  );
}
