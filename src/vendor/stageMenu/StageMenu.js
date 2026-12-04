// The Stage Menu, taken apart (README.md): the parts: header bar, logo, Menu button, and the layers (sheet stack, panel, links, footer links, Close).
// Plain JavaScript kept as it was written; lint skips src/vendor.
import {
  jsx as _jsx,
  jsxs as _jsxs,
  Fragment as _Fragment,
} from "react/jsx-runtime";
import * as React from "react";
import { createPortal, flushSync } from "react-dom";
import {
  D,
  GLASS_DARK,
  GLASS_LIGHT,
  clamp,
  fontCss,
  hasLink,
  inkOn,
  luminance,
  num,
  pad4,
  pinOf,
  samePage,
  sectionInView,
  tintOf,
  toneBehind,
} from "./helpers.js";
import { StageEngine, useIsoLayoutEffect } from "./engine.js";

/**
 * A slot: any page components, laid out the slot's way. The builder hands
 * React nodes; the published page hands the same slot as markup.
 */
function SlotBox({ value, className, style, item }) {
  if (value === undefined || value === null || value === "") return null;
  const isHtml = typeof value === "string";
  if (!isHtml && !React.isValidElement(value)) return null;
  return /*#__PURE__*/ _jsx("div", {
    className: "stm-slot " + className,
    "data-stm-item": item,
    style,
    dangerouslySetInnerHTML: isHtml ? { __html: value } : undefined,
    children: isHtml ? undefined : value,
  });
}

function LinesIcon({ color }) {
  return /*#__PURE__*/ _jsxs("svg", {
    width: "24",
    height: "24",
    viewBox: "0 0 24 24",
    fill: "none",
    "aria-hidden": "true",
    style: { display: "block" },
    children: [
      /*#__PURE__*/ _jsx("line", {
        className: "stm-l1",
        x1: "5",
        y1: "8.5",
        x2: "19",
        y2: "8.5",
        stroke: color,
        strokeWidth: "1.8",
        strokeLinecap: "round",
      }),
      /*#__PURE__*/ _jsx("line", {
        className: "stm-l2",
        x1: "5",
        y1: "15.5",
        x2: "19",
        y2: "15.5",
        stroke: color,
        strokeWidth: "1.8",
        strokeLinecap: "round",
      }),
    ],
  });
} // ---------------------------------------------------------------- component
/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight auto
 * @framerIntrinsicWidth 1200
 * @framerDisableUnlink
 */ export default function StageMenu(rawProps) {
  const props = {
    ...D,
    ...rawProps,
    logo: { ...D.logo, ...(rawProps.logo || {}) },
    button: { ...D.button, ...(rawProps.button || {}) },
    header: { ...D.header, ...(rawProps.header || {}) },
    menu: { ...D.menu, ...(rawProps.menu || {}) },
    page: { ...D.page, ...(rawProps.page || {}) },
    spines: { ...D.spines, ...(rawProps.spines || {}) },
    motion: { ...D.motion, ...(rawProps.motion || {}) },
    sections: { ...D.sections, ...(rawProps.sections || {}) },
    links: Array.isArray(rawProps.links) ? rawProps.links : D.links,
    footerLinks: Array.isArray(rawProps.footerLinks)
      ? rawProps.footerLinks
      : D.footerLinks,
  };
  const { style } = rawProps;
  const slots = rawProps.slots && typeof rawProps.slots === "object" ? rawProps.slots : {};
  // Drawn still (the builder's canvas): the bar only, no menu layers.
  const isStatic = rawProps.isStatic === true;
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const dialogId = "stm-dialog-" + uid;
  const propsRef = React.useRef(props);
  propsRef.current = props;
  const [mounted, setMounted] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  /** link of the section in view when the menu opened (-1: none) */ const [
    active,
    setActive,
  ] = React.useState(-1); // header glass: scrolled + the tone behind the bar; while open, the card's target spot overrides both (virt)
  const [scrolled, setScrolled] = React.useState(false);
  const [tone, setTone] = React.useState("light");
  const [virt, setVirt] = React.useState(null);
  const readHeader = React.useRef(() => {});
  const pinRef = React.useRef(null);
  const rootRef = React.useRef(null);
  const wantOpen = React.useRef(false);
  const triggerRef = React.useRef(null);
  const engineRef = React.useRef(null);
  const engine = React.useMemo(() => {
    if (typeof window === "undefined") return null;
    const e = new StageEngine(
      () => propsRef.current,
      () => {
        wantOpen.current = false; // unmount the layers in the same frame the page is restored (no dark frame, no stale "mounted" gap);
        // the header reads the landed spot in the same commit, so nothing changes after landing
        flushSync(() => {
          setMounted(false);
          setExpanded(false);
        }); // read the header once the stage layers are gone (still before the next paint); the landed state
        // replaces the card's state in one commit, so no transition starts from an in-between value
        flushSync(() => {
          readHeader.current();
          setVirt(null);
        });
        const t = triggerRef.current;
        if (t) t.focus({ preventScroll: true });
      },
    );
    e.onClosing = () => {
      wantOpen.current = false;
      setExpanded(false);
    };
    e.onGlass = (v) => setVirt(v);
    return e;
  }, []);
  engineRef.current = engine;
  React.useEffect(() => {
    return () => {
      if (engineRef.current) engineRef.current.destroy();
    };
  }, []); // the portal exists only while the menu is open or animating
  useIsoLayoutEffect(() => {
    const e = engineRef.current;
    if (!e || !mounted || isStatic) return;
    e.els.trigger = triggerRef.current;
    if (wantOpen.current) e.open();
  }, [mounted, isStatic]); // live control changes while open
  useIsoLayoutEffect(() => {
    const e = engineRef.current;
    if (!e || !e.prepared) return;
    e.cacheItems();
    e.measure();
    e.tune();
    e.frame();
  }); // header glass: on once the window has scrolled and the bar is pinned (never in the static canvas render)
  const glassMode = props.header.glass || "Auto";
  const glassOn = !isStatic && glassMode !== "Off";
  React.useEffect(() => {
    const root = rootRef.current;
    if (!glassOn || !root) {
      readHeader.current = () => {};
      setScrolled(false);
      return;
    }
    let raf = 0;
    const read = () => {
      raf = 0; // while the menu is open the window is locked: the engine drives the header (virt)
      const e = engineRef.current;
      if (e && e.prepared) return;
      const r = root.getBoundingClientRect(); // a bar that scrolls away with the page never turns into glass
      const on =
        !!pinRef.current && r.top >= -1 && r.bottom > 0 && window.scrollY > 8;
      setScrolled(on);
      if (
        on &&
        propsRef.current.header.glass !== "Light" &&
        propsRef.current.header.glass !== "Dark"
      ) {
        const t = toneBehind(root);
        if (t) setTone(t);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    const onResize = () => {
      pinRef.current = pinOf(root);
      onScroll();
    };
    pinRef.current = pinOf(root);
    readHeader.current = read;
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      readHeader.current = () => {};
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [glassOn]);
  const openMenu = React.useCallback(() => {
    const e = engineRef.current;
    if (!e || isStatic) return; // read before the page turns into the card (a turn-around mid-close keeps the last value)
    if (!e.prepared)
      setActive(
        propsRef.current.sections.active === false
          ? -1
          : sectionInView(propsRef.current.links),
      );
    wantOpen.current = true;
    setExpanded(true);
    if (!mounted) setMounted(true);
    else e.open();
  }, [mounted, isStatic]);
  const closeMenu = React.useCallback(() => {
    const e = engineRef.current;
    wantOpen.current = false;
    setExpanded(false);
    if (e) e.close();
  }, []);
  const onLink = React.useCallback(
    (ev, href, newTab, index = -1) => {
      const e = engineRef.current;
      const p = propsRef.current;
      if (!hasLink(href)) {
        ev.preventDefault();
        return;
      }
      if (newTab) {
        if (p.menu.closeOnClick) closeMenu();
        return;
      }
      const same = samePage(href);
      if (same && same.hash) {
        ev.preventDefault(); // a footer link to a menu section uses that section's preview too
        if (index < 0)
          index = p.links.findIndex((l) => {
            const s = hasLink(l.link) ? samePage(l.link) : null;
            return !!s && s.hash === same.hash;
          }); // a previewed section: the card carries it home; otherwise scroll there once the page is back
        if (e && !e.commit(index)) e.pendingHash = same;
        closeMenu();
        return;
      }
      if (same) {
        ev.preventDefault();
        closeMenu();
        return;
      }
      if (p.menu.closeOnClick) wantOpen.current = false;
    },
    [closeMenu],
  ); // ---------------------------------------------------------- header (always rendered, static-safe)
  const hp = pad4(props.header.padding, [20, 32, 20, 32]);
  const headerFont = fontCss(props.header.font, 17, 600);
  const smallFont = fontCss(props.menu.smallFont, 13, 500); // glass state shown now: while the menu is open the card's target spot decides (virt), else the real scroll
  const pinned = !!pinRef.current;
  const glassy = glassOn && (virt && pinned ? virt.y > 8 : scrolled);
  const glassTone =
    glassMode === "Light"
      ? "light"
      : glassMode === "Dark"
        ? "dark"
        : (virt && virt.tone) || tone;
  const glass = glassTone === "dark" ? GLASS_DARK : GLASS_LIGHT; // on glass, inks keep their color unless they would vanish into it
  const logoColor = glassy
    ? inkOn(props.header.color || D.header.color, glassTone)
    : props.header.color;
  let btnFill = props.button.fill || "#111214";
  let btnColor = props.button.color || "#F5F5F7";
  if (
    glassy &&
    ((glassTone === "dark" && luminance(btnFill) < 0.25) ||
      (glassTone === "light" && luminance(btnFill) > 0.75))
  ) {
    [btnFill, btnColor] = [btnColor, btnFill];
  }
  const showLabel =
    props.button.showLabel !== false && !!(props.button.label || "").trim();
  const logo = props.logo;
  const logoType = logo.type || "Text";
  const logoInner =
    logoType === "Image" && logo.image && logo.image.src
      ? /*#__PURE__*/ _jsx("img", {
          src: logo.image.src,
          srcSet: logo.image.srcSet,
          alt: logo.image.alt || logo.text || "",
          style: {
            display: "block",
            height: clamp(num(logo.height, 28), 8, 120),
            width: "auto",
          },
          draggable: false,
        })
      : logoType === "None"
        ? null
        : /*#__PURE__*/ _jsx("span", {
            className: "stm-logo-text",
            style: { ...headerFont, color: logoColor, whiteSpace: "nowrap" },
            children: logo.text || "Studio",
          });
  const focusRing = props.focusRing || D.focusRing;
  const css = `
.stm-root, .stm-root * , .stm-layer, .stm-layer * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.stm-root { background-color: var(--stm-h-fill); transition: background-color 320ms cubic-bezier(.2,.8,.2,1), box-shadow 320ms cubic-bezier(.2,.8,.2,1), -webkit-backdrop-filter 320ms cubic-bezier(.2,.8,.2,1), backdrop-filter 320ms cubic-bezier(.2,.8,.2,1); }
.stm-root[data-scrolled="1"] { background-color: var(--stm-h-glass); -webkit-backdrop-filter: saturate(1.8) blur(20px); backdrop-filter: saturate(1.8) blur(20px); box-shadow: 0 1px 0 0 var(--stm-h-line); }
.stm-logo-text, .stm-btn.stm-trigger, .stm-trigger span { transition: color 320ms cubic-bezier(.2,.8,.2,1), background-color 320ms cubic-bezier(.2,.8,.2,1), transform 160ms ease, box-shadow 160ms ease; }
.stm-btn { appearance: none; border: 0; margin: 0; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; height: 44px; border-radius: 999px; font: inherit; user-select: none; -webkit-user-select: none; transition: transform 160ms ease, box-shadow 160ms ease, background-color 200ms ease; }
.stm-btn:active { transform: scale(0.97); }
.stm-btn:focus { outline: none; }
.stm-btn:focus-visible { box-shadow: 0 0 0 2px ${focusRing}; }
.stm-btn .stm-l1, .stm-btn .stm-l2 { transition: transform 460ms cubic-bezier(.22,1,.36,1), stroke 320ms cubic-bezier(.2,.8,.2,1); transform-box: fill-box; transform-origin: left center; }
@media (hover: hover) {
  .stm-trigger:hover .stm-l2, .stm-trigger[data-stm-hover] .stm-l2 { transform: scaleX(0.55); }
  .stm-trigger:hover, .stm-trigger[data-stm-hover] { box-shadow: inset 0 0 0 999px rgba(255, 255, 255, 0.07); }
  .stm-trigger:hover:focus-visible { box-shadow: 0 0 0 2px ${focusRing}, inset 0 0 0 999px rgba(255, 255, 255, 0.07); }
}
.stm-logo { text-decoration: none; display: inline-flex; align-items: center; min-height: 44px; border-radius: 10px; outline: none; }
.stm-logo:focus-visible { outline: 2px solid ${focusRing}; outline-offset: 4px; }
.stm-dialog { outline: none; }
.stm-start, .stm-end { display: flex; align-items: center; gap: 16px; min-width: 0; }
.stm-end { margin-left: auto; }
.stm-slot { min-width: 0; pointer-events: auto; }
.stm-slot-start, .stm-slot-end { max-height: 64px; overflow: hidden; }
.stm-slot-panelTop { margin-top: var(--stm-head-h, 44px); flex: none; }
.stm-slot-panelBottom { margin-top: 24px; flex: none; }
@media (max-width: 640px) { .stm-slot-start, .stm-slot-end { display: none; } }
.stm-close { color: var(--stm-close-ink); background-color: var(--stm-close-bg); box-shadow: var(--stm-close-ring, none); transition: background-color 440ms cubic-bezier(.22,1,.36,1), color 440ms cubic-bezier(.22,1,.36,1), box-shadow 440ms cubic-bezier(.22,1,.36,1), transform 160ms ease; }
.stm-close[data-swap="menu"][data-swapping] { background-color: var(--stm-trig-bg); color: var(--stm-trig-ink); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.09); }
.stm-swap { display: inline-grid; justify-items: start; align-items: center; height: 24px; overflow: hidden; width: var(--stm-w-close, auto); transition: width 440ms cubic-bezier(.22,1,.36,1); -webkit-mask-image: linear-gradient(180deg, transparent, #000 16%, #000 84%, transparent); mask-image: linear-gradient(180deg, transparent, #000 16%, #000 84%, transparent); }
.stm-swap > span { grid-area: 1 / 1; white-space: nowrap; transition: transform 440ms cubic-bezier(.22,1,.36,1), opacity 300ms cubic-bezier(.2,.8,.2,1), filter 440ms cubic-bezier(.22,1,.36,1); }
.stm-close[data-swap="close"] .stm-sw-menu { transform: translateY(-115%); opacity: 0; filter: blur(2px); }
.stm-close[data-swap="menu"] .stm-sw-close { transform: translateY(115%); opacity: 0; filter: blur(2px); }
.stm-close[data-swap="menu"] .stm-swap { width: var(--stm-w-menu, auto); }
@media (hover: hover) {
  .stm-close:hover { background-color: var(--stm-close-bg-h); }
  .stm-close[data-swap="menu"][data-swapping]:hover { background-color: var(--stm-trig-bg); box-shadow: inset 0 0 0 999px rgba(255, 255, 255, 0.07), inset 0 0 0 1px rgba(255, 255, 255, 0.09); }
}
.stm-close:focus-visible { box-shadow: 0 0 0 2px ${focusRing}; }
.stm-list[data-cols="2"] { display: grid; grid-auto-flow: column; grid-template-rows: repeat(var(--stm-rows, 4), auto); column-gap: 32px; }
.stm-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: calc(var(--stm-size, 56px) * 0.08); }
.stm-list > li { display: block; }
.stm-link { position: relative; display: inline-flex; align-items: center; gap: 0.32em; text-decoration: none; font-size: var(--stm-size, 56px) !important; border-radius: 12px; outline: none; transition: opacity 220ms ease, color 220ms ease; cursor: pointer; }
.stm-link[aria-disabled="true"] { cursor: default; }
.stm-link:focus-visible { outline: 2px solid ${focusRing}; outline-offset: 0.12em; }
.stm-dim > li > .stm-link { opacity: 0.38; }
.stm-dim > li.is-hot > .stm-link { opacity: 1; }
.stm-cur { width: 0.16em; height: 0.16em; border-radius: 50%; flex: none; }
.stm-list[data-hang="1"] .stm-cur { position: absolute; right: 100%; top: 50%; width: 0.13em; height: 0.13em; margin: -0.065em min(0.26em, calc((var(--stm-pl, 56px) - 0.13em) / 2)) 0 0; pointer-events: none; }
.stm-foot a, .stm-foot span { display: inline-block; padding: 8px 0; text-decoration: none; outline: none; border-radius: 6px; transition: color 180ms ease; }
.stm-foot a:focus-visible { outline: 2px solid ${focusRing}; outline-offset: 4px; }
.stm-foot a { position: relative; }
.stm-foot a::after { content: ""; position: absolute; left: -10px; right: -10px; top: 50%; height: max(100%, 44px); transform: translateY(-50%); }
.stm-spine { position: fixed; top: 0; will-change: transform; cursor: default; }
.stm-spine[data-linked] { cursor: pointer; }
.stm-spine-label { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; justify-content: center; writing-mode: vertical-rl; transform: rotate(180deg); white-space: nowrap; overflow: hidden; opacity: 0; pointer-events: none; font-weight: 600; }
@media (prefers-reduced-motion: reduce) { .stm-root, .stm-btn, .stm-link, .stm-btn .stm-l1, .stm-btn .stm-l2, .stm-swap, .stm-swap > span { transition: none !important; } }
@media (prefers-reduced-transparency: reduce) { .stm-root[data-scrolled="1"] { -webkit-backdrop-filter: none; backdrop-filter: none; background-color: var(--stm-h-solid); } }
@media (prefers-contrast: more) { .stm-dim > li > .stm-link { opacity: 0.62; } }
@media (forced-colors: active) { .stm-btn { border: 1px solid ButtonText; } .stm-link:focus-visible, .stm-btn:focus-visible { outline: 2px solid Highlight; } .stm-cur { background: CanvasText !important; } }
`;
  const triggerContent = /*#__PURE__*/ _jsxs(_Fragment, {
    children: [
      showLabel
        ? /*#__PURE__*/ _jsx("span", {
            style: {
              ...smallFont,
              fontSize: 14,
              color: btnColor,
              lineHeight: "1em",
              letterSpacing: "-0.005em",
            },
            children: props.button.label,
          })
        : null,
      /*#__PURE__*/ _jsx(LinesIcon, { color: btnColor }),
    ],
  }); // the menu links also live in the server HTML (hidden), so search engines see the site navigation
  const crawl = props.links.filter(
    (l) => hasLink(l.link) && (l.label || "").trim(),
  );
  const header = /*#__PURE__*/ _jsxs("div", {
    className: "stm-root",
    style: {
      ...style,
      position: style && style.position ? style.position : "relative",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 16,
      padding: `${hp[0]}px ${hp[1]}px ${hp[2]}px ${hp[3]}px`,
      ["--stm-h-fill"]: props.header.fill || "rgba(0, 0, 0, 0)",
      ["--stm-h-glass"]: glass.fill,
      ["--stm-h-line"]: glass.line,
      ["--stm-h-solid"]: glass.solid,
      width: style && style.width !== undefined ? style.width : "100%",
    },
    ref: rootRef,
    "data-scrolled": glassy ? "1" : undefined,
    children: [
      /*#__PURE__*/ _jsx("style", { dangerouslySetInnerHTML: { __html: css } }),
      /*#__PURE__*/ _jsxs("div", {
        className: "stm-start",
        children: [
      logoType === "None"
        ? null
        : hasLink(logo.link)
          ? /*#__PURE__*/ _jsx("a", {
              className: "stm-logo",
              href: logo.link,
              target: logo.newTab ? "_blank" : undefined,
              rel: logo.newTab ? "noopener noreferrer" : undefined,
              children: logoInner,
            })
          : /*#__PURE__*/ _jsx("span", {
              className: "stm-logo",
              children: logoInner,
            }),
          /*#__PURE__*/ _jsx(SlotBox, { value: slots.start, className: "stm-slot-start" }),
        ],
      }),
      /*#__PURE__*/ _jsxs("div", {
        className: "stm-end",
        children: [
          /*#__PURE__*/ _jsx(SlotBox, { value: slots.end, className: "stm-slot-end" }),
      /*#__PURE__*/ _jsx("button", {
        ref: triggerRef,
        type: "button",
        className: "stm-btn stm-trigger",
        "aria-expanded": expanded,
        "aria-controls": mounted ? dialogId : undefined,
        "aria-haspopup": "dialog",
        "aria-label": showLabel ? undefined : props.button.label || "Menu",
        onClick: () => (expanded ? closeMenu() : openMenu()),
        style: {
          backgroundColor: btnFill,
          padding: showLabel ? "0 14px 0 18px" : 0,
          width: showLabel ? undefined : 44,
          justifyContent: "center",
        },
        children: triggerContent,
      }),
        ],
      }),
      crawl.length
        ? /*#__PURE__*/ _jsx("nav", {
            hidden: true,
            "aria-label": (props.menu.title || "").trim() || "Menu",
            style: { display: "none" },
            children: crawl.map((l, i) =>
              /*#__PURE__*/ _jsx(
                "a",
                { href: l.link, tabIndex: -1, children: l.label },
                i,
              ),
            ),
          })
        : null,
      mounted && !isStatic && engine && typeof document !== "undefined"
        ? /*#__PURE__*/ createPortal(
            /*#__PURE__*/ _jsx(StageLayers, {
              props: props,
              slots: slots,
              engine: engine,
              dialogId: dialogId,
              onClose: closeMenu,
              onOpen: openMenu,
              onLink: onLink,
              active: active,
            }),
            document.body,
          )
        : null,
    ],
  });
  return header;
} // ---------------------------------------------------------------- layers (portal)
function StageLayers({
  props,
  slots,
  engine,
  dialogId,
  onClose,
  onOpen,
  onLink,
  active,
}) {
  const m = props.menu;
  const links = props.links;
  const footer = props.footerLinks.filter((f) => (f.label || "").trim());
  const linkFont = fontCss(m.font, 56, 500);
  const smallFont = fontCss(m.smallFont, 13, 500);
  const pad = pad4(m.padding, [40, 56, 40, 56]);
  const stage = m.stage || D.menu.stage;
  const color = m.color || D.menu.color;
  const muted = m.muted || D.menu.muted; // Subtle: the dark material of the stage, lifted a little; Solid: the v2 look (text-colored pill)
  const solid = props.button.closeStyle === "Solid";
  const closeFill = solid
    ? color
    : `color-mix(in srgb, ${color} 11%, ${stage})`;
  const closeFillHover = solid
    ? color
    : `color-mix(in srgb, ${color} 17%, ${stage})`;
  const closeColor = solid ? stage : color;
  const side = m.side === "Left" ? -1 : 1;
  const crease = `${side * 2}px 0px 4px -1px rgba(0, 0, 0, 0.28)`;
  const showLabel =
    props.button.showLabel !== false &&
    !!(props.button.closeLabel || "").trim(); // the header's Menu shows a word too: Close carries it for the roll-over
  const menuLabel =
    props.button.showLabel !== false && !!(props.button.label || "").trim();
  const labelStyle = {
    ...smallFont,
    fontSize: 14,
    color: "inherit",
    lineHeight: "1em",
    letterSpacing: "-0.005em",
  };
  const els = engine.els;
  let order = 0; // keep wheel and touch gestures away from smooth-scroll libraries on the window
  const stop = (e) => e.stopPropagation();
  return /*#__PURE__*/ _jsxs(_Fragment, {
    children: [
      /*#__PURE__*/ _jsxs("div", {
        ref: (el) => {
          els.back = el;
        },
        className: "stm-layer",
        "aria-hidden": "true",
        "data-lenis-prevent": "",
        onWheel: stop,
        onTouchMove: stop,
        style: {
          position: "fixed",
          inset: 0,
          zIndex: 0,
          backgroundColor: stage,
          overflow: "hidden",
        },
        children: [
          /*#__PURE__*/ _jsx("div", {
            ref: (el) => {
              els.shadow = el;
            },
            style: {
              position: "fixed",
              top: 0,
              boxShadow: props.page.shadow || D.page.shadow,
              opacity: 0,
            },
          }),
          links
            .map((l, i) => ({ l, i }))
            .reverse()
            .map(({ l, i }) => {
              const tint = tintOf(l, i);
              const ink =
                luminance(tint) > 0.42
                  ? "rgba(17, 18, 20, 0.86)"
                  : "rgba(255, 255, 255, 0.92)";
              return /*#__PURE__*/ _jsx(
                "div",
                {
                  ref: (el) => {
                    els.spines[i] = el;
                  },
                  className: "stm-spine",
                  "data-linked": hasLink(l.link) ? "" : undefined,
                  style: {
                    backgroundColor: tint,
                    boxShadow: `0 0 0 0.5px rgba(0, 0, 0, 0.10), ${crease}`,
                  },
                  onPointerEnter: (e) => {
                    if (e.pointerType !== "touch") engine.setHover(i);
                  },
                  onPointerLeave: (e) => {
                    if (e.pointerType !== "touch") engine.setHover(-1);
                  },
                  onClick: () => {
                    // same path as the menu link itself (new tab, hash, same page, close on click)
                    const li = els.list ? els.list.children[i] : null;
                    const a = li ? li.querySelector("a[href]") : null;
                    if (a instanceof HTMLElement) a.click();
                  },
                  children: /*#__PURE__*/ _jsx("span", {
                    className: "stm-spine-label",
                    style: { ...smallFont, color: ink, fontSize: 12 },
                    children: l.label,
                  }),
                },
                i,
              );
            }),
        ],
      }),
      /*#__PURE__*/ _jsxs("div", {
        className: "stm-layer",
        style: {
          position: "fixed",
          inset: 0,
          zIndex: 2147483e3,
          pointerEvents: "none",
        },
        "data-lenis-prevent": "",
        onWheel: stop,
        onTouchMove: stop,
        children: [
          /*#__PURE__*/ _jsx("div", {
            ref: (el) => {
              els.catcher = el;
            },
            "aria-hidden": "true",
            onPointerDown: engine.onCatcherDown,
            onPointerMove: engine.onCatcherMove,
            onPointerUp: engine.onCatcherUp,
            onPointerCancel: engine.onCatcherCancel,
            onPointerEnter: engine.onCatcherEnter,
            onPointerLeave: engine.onCatcherLeave,
            style: {
              position: "fixed",
              top: 0,
              backgroundColor: props.page.dim || D.page.dim,
              cursor: "pointer",
              touchAction: "none",
              opacity: 0,
              pointerEvents: "auto",
            },
          }),
          /*#__PURE__*/ _jsxs("div", {
            ref: (el) => {
              els.dialog = el;
            },
            id: dialogId,
            className: "stm-dialog",
            role: "dialog",
            "aria-modal": "true",
            "aria-label": (m.title || "").trim() || "Menu",
            tabIndex: -1,
            style: { position: "fixed", inset: 0, pointerEvents: "none" },
            children: [
              /*#__PURE__*/ _jsxs("button", {
                ref: (el) => {
                  els.close = el;
                },
                type: "button",
                className: "stm-btn stm-close",
                "aria-label":
                  showLabel && !menuLabel
                    ? undefined
                    : props.button.closeLabel || "Close",
                "data-swap": "menu",
                "data-can-swap": showLabel === menuLabel ? "1" : "0", // a toggle while the card travels: a second click turns a close back around
                onClick: () =>
                  engine.isOpen
                    ? onClose()
                    : engine.prepared
                      ? onOpen()
                      : undefined,
                style: {
                  position: "fixed",
                  zIndex: 2,
                  pointerEvents: "auto",
                  ["--stm-close-ink"]: closeColor,
                  ["--stm-close-bg"]: closeFill,
                  ["--stm-close-bg-h"]: closeFillHover,
                  ["--stm-close-ring"]: solid
                    ? "none"
                    : `inset 0 0 0 1px ${closeFillHover}`,
                  padding: showLabel ? "0 14px 0 18px" : 0,
                  width: showLabel ? undefined : 44,
                  justifyContent: "center",
                  opacity: 0,
                },
                children: [
                  showLabel && menuLabel // both words live in Close: it starts as the header's Menu and rolls over to Close (and back)
                    ? /*#__PURE__*/ _jsxs("span", {
                        className: "stm-swap",
                        "aria-hidden": "true",
                        children: [
                          /*#__PURE__*/ _jsx("span", {
                            className: "stm-sw-menu",
                            style: labelStyle,
                            children: props.button.label,
                          }),
                          /*#__PURE__*/ _jsx("span", {
                            className: "stm-sw-close",
                            style: labelStyle,
                            children: props.button.closeLabel,
                          }),
                        ],
                      })
                    : showLabel
                      ? /*#__PURE__*/ _jsx("span", {
                          style: labelStyle,
                          children: props.button.closeLabel,
                        })
                      : null,
                  /*#__PURE__*/ _jsxs("svg", {
                    width: "24",
                    height: "24",
                    viewBox: "0 0 24 24",
                    fill: "none",
                    "aria-hidden": "true",
                    style: { display: "block" },
                    children: [
                      /*#__PURE__*/ _jsx("line", {
                        "data-line": "1",
                        x1: "5",
                        y1: "8.5",
                        x2: "19",
                        y2: "8.5",
                        stroke: "currentColor",
                        strokeWidth: "1.8",
                        strokeLinecap: "round",
                      }),
                      /*#__PURE__*/ _jsx("line", {
                        "data-line": "2",
                        x1: "5",
                        y1: "15.5",
                        x2: "19",
                        y2: "15.5",
                        stroke: "currentColor",
                        strokeWidth: "1.8",
                        strokeLinecap: "round",
                      }),
                    ],
                  }),
                ],
              }),
              /*#__PURE__*/ _jsxs("div", {
                ref: (el) => {
                  els.panel = el;
                },
                className: "stm-panel",
                onWheel: stop,
                onPointerDown: engine.onPanelDown,
                onPointerMove: engine.onPanelMove,
                onPointerUp: engine.onPanelUp,
                onPointerCancel: engine.onPanelUp,
                style: {
                  position: "fixed",
                  zIndex: 1,
                  top: 0,
                  bottom: 0,
                  display: "flex",
                  flexDirection: "column",
                  padding: `${pad[0]}px ${pad[1]}px ${pad[2]}px ${pad[3]}px`,
                  backgroundColor: stage,
                  color,
                  overflowY: "auto",
                  overscrollBehavior: "contain",
                  touchAction: "pan-y",
                  pointerEvents: "auto",
                },
                children: [
                  (m.title || "").trim()
                    ? /*#__PURE__*/ _jsx("div", {
                        style: {
                          position: "absolute",
                          left: "var(--stm-pl, 56px)",
                          top: "var(--stm-head-top, 20px)",
                          height: "var(--stm-head-h, 44px)",
                          display: "flex",
                          alignItems: "center",
                        },
                        children: /*#__PURE__*/ _jsx("span", {
                          "data-stm-item": order++,
                          style: { ...smallFont, color: muted, opacity: 0 },
                          children: m.title,
                        }),
                      })
                    : null,
                  /*#__PURE__*/ _jsx(SlotBox, {
                    value: slots.panelTop,
                    className: "stm-slot-panelTop",
                    item: slots.panelTop ? ++order : undefined,
                    style: { opacity: 0 },
                  }),
                  /*#__PURE__*/ _jsx("nav", {
                    "aria-label": (m.title || "").trim() || "Menu",
                    style: {
                      flex: "1 1 auto",
                      display: "flex",
                      alignItems: "center",
                      padding: "8px 0 32px",
                    },
                    children: /*#__PURE__*/ _jsx("ul", {
                      ref: (el) => {
                        els.list = el;
                      },
                      className: "stm-list",
                      onPointerMove: engine.listMove,
                      onPointerLeave: (e) => {
                        if (e.pointerType !== "touch") engine.setHover(-1);
                      },
                      children: links.map((l, i) => {
                        const linked = hasLink(l.link);
                        const same = linked ? samePage(l.link) : null;
                        const page = !!same && !same.hash; // one dot only: the section in view wins; the page link keeps it when no section is in view
                        const here = i === active;
                        const current = here || (page && active < 0);
                        const item = ++order;
                        return /*#__PURE__*/ _jsx(
                          "li",
                          {
                            "data-stm-item": item,
                            style: { opacity: 0 },
                            children: /*#__PURE__*/ _jsxs("a", {
                              className: "stm-link",
                              href: linked ? l.link : undefined,
                              target: linked && l.newTab ? "_blank" : undefined,
                              rel:
                                linked && l.newTab
                                  ? "noopener noreferrer"
                                  : undefined,
                              "aria-current": page
                                ? "page"
                                : here
                                  ? "location"
                                  : undefined,
                              "aria-disabled": linked ? undefined : "true",
                              onClick: (ev) => onLink(ev, l.link, l.newTab, i),
                              onPointerEnter: (e) => {
                                if (e.pointerType !== "touch")
                                  engine.setHover(i);
                              },
                              onPointerDown: (e) => {
                                if (e.pointerType !== "mouse")
                                  engine.pressStart(i, e.clientX, e.clientY);
                              },
                              onPointerUp: (e) => {
                                if (e.pointerType !== "mouse")
                                  engine.pressEnd();
                              },
                              onPointerCancel: () => engine.pressStop(),
                              onFocus: (e) => {
                                let visible = true;
                                try {
                                  visible = e.target.matches(":focus-visible");
                                } catch {
                                  visible = true;
                                }
                                if (visible) engine.setHover(i, { intent: 70 });
                              },
                              onBlur: (ev) => {
                                if (engine.hover !== i) return; // focus moving on inside the menu (Tab through Close): no swing home and back
                                const to = ev.relatedTarget;
                                const inside = !!(
                                  to &&
                                  engine.els.dialog &&
                                  engine.els.dialog.contains(to)
                                );
                                engine.setHover(-1, {
                                  homeDelay: inside ? 650 : 240,
                                });
                              },
                              style: {
                                ...linkFont,
                                color,
                                fontSize: undefined,
                              },
                              children: [
                                current
                                  ? /*#__PURE__*/ _jsx("span", {
                                      className: "stm-cur",
                                      style: { backgroundColor: color },
                                    })
                                  : null,
                                l.label,
                              ],
                            }),
                          },
                          i,
                        );
                      }),
                    }),
                  }),
                  footer.length
                    ? /*#__PURE__*/ _jsx("div", {
                        className: "stm-foot",
                        "data-stm-item": ++order,
                        style: {
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "8px 20px",
                          opacity: 0,
                        },
                        children: footer.map((f, i) =>
                          hasLink(f.link)
                            ? /*#__PURE__*/ _jsx(
                                "a",
                                {
                                  href: f.link,
                                  target: f.newTab ? "_blank" : undefined,
                                  rel: f.newTab
                                    ? "noopener noreferrer"
                                    : undefined,
                                  onClick: (ev) => onLink(ev, f.link, f.newTab),
                                  style: { ...smallFont, color: muted },
                                  onPointerEnter: (e) =>
                                    (e.currentTarget.style.color = color),
                                  onPointerLeave: (e) =>
                                    (e.currentTarget.style.color = muted),
                                  children: f.label,
                                },
                                i,
                              )
                            : /*#__PURE__*/ _jsx(
                                "span",
                                {
                                  style: { ...smallFont, color: muted },
                                  children: f.label,
                                },
                                i,
                              ),
                        ),
                      })
                    : null,
                  /*#__PURE__*/ _jsx(SlotBox, {
                    value: slots.panelBottom,
                    className: "stm-slot-panelBottom",
                    item: slots.panelBottom ? ++order : undefined,
                    style: { opacity: 0 },
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
} // ---------------------------------------------------------------- controls
