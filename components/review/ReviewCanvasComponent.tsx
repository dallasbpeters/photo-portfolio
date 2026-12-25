import { type CSSProperties, useEffect, useMemo, useRef } from "react";
import { InstanceLayers } from "../../boards/components/InstanceView";
import {
  type BrandComponent,
  newInstance,
} from "../../boards/components/model";
import { observeCanvasArtwork } from "./observeCanvasArtwork";
import "./ReviewCanvasComponent.css";

/** A review carries the component's layers, so visitors need no kit access. */
export function ReviewCanvasComponent({
  component,
  size,
}: {
  component: BrandComponent;
  size?: { width: number; height: number };
}) {
  const container = useRef<HTMLDivElement>(null);
  const width = size?.width ?? component.width;
  const height = size?.height ?? component.height;
  const item = useMemo(
    () => newInstance(component, { x: 0, y: 0 }, []),
    [component]
  );
  useEffect(() => {
    const node = container.current;
    if (node) {
      return observeCanvasArtwork(node);
    }
  }, []);
  const scale = width / component.width;
  return (
    <div
      className="review-canvas-component"
      data-artwork-height={component.height}
      data-artwork-width={component.width}
      ref={container}
      style={
        {
          "--artwork-max": `${size?.width ?? component.width}px`,
        } as CSSProperties
      }
    >
      <div
        style={{
          aspectRatio: `${width} / ${height}`,
          position: "relative",
          width: "100%",
        }}
      >
        <div
          className="review-canvas-component__layers"
          style={{
            height: component.height,
            transform: `scale(var(--artwork-scale-x, ${scale}), var(--artwork-scale-y, ${height / component.height}))`,
            width: component.width,
          }}
        >
          <InstanceLayers component={component} item={item} />
        </div>
      </div>
    </div>
  );
}
