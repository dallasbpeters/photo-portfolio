import { X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useId } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { sanitizeKitDoc } from "../../../config/brandKit.js";
import { cleanProps } from "../../../config/canvasComponentProps.js";
import { nodePortsOf } from "../../../config/componentNodes.js";
import {
  NODE_SHADOWS,
  type NodeShadow,
  type NodeStyle,
  nodeStyleVars,
} from "../../../config/nodeStyle.js";
import {
  paletteIds,
  paletteProperties,
  parsePaletteToken,
} from "../../../config/paletteBinding.js";
import {
  type BrandComponent,
  instanceOf,
  newInstance,
} from "../../boards/components/model";
import { nodeStarter } from "../../boards/components/nodeStarters";
import { KitNodeView } from "../../boards/components/slots/KitNodeView";
import { OpNodeView } from "../../boards/nodes/OpNodeView";
import { PortHandles } from "../../boards/PortHandles";
import type { BoardItem } from "../../types";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { BLANK_ITEM } from "./boardEditor/placement";
import { KitNodeList } from "./KitNodeList";
import { ConceptColorField } from "./ReviewConceptBrand";
import "../../boards/BoardItemView.css";
import "../../boards/itemBodies.css";
import "./KitNodeStyle.css";

/**
 * The brand kit's node style (config/nodeStyle.ts): how every node on its
 * boards is drawn. Settings on the left, two real nodes on the right — the
 * same components the board renders, wired by type — so what is set here is
 * exactly what a board shows.
 */

type SetDoc = (fn: (doc: BrandKitDoc) => BrandKitDoc) => void;

const DEFAULT = "default";
const SHADOW_LABELS: Record<NodeShadow, string> = {
  deep: "Deep",
  lifted: "Lifted",
  none: "None",
  soft: "Soft",
};
const WEIGHTS = [400, 500, 600, 700, 800];

const sample = (over: Partial<BoardItem>): BoardItem => ({
  ...BLANK_ITEM,
  height: 230,
  id: "sample",
  kind: "op",
  runState: "idle",
  width: 260,
  x: 0,
  y: 0,
  z: 1,
  ...over,
});

const PROMPT = sample({
  config: { text: "A red kite over a harbour at dusk" },
  height: 170,
  id: "sample-prompt",
  nodeType: "prompt",
  width: 220,
});
const GENERATE = sample({ id: "sample-generate", nodeType: "generate" });

const HANDLERS = {
  canDropOn: () => false,
  isDragging: false,
  onPortDown: () => undefined,
  onPortEnter: () => undefined,
  onPortLeave: () => undefined,
};

function SampleNode({ item }: { item: BoardItem }) {
  return (
    <div
      className="board-item board-item--fixed board-item--node kit-node-style__node"
      style={{ height: item.height, width: item.width }}
    >
      <OpNodeView
        hasWiredPrompt={false}
        item={item}
        onConfigChange={() => undefined}
        onRun={() => undefined}
        readOnly={false}
      />
      <PortHandles handlers={HANDLERS} item={item} scale={1} />
    </div>
  );
}

const NOTE_SAMPLE = (() => {
  const draft = nodeStarter("note", sanitizeKitDoc({}));
  const component: BrandComponent = {
    ...draft,
    id: "sample-note",
    kitId: "sample",
    props: cleanProps(draft.props),
    updatedAt: "0",
  };
  const item = {
    ...newInstance(component, { x: 0, y: 0 }, []),
    config: {
      component: component.id,
      ports: nodePortsOf(component),
      props: { text: "Pick up film on the way" },
    },
    height: 150,
    id: "sample-note-item",
    width: 220,
  };
  return { component, item };
})();

/** A Note node, to show the kit's Note, Image and Drawing follow it too. */
function SampleKitNode() {
  const { component, item } = NOTE_SAMPLE;
  const instance = instanceOf(item);
  return instance ? (
    <div
      className="board-item board-item--fixed board-item--node kit-node-style__node"
      style={{ height: item.height, width: item.width }}
    >
      <KitNodeView component={component} instance={instance} item={item} />
      <PortHandles handlers={HANDLERS} item={item} scale={1} />
    </div>
  ) : null;
}

/** One labelled setting: the name on the left, the control on the right. */
function Row({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="kit-node-style__row">
      <span className="kit-node-style__label">{label}</span>
      <div className="kit-node-style__control">{children}</div>
    </div>
  );
}

export function KitNodeStyle({
  doc,
  effective,
  kitId,
  setDoc,
}: {
  doc: BrandKitDoc;
  kitId: string;
  /** The kit as it resolves: its palette and faces, for the choices. */
  effective: BrandKitDoc;
  setDoc: SetDoc;
}) {
  const uppercaseId = useId();
  const style: NodeStyle = doc.nodeStyle ?? {};
  const set = <K extends keyof NodeStyle>(key: K, value: NodeStyle[K]) =>
    setDoc((d) => {
      const next: NodeStyle = { ...(d.nodeStyle ?? {}), [key]: value };
      if (value === undefined) {
        delete next[key];
      }
      return { ...d, nodeStyle: Object.keys(next).length > 0 ? next : null };
    });
  const faces = effective.typefaces.filter((f) => f.ref);
  // A color linked to the palette reads as the palette color's name.
  const ids = paletteIds(effective.palette);
  const colorName = (value: string) => {
    const link = parsePaletteToken(value);
    const at = link ? ids.indexOf(link[1] ?? "") : -1;
    return at >= 0 ? effective.palette[at]?.name || link?.[2] : value;
  };

  const color = (key: keyof NodeStyle, label: string) => (
    <Row label={label}>
      <ConceptColorField
        ariaLabel={`Node ${label.toLowerCase()}`}
        brandDoc={effective}
        label=""
        onChange={(v) => set(key, v as never)}
        value={(style[key] as string | undefined) ?? "#ffffff"}
      />
      {style[key] ? (
        <>
          <span className="kit-node-style__value">
            {colorName(style[key] as string)}
          </span>
          <Button
            aria-label={`Reset ${label.toLowerCase()} to the board's own`}
            onClick={() => set(key, undefined)}
            size="icon-xs"
            title="Back to the board's own"
            type="button"
            variant="ghost"
          >
            <X aria-hidden />
          </Button>
        </>
      ) : (
        <span className="kit-node-style__unset">Board's own</span>
      )}
    </Row>
  );

  const number = (
    key: keyof NodeStyle,
    label: string,
    range: { max: number; min: number }
  ) => (
    <Row label={label}>
      <div className="kit-node-style__number">
        <Input
          aria-label={label}
          max={range.max}
          min={range.min}
          onChange={(e) =>
            set(
              key,
              (e.target.value === ""
                ? undefined
                : Number(e.target.value)) as never
            )
          }
          placeholder="Default"
          size="sm"
          type="number"
          value={(style[key] as number | undefined) ?? ""}
        />
      </div>
      <span className="kit-node-style__unit">px</span>
    </Row>
  );

  const choice = (
    key: keyof NodeStyle,
    label: string,
    options: { label: string; value: string }[]
  ) => {
    const items = [{ label: "Default", value: DEFAULT }, ...options];
    const current = style[key];
    return (
      <Row label={label}>
        <div className="kit-node-style__select">
          <Select
            items={items}
            onValueChange={(v) => {
              const picked = options.find((o) => o.value === v);
              let value: unknown;
              if (picked) {
                value =
                  key === "titleWeight" ? Number(picked.value) : picked.value;
              }
              set(key, value as never);
            }}
            value={current === undefined ? DEFAULT : String(current)}
          >
            <SelectTrigger aria-label={label} size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Row>
    );
  };

  const fontOptions = faces.map((f) => ({
    label: f.name,
    value: f.ref as string,
  }));

  return (
    <div className="kit-node-style">
      <div className="kit-node-style__layout">
        <div className="kit-node-style__settings">
          <KitNodeList brandDoc={effective} kitId={kitId} />
          <section className="kit-node-style__group">
            <h4 className="kit-node-style__heading">Surface</h4>
            {color("background", "Background")}
            {color("ink", "Text")}
            {color("border", "Outline")}
            {number("borderWidth", "Outline width", { max: 8, min: 0 })}
            {number("radius", "Corners", { max: 40, min: 0 })}
            {choice(
              "shadow",
              "Shadow",
              NODE_SHADOWS.map((s) => ({ label: SHADOW_LABELS[s], value: s }))
            )}
          </section>
          <section className="kit-node-style__group">
            <h4 className="kit-node-style__heading">Title bar</h4>
            {color("headerBackground", "Background")}
            {color("headerInk", "Text")}
            {choice("titleFont", "Font", fontOptions)}
            {number("titleSize", "Size", { max: 28, min: 9 })}
            {number("headerPadding", "Padding", { max: 48, min: 0 })}
            {choice(
              "titleWeight",
              "Weight",
              WEIGHTS.map((w) => ({ label: String(w), value: String(w) }))
            )}
            <Row label="Capitals">
              <label className="kit-node-style__check" htmlFor={uppercaseId}>
                <Checkbox
                  checked={style.titleUppercase !== false}
                  id={uppercaseId}
                  onChange={(e) =>
                    set("titleUppercase", e.currentTarget.checked)
                  }
                />
                Uppercase title
              </label>
            </Row>
          </section>
          <section className="kit-node-style__group">
            <h4 className="kit-node-style__heading">Body</h4>
            {choice("bodyFont", "Font", fontOptions)}
            {number("bodySize", "Size", { max: 24, min: 9 })}
            {number("bodyPadding", "Padding", { max: 48, min: 0 })}
          </section>
          <section className="kit-node-style__group">
            <h4 className="kit-node-style__heading">Handles</h4>
            {color("handle", "All handles")}
            {color("handleImage", "Picture")}
            {color("handleText", "Text")}
            {color("handleVideo", "Video")}
            {number("handleSize", "Size", { max: 24, min: 6 })}
          </section>
          {doc.nodeStyle ? (
            <div className="kit-node-style__reset">
              <Button
                onClick={() => setDoc((d) => ({ ...d, nodeStyle: null }))}
                size="xs"
                type="button"
                variant="ghost"
              >
                Back to the board's own look
              </Button>
            </div>
          ) : null}
        </div>
        <div
          className="kit-node-style__stage"
          data-surface="board"
          style={
            {
              ...paletteProperties(effective.palette),
              ...nodeStyleVars(doc.nodeStyle),
            } as CSSProperties
          }
        >
          <SampleNode item={PROMPT} />
          <SampleNode item={GENERATE} />
          <SampleKitNode />
        </div>
      </div>
    </div>
  );
}
