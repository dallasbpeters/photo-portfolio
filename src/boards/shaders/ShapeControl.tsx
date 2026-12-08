import { useEffect, useState } from "react";
import { Input } from "../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { useKitSvgs } from "../brand/kitSvgs";
import { useBoardSvgs } from "../studio/boardSvgs";
import { kindOf, parseShape, SHAPE_KINDS, type Shape } from "./shapes";
import { sdfUrlForSvg } from "./svgSdf";

/**
 * What a shape effect draws inside: one of the library's shapes, or an SVG.
 *
 * An SVG is picked from the brand kit (its logos and components), from the
 * board, or given by its address. It is
 * checked here, when picked, so a file that can't become a shape says so
 * beside the field rather than leaving the effect quietly drawing a sphere.
 */

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

function KindSelect({
  label,
  onPick,
  value,
}: {
  label: string;
  onPick: (type: string) => void;
  value: string;
}) {
  const items = SHAPE_KINDS.map((k) => ({ label: k.label, value: k.type }));
  return (
    <div className="control--stacked">
      <span className="control__label">{label}</span>
      <Select
        items={items}
        onValueChange={(next) => {
          if (typeof next === "string") {
            onPick(next);
          }
        }}
        value={value}
      >
        <SelectTrigger
          aria-label={label}
          onPointerDown={stop}
          size="sm"
          tone="board"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent onPointerDown={stop}>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Whether the SVG at an address can be made into a shape, once checked. */
const useSvgCheck = (url: string) => {
  const [state, setState] = useState<{ error: string | null; url: string }>({
    error: null,
    url: "",
  });
  useEffect(() => {
    if (!url) {
      return;
    }
    let alive = true;
    sdfUrlForSvg(url)
      .then(() => alive && setState({ error: null, url }))
      .catch(
        (e: Error) =>
          alive && setState({ error: e.message || "Couldn't read it", url })
      );
    return () => {
      alive = false;
    };
  }, [url]);
  if (!url) {
    return { error: null, ready: false };
  }
  return state.url === url
    ? { error: state.error, ready: state.error === null }
    : { error: null, ready: false };
};

function SvgSource({
  onPick,
  url,
}: {
  onPick: (url: string) => void;
  url: string;
}) {
  // The kit's SVGs: its logos, and its components drawn as SVG (kitSvgs.ts).
  const logos = useKitSvgs();
  const [typed, setTyped] = useState(url);
  useEffect(() => setTyped(url), [url]);
  const check = useSvgCheck(url);
  // The brand's logos, then every SVG on the board (what the Studio made).
  const logoItems = logos.map((l) => ({ label: l.label, value: l.url }));
  // Uploaded ones (.svg) and ones drawn on the board (data: addresses).
  const boardItems = useBoardSvgs(logos.map((l) => l.url)).map((b) => ({
    label: b.label,
    value: b.url,
  }));
  return (
    <div className="control--stacked">
      {logoItems.length > 0 ? (
        <>
          <span className="control__label">From the brand kit</span>
          <Select
            items={logoItems}
            onValueChange={(next) => {
              if (typeof next === "string") {
                onPick(next);
              }
            }}
            value={logoItems.some((l) => l.value === url) ? url : ""}
          >
            <SelectTrigger
              aria-label="From the brand kit"
              onPointerDown={stop}
              size="sm"
              tone="board"
            >
              <SelectValue placeholder="A logo or component" />
            </SelectTrigger>
            <SelectContent onPointerDown={stop}>
              {logoItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      ) : null}
      {boardItems.length > 0 ? (
        <>
          <span className="control__label">An SVG on the board</span>
          <Select
            items={boardItems}
            onValueChange={(next) => {
              if (typeof next === "string") {
                onPick(next);
              }
            }}
            value={boardItems.some((b) => b.value === url) ? url : ""}
          >
            <SelectTrigger
              aria-label="An SVG on the board"
              onPointerDown={stop}
              size="sm"
              tone="board"
            >
              <SelectValue placeholder="Pick an SVG" />
            </SelectTrigger>
            <SelectContent onPointerDown={stop}>
              {boardItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      ) : null}
      <span className="control__label">SVG address</span>
      <Input
        aria-label="SVG address"
        onBlur={() => typed.trim() !== url && onPick(typed.trim())}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onPick(typed.trim());
          }
        }}
        onPointerDown={stop}
        placeholder="https://…/logo.svg"
        size="sm"
        tone="board"
        value={typed}
      />
      <span className="control__label" role="status">
        {check.error ?? (check.ready ? "Shape made from this SVG" : "")}
        {url && !check.ready && !check.error ? "Reading the SVG…" : ""}
      </span>
    </div>
  );
}

export function ShapeControl({
  current,
  label,
  onChange,
}: {
  current: unknown;
  label: string;
  onChange: (value: string) => void;
}) {
  const shape: Shape = parseShape(current) ?? {
    radius: 0.35,
    type: "sphere3D",
  };
  const kind = kindOf(shape.type);
  const svgUrl = typeof shape.svgUrl === "string" ? shape.svgUrl : "";
  const put = (next: Shape) => onChange(JSON.stringify(next));
  return (
    <>
      <KindSelect
        label={label}
        onPick={(type) => {
          const picked = kindOf(type);
          put({
            ...picked?.config,
            // The SVG stays picked when moving between flat and solid.
            ...(picked?.svg && svgUrl ? { svgUrl } : {}),
            type,
          });
        }}
        value={kind ? shape.type : "sphere3D"}
      />
      {kind?.svg ? (
        <SvgSource
          onPick={(url) => put({ ...shape, svgUrl: url })}
          url={svgUrl}
        />
      ) : null}
    </>
  );
}
