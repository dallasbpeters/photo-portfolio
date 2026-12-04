// The Stage Menu, taken apart (README.md): the motion engine: springs, the page shrinking and tilting, the sheet stack, the Close morph, the hover preview.
// Plain JavaScript kept as it was written; lint skips src/vendor.
import * as React from "react";
import {
  D,
  HANDOFF,
  Spring,
  TARGET_PROPS,
  _define_property,
  clamp,
  clamp01,
  evTime,
  findPage,
  fixedToViewport,
  fontPx,
  isTransparent,
  luminance,
  mixColor,
  num,
  pad4,
  resolveId,
  sectionOf,
  smooth,
  tintOf,
  toneOf,
  withAlpha,
} from "./helpers.js";

class StageEngine {
  // ---- lifecycle
  open() {
    if (!this.prepared) this.prepare();
    if (this.peekLinked) {
      // turned around mid-close: the preview gets its own spring back, moving on at the speed it had
      this.peekLinked = false;
      const m = this.main;
      this.peek.velocity =
        ((this.peekFrom - this.peekTo) * m.velocity) / this.mFrom;
    }
    if (this.committed || this.peekIndex >= 0) {
      // the card scrolls back to where the visitor was
      this.committed = false;
      this.peekIndex = -1;
      this.tunePeek(0);
      this.peek.target = 0;
      this.emitGlass();
    }
    this.main.target = 1;
    this.tune();
    this.setSwap("close");
    this.lines.tune(0.5, 0);
    this.lines.target = 1;
    this.kick();
  }
  /** Close's own clock: the word rolls, the pill eases between the trigger's look and its own (CSS transitions). */ setSwap(
    state,
  ) {
    const c = this.els.close;
    if (!c || !this.swapOn || c.getAttribute("data-swap") === state) return; // the starting look must be resolved before it changes, or nothing transitions on a freshly mounted button
    void c.offsetWidth;
    c.setAttribute("data-swap", state);
  }
  close() {
    if (!this.prepared) return;
    this.main.target = 0;
    this.tune();
    this.clearPeekTimer();
    this.setSwap("menu");
    this.lines.target = 0; // closing from Close under the pointer: the trigger comes back hovered (short lower line), so Close ends in that shape
    const close = this.els.close;
    const trig = this.els.trigger;
    try {
      this.hoverShort =
        !this.reduced &&
        !!close &&
        close.matches(":hover") &&
        window.matchMedia("(hover: hover)").matches;
    } catch {
      this.hoverShort = false;
    }
    if (trig) {
      if (this.hoverShort) trig.setAttribute("data-stm-hover", "");
      else trig.removeAttribute("data-stm-hover");
    } // the preview glides home (or to the chosen section) on the main spring: both land in the same frame
    if (!this.committed) {
      this.peek.target = 0;
      this.peekIndex = -1;
      this.emitGlass();
    }
    const VH = this.geo ? this.geo.VH : 800;
    const far = this.peek.target - this.peek.value;
    if (this.main.value < 0.35) {
      // the card is nearly home already (e.g. thrown by a drag): the preview keeps its own spring and speed
      this.peekLinked = false;
      this.peek.tune(num(this.get().motion.duration, 0.7) * 0.86 * 0.6, 0);
    } else {
      // several screens are not flown through: once the card is visibly moving, the content skips ahead
      // to 1.2 screens before its goal and glides the rest
      this.peekCut =
        !this.reduced && Math.abs(far) > 2.3 * VH
          ? this.peek.target - Math.sign(far) * 1.2 * VH
          : NaN;
      this.peekFrom = this.peek.value;
      this.peekTo = this.peek.target;
      this.mFrom = Math.max(this.main.value, 0.001);
      this.peekLinked = true;
      this.peek.velocity = 0;
    }
    this.setHover(-1);
    this.onClosing();
    this.kick();
  }
  get isOpen() {
    return this.prepared && this.main.target === 1;
  }
  tune() {
    const m = this.get().motion;
    const d = num(m.duration, 0.7);
    const b = num(m.bounce, 0.1); // closing never bounces past home (that would flash the stage), so its bounce is capped
    this.main.tune(
      this.main.target === 0 ? d * 0.86 : d,
      this.main.target === 0 ? Math.min(b, 0.15) : b,
    );
  }
  prepare() {
    const html = document.documentElement;
    this.reduced =
      !!window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.scrollY = window.scrollY;
    const target = findPage(); // sections land below the pinned header (Reduce Motion too); read before anything moves
    this.headerOffset = this.measureHeaderOffset();
    const saved = {
      target,
      style: {},
      inert: false,
      fixed: [],
      sticky: [],
      scroll0: window.scrollY,
      head: null,
      headOpacity: "",
      trigOpacity: "",
      trigPin: ["", "", ""],
      trigLook: null,
      htmlOverflow: html.style.overflow,
      htmlPadding: html.style.paddingRight,
    };
    const sbw = window.innerWidth - html.clientWidth;
    let snap = [];
    if (target) {
      for (const p of TARGET_PROPS)
        saved.style[p] = target.style.getPropertyValue(p);
      saved.inert = target.inert;
      if (!this.reduced) {
        const cs = getComputedStyle(target);
        if (cs.position === "static") target.style.position = "relative";
        target.style.zIndex = "1";
        if (isTransparent(cs.backgroundColor)) {
          const first = target.querySelector(":scope > div");
          const candidates = [
            first ? getComputedStyle(first).backgroundColor : "",
            getComputedStyle(document.body).backgroundColor,
            getComputedStyle(html).backgroundColor,
          ];
          const bg =
            candidates.find((c) => c && !isTransparent(c)) || "#ffffff";
          target.style.backgroundColor = bg;
        }
        this.pageDark =
          luminance(target.style.backgroundColor || cs.backgroundColor) < 0.03; // position: fixed descendants would jump once the page is transformed.
        // Collect them before anything on the page creates a containing block.
        const all = target.getElementsByTagName("*"); // sticky bars live near the top of the tree (nav wrappers): only the first levels are checked
        const stickies = Array.from(
          target.querySelectorAll(
            ":scope > *, :scope > * > *, :scope > * > * > *, :scope > * > * > * > *, :scope > * > * > * > * > *",
          ),
        ).filter((el) => getComputedStyle(el).position === "sticky");
        for (let i = 0; i < all.length; i++) {
          const el = all[i];
          if (el.offsetParent !== null) continue;
          if (getComputedStyle(el).position !== "fixed") continue;
          if (!fixedToViewport(el, target)) continue;
          saved.fixed.push({
            el,
            translate: el.style.getPropertyValue("translate"),
            width: el.style.getPropertyValue("width"),
            height: el.style.getPropertyValue("height"),
            transition: el.style.getPropertyValue("transition"),
            base: ["0px", "0px"],
            dx: 0,
            dy: 0,
          }); // our translate/size pins must never animate (site CSS like `transition: all .3s`)
          el.style.setProperty("transition", "none");
        } // where they sit on screen right now (layout is still the closed one)
        snap = this.snapFixed(saved.fixed);
        saved.sticky = this.collectSticky(stickies, target);
        this.measureSections(target);
        target.style.willChange = "transform";
        target.style.backfaceVisibility = "hidden";
      }
    }
    html.style.overflow = "hidden";
    if (sbw > 0) {
      const cur = parseFloat(getComputedStyle(html).paddingRight) || 0;
      html.style.paddingRight = cur + sbw + "px";
    }
    const trig = this.els.trigger;
    if (trig) {
      saved.trigOpacity = trig.style.opacity;
      saved.trigPin = [
        trig.style.translate,
        trig.style.scale,
        trig.style.transformOrigin,
      ];
      try {
        const cs = getComputedStyle(trig); // the lines carry the visible ink (the button's own color may say otherwise)
        const line = trig.querySelector(".stm-l1");
        const ink = line ? getComputedStyle(line).stroke : cs.color;
        saved.trigLook = [cs.backgroundColor, ink];
      } catch {
        saved.trigLook = null;
      }
      try {
        this.hoverShort =
          !this.reduced &&
          trig.matches(":hover") &&
          window.matchMedia("(hover: hover)").matches;
      } catch {
        this.hoverShort = false;
      }
      saved.head = trig.parentElement;
      saved.headOpacity = saved.head ? saved.head.style.opacity : "";
    }
    this.saved = saved;
    this.prepared = true;
    const tr = trig ? trig.getBoundingClientRect() : null;
    this.anchor =
      tr && tr.width > 0
        ? {
            right: window.innerWidth - tr.right,
            left: tr.left,
            top: tr.top,
            h: tr.height,
          }
        : null;
    this.measure();
    this.placeFixed(snap);
    this.cacheItems(); // focus moves into the dialog before the page becomes inert
    const dialog = this.els.dialog;
    if (dialog) dialog.focus({ preventScroll: true });
    if (target) target.inert = true;
    window.addEventListener("resize", this.onResize);
    window.addEventListener("scroll", this.onScroll, { passive: true });
    window.addEventListener("pageshow", this.onPageShow);
    document.addEventListener("keydown", this.onKey, true);
  }
  /** On-screen box + size of each fixed element while the page is not their containing block. */ snapFixed(
    list,
  ) {
    return list.map((f) => {
      const cs = getComputedStyle(f.el);
      const tr =
        cs.translate && cs.translate !== "none" ? cs.translate.split(" ") : [];
      f.base = [tr[0] || "0px", tr[1] || "0px"];
      const r = f.el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: cs.width, h: cs.height };
    });
  }
  /** The page is their containing block now: keep their size and put them back on the same spot of the page. */ placeFixed(
    snap,
  ) {
    const s = this.saved;
    const t = s ? s.target : null;
    if (
      !s ||
      !t ||
      this.reduced ||
      !s.fixed.length ||
      snap.length !== s.fixed.length
    )
      return;
    const tf = t.style.transform;
    t.style.transform = "none";
    s.fixed.forEach((f, i) => {
      const cs = getComputedStyle(f.el);
      if (cs.width !== snap[i].w) f.el.style.setProperty("width", snap[i].w);
      if (cs.height !== snap[i].h) f.el.style.setProperty("height", snap[i].h);
    });
    s.fixed.forEach((f, i) => {
      const r1 = f.el.getBoundingClientRect();
      f.dx = snap[i].x - r1.left;
      f.dy = snap[i].y - r1.top;
    });
    s.scroll0 = window.scrollY;
    t.style.transform = tf;
    this.syncFixed();
  }
  /** Resize while open: measure the closed layout again (lock lifted, page not a containing block), then place. */ measureFixed() {
    const s = this.saved;
    const t = s ? s.target : null;
    if (!s || !t || this.reduced || !s.fixed.length) return;
    const html = document.documentElement;
    const tf = t.style.transform;
    const wc = t.style.willChange;
    const ho = html.style.overflow;
    const hp = html.style.paddingRight;
    const put = (el, p, v) =>
      v ? el.style.setProperty(p, v) : el.style.removeProperty(p);
    put(html, "overflow", s.htmlOverflow);
    put(html, "padding-right", s.htmlPadding);
    t.style.transform = "none";
    t.style.willChange = "auto";
    for (const f of s.fixed) {
      put(f.el, "translate", f.translate);
      put(f.el, "width", f.width);
      put(f.el, "height", f.height);
    }
    const snap = this.snapFixed(s.fixed);
    html.style.overflow = ho;
    html.style.paddingRight = hp;
    t.style.willChange = wc || "transform";
    t.style.transform = tf;
    this.placeFixed(snap);
  }
  syncFixed() {
    const s = this.saved;
    if (!s || this.reduced) return; // fixed bars ride along with the section preview, so they stay at the top of the card
    this.peekSynced = this.peek.value;
    const d = window.scrollY - s.scroll0 + this.peek.value;
    const v = (base, px) =>
      base === "0px"
        ? `${+px.toFixed(2)}px`
        : `calc(${base} + ${px.toFixed(2)}px)`;
    for (const f of s.fixed)
      f.el.style.setProperty(
        "translate",
        `${v(f.base[0], f.dx)} ${v(f.base[1], f.dy + d)}`,
      ); // sticky bars go where a real scroll to the previewed spot would put them
    const y = window.scrollY;
    const pos = (r, sy) => clamp(sy + r.T, r.N, Math.max(r.N, r.B - r.H));
    for (const r of s.sticky) {
      const dy = pos(r, y + this.peek.value) - pos(r, y);
      r.el.style.setProperty("translate", `${r.base[0]} ${v(r.base[1], dy)}`);
    }
  }
  /** Sticky elements that stick to the window (no scrolling ancestor up to the page), measured untransformed. */ collectSticky(
    list,
    target,
  ) {
    const out = [];
    const y = window.scrollY;
    for (const el of list) {
      const cs = getComputedStyle(el);
      if (cs.top === "auto") continue;
      let a = el.parentElement;
      let windowed = true;
      while (a && a !== document.body) {
        const o = getComputedStyle(a);
        if (/(auto|scroll|hidden)/.test(o.overflowY + o.overflowX)) {
          windowed = false;
          break;
        }
        if (a === target) break;
        a = a.parentElement;
      }
      const parent = el.parentElement;
      if (!windowed || !parent) continue;
      const tr =
        cs.translate && cs.translate !== "none" ? cs.translate.split(" ") : [];
      const inline = el.style.position;
      el.style.position = "relative";
      const N = el.getBoundingClientRect().top + y;
      el.style.position = inline;
      const pr = parent.getBoundingClientRect();
      const pcs = getComputedStyle(parent);
      out.push({
        el,
        translate: el.style.getPropertyValue("translate"),
        transition: el.style.getPropertyValue("transition"),
        base: [tr[0] || "0px", tr[1] || "0px"],
        T: parseFloat(cs.top) || 0,
        H: el.getBoundingClientRect().height,
        N,
        B:
          pr.bottom +
          y -
          (parseFloat(pcs.paddingBottom) || 0) -
          (parseFloat(pcs.borderBottomWidth) || 0),
      });
      el.style.setProperty("transition", "none");
    }
    return out;
  }
  /** Bottom of the pinned bar that holds this menu (fixed or stuck at the top), so sections land below it. */ measureHeaderOffset() {
    const root = this.els.trigger ? this.els.trigger.parentElement : null;
    let a = root;
    while (a && a !== document.body) {
      const p = getComputedStyle(a).position;
      if (p === "fixed" || p === "sticky") {
        const r = a.getBoundingClientRect();
        const VH = window.innerHeight; // a sticky bar counts where it will be stuck; a floating fixed bar (top: 16px) counts too
        const bottom =
          p === "sticky"
            ? (parseFloat(getComputedStyle(a).top) || 0) + r.height
            : r.bottom;
        return r.top < VH * 0.3 && bottom > 0 ? clamp(bottom, 0, VH * 0.3) : 0;
      }
      a = a.parentElement;
    }
    return 0;
  }
  /** Section tops inside the page, read while the page is untransformed. */ measureSections(
    target,
  ) {
    const tr = target.getBoundingClientRect();
    const root = this.els.trigger ? this.els.trigger.parentElement : null;
    const hr = root ? root.getBoundingClientRect() : null; // the bar's middle, relative to the window top (where toneBehind() will look after landing)
    const mid =
      hr && hr.height
        ? clamp(hr.top + hr.height / 2, 0, window.innerHeight)
        : 0;
    const blocks = Array.from(
      target.querySelectorAll(
        ":scope > *, :scope > * > *, :scope > * > * > *, :scope > * > * > * > *",
      ),
    );
    this.tones = [];
    this.sections = this.get().links.map((l, i) => {
      const el = sectionOf(l.link);
      if (!el || !target.contains(el) || !el.getClientRects().length)
        return null;
      const r = el.getBoundingClientRect();
      const y = r.top - tr.top - this.landingOffset(el); // which block sits behind the bar once landed: the header shows that tone while the card heads there
      if (root && mid) {
        const at = tr.top + y + mid;
        let best = null;
        let bh = Infinity;
        for (const b of blocks) {
          if (b === root || b.contains(root) || root.contains(b)) continue;
          const br = b.getBoundingClientRect();
          if (
            br.top <= at &&
            br.bottom > at &&
            br.left <= window.innerWidth / 2 &&
            br.right > window.innerWidth / 2 &&
            br.height < bh
          ) {
            best = b;
            bh = br.height;
          }
        }
        this.tones[i] = toneOf(best || el);
      } else this.tones[i] = toneOf(el);
      return y;
    });
  }
  /**
   * The author's scroll-margin wins. Otherwise a section lands flush (the bar floats over its top padding, like any
   * anchor link) and only moves down by what the bar would hide of its content.
   */ landingOffset(el) {
    const cs = getComputedStyle(el);
    const m = parseFloat(cs.scrollMarginTop) || 0;
    if (m > 0) return m;
    return Math.max(0, this.headerOffset - (parseFloat(cs.paddingTop) || 0));
  }
  peekDur() {
    return clamp(
      (0.62 * num(this.get().motion.duration, 0.7)) / 0.7,
      0.45,
      0.9,
    );
  }
  /** Longer trips take a little longer (and the speed is capped in tick), so several screens never smear by. */ tunePeek(
    to,
  ) {
    const VH = this.geo ? this.geo.VH : 800;
    const dist = Math.abs(to - this.peek.value);
    this.peek.tune(
      this.peekDur() *
        clamp(1 + 0.35 * Math.log2(Math.max(1, dist / VH)), 1, 1.7),
      0,
    );
  }
  /** Tell the header row which state to show inside the card (the section the card is heading for). */ emitGlass() {
    const s = this.saved;
    if (!s) return;
    const i = this.peekIndex;
    if (i < 0 || (!this.committed && Math.abs(this.peek.target) < 0.5)) {
      this.onGlass(null);
      return;
    }
    this.onGlass({
      y: this.scrollY + this.peek.target,
      tone: this.tones[i] === undefined ? null : this.tones[i],
    });
  }
  /** How far the card scrolls inside itself to show link i's section (clamped to the page), or null. */ peekDelta(
    i,
  ) {
    const g = this.geo;
    const y = i >= 0 ? this.sections[i] : null;
    if (!g || y === null || y === undefined) return null;
    return clamp(y - g.top, -g.top, g.bottom);
  }
  canPeek() {
    const g = this.geo;
    return (
      !!g &&
      !g.phone &&
      !this.reduced &&
      !!(this.saved && this.saved.target) &&
      this.get().sections.preview !== false
    );
  }
  clearPeekTimer() {
    if (this.peekTimer) clearTimeout(this.peekTimer);
    this.peekTimer = 0;
  }
  /**
   * Hover intent: a pointer must rest on a link (130 ms) before the card travels, keyboard focus is quicker (70 ms).
   * Coming home waits a little (240 ms), longer when focus only moves on inside the menu (650 ms), so Tab never swings the card.
   */ schedulePeek(i, intent = 130, homeDelay = 240) {
    this.clearPeekTimer();
    this.peekIntent = 0;
    if (this.committed || this.main.target !== 1) return;
    const want = this.canPeek() ? this.peekDelta(i) : null;
    const to = want === null ? 0 : want;
    const index = want === null ? -1 : i;
    if (Math.abs(to - this.peek.target) < 0.5) {
      this.peekIndex = index;
      return;
    } // pointer intent grows a little with the trip (up to +90 ms beyond 4 screens); keyboard stays quick
    if (want !== null && intent >= 130 && this.geo)
      intent +=
        30 * clamp(Math.abs(to - this.peek.value) / this.geo.VH - 1, 0, 3);
    if (want !== null && intent >= 130) this.peekIntent = intent;
    this.peekTimer = setTimeout(
      () => {
        this.peekTimer = 0;
        if (this.committed || this.main.target !== 1) return;
        this.tunePeek(to);
        this.peek.target = to;
        this.peekIndex = index;
        this.emitGlass();
        this.kick();
      },
      want === null ? homeDelay : intent,
    );
  }
  /** A section link was clicked: keep (or start) its preview; the window lands there when the page is back. */ commit(
    i,
  ) {
    if (!this.prepared || this.reduced || this.get().sections.preview === false)
      return false;
    const d = this.peekDelta(i);
    if (d === null) return false;
    this.clearPeekTimer();
    this.committed = true;
    this.peekIndex = i;
    this.peek.target = d;
    this.emitGlass();
    return true;
  }
  cacheItems() {
    const dialog = this.els.dialog;
    this.items = dialog
      ? Array.from(dialog.querySelectorAll("[data-stm-item]"))
      : [];
    this.closeLines = this.els.close
      ? Array.from(this.els.close.querySelectorAll("[data-line]"))
      : [];
    const n = this.get().links.length;
    while (this.pulls.length < n) {
      const s = new Spring(0);
      s.tune(0.42, 0);
      this.pulls.push(s);
    }
  }
  measure() {
    const p = this.get();
    const target = this.saved ? this.saved.target : null;
    const VW = window.innerWidth;
    const VH = window.innerHeight; // the transform may already be in place: read layout values, not client rects
    const PL = target ? target.offsetLeft : 0;
    const PW = target
      ? target.offsetWidth
      : document.documentElement.clientWidth;
    const top = target
      ? Math.max(0, window.scrollY - (target.offsetTop || 0))
      : 0;
    const th = target ? target.offsetHeight : VH;
    const bottom = Math.max(0, th - top - VH);
    const phone = VW < num(p.phoneBreakpoint, 760);
    const tablet = !phone && VW < 1100;
    const side = p.menu.side === "Left" ? -1 : 1;
    const links = p.links.length;
    const spines = !!p.spines.show && !phone && !this.reduced && links > 0;
    const step = clamp(num(p.spines.step, 10), 2, 24) * (tablet ? 0.8 : 1);
    const pull = clamp(num(p.spines.pull, 36), 0, 80);
    const widthPct = clamp(num(p.menu.width, 40), 20, 80);
    let panelW = phone
      ? VW - 60
      : tablet
        ? clamp((VW * Math.max(widthPct, 46)) / 100, 340, 560)
        : clamp((VW * widthPct) / 100, 360, 720); // short screens with many links: two columns instead of tiny type
    let cols = 1;
    if (VH < 520 && links >= 5) {
      const wide = tablet
        ? clamp((VW * Math.max(widthPct, 54)) / 100, 340, 560)
        : panelW;
      const one = this.linkFit(panelW, VH, phone, 1);
      const two = this.linkFit(wide, VH, phone, 2);
      if (one.natural < 36 && two.natural >= one.natural + 4) {
        cols = 2;
        panelW = wide;
      }
    }
    const baseScale = clamp(num(p.page.scale, 0.86), 0.6, 0.98);
    const s = phone
      ? Math.min(0.97, baseScale + 0.05)
      : tablet
        ? Math.min(0.97, baseScale + 0.02)
        : baseScale;
    const gap = phone ? 0 : spines ? links * step + pull + 32 : 44;
    let tx;
    if (side === 1) {
      const edge = phone ? 60 : VW - panelW - gap;
      tx = edge - (PL + PW / 2 + (PW * s) / 2);
    } else {
      const edge = phone ? VW - 60 : panelW + gap;
      tx = edge - (PL + PW / 2 - (PW * s) / 2);
    }
    const ry = phone ? 0 : side * clamp(num(p.page.tilt, 5), 0, 18);
    this.geo = {
      VW,
      VH,
      PL,
      PW,
      top,
      bottom,
      phone,
      tablet,
      side,
      panelW,
      s,
      tx,
      ry,
      persp: Math.max(1200, VW * 1.35),
      r: clamp(pad4(p.page.radius, [20, 20, 20, 20])[0], 0, 80),
      n: links,
      step,
      pull,
      spines,
      cols,
    };
    this.layoutStatic();
  }
  /** Values that only change with geometry, not per frame. */ layoutStatic() {
    const g = this.geo;
    if (!g) return;
    const p = this.get();
    const target = this.saved ? this.saved.target : null;
    if (target && !this.reduced) {
      target.style.transformOrigin = `${g.PW / 2}px ${g.top + g.VH / 2}px`;
    }
    const place = (el) => {
      if (!el) return;
      el.style.left = g.PL + "px";
      el.style.width = g.PW + "px";
      el.style.height = g.VH + "px";
      el.style.transformOrigin = `${g.PW / 2}px ${g.VH / 2}px`;
    };
    place(this.els.catcher);
    place(this.els.shadow); // radii are fixed per geometry: blurred shadows and sheets are not re-rasterized every frame
    if (this.els.shadow)
      this.els.shadow.style.borderRadius =
        (g.r / Math.max(0.4, g.s)).toFixed(2) + "px";
    const catcher = this.els.catcher;
    if (catcher) {
      // a thin top rim lifts the card off a dark stage
      const edge = p.page.border || D.page.border || "transparent";
      catcher.style.boxShadow = this.reduced
        ? `inset 0 0 0 1px ${edge}`
        : `inset 0 1px 0 0 ${withAlpha(edge, 1.8)}, inset 0 0 0 1px ${edge}`;
    }
    this.els.spines.forEach((el) => place(el));
    this.els.spines.forEach((el, i) => {
      if (!el) return;
      const k = 1 - (i + 1) * 0.026;
      const sc = g.s * k;
      el.style.borderRadius = (g.r / Math.max(0.4, sc)).toFixed(2) + "px";
      const label = el.firstElementChild;
      if (label) {
        label.style.width = 44 / sc + "px";
        label.style.fontSize = 12 / sc + "px";
        label.style.right = g.side === 1 ? "0px" : "auto";
        label.style.left = g.side === 1 ? "auto" : "0px";
      }
      el.style.display = g.spines && i < g.n ? "block" : "none";
    });
    const back = this.els.back;
    if (back) {
      // soft backlight just past the sheet stack, so the card stands in light (dark stages only)
      const dark = luminance(p.menu.stage || D.menu.stage || "#101113") < 0.18;
      const edge =
        g.PL +
        g.PW / 2 +
        g.side * ((g.PW * g.s) / 2) +
        g.tx +
        g.side * (g.spines ? g.n * g.step : 0);
      const rx = Math.round(Math.min(520, g.panelW * 0.85));
      const ry = Math.round(g.VH * 0.8);
      const a = this.pageDark ? 0.08 : 0.065;
      const stops = [1, 0.72, 0.46, 0.25, 0.1, 0.025, 0]
        .map(
          (f, i) =>
            `rgba(255, 255, 255, ${(a * f).toFixed(4)}) ${Math.round((i / 6) * 100)}%`,
        )
        .join(", ");
      back.style.backgroundImage =
        g.phone || this.reduced || !dark
          ? "none"
          : `radial-gradient(${rx}px ${ry}px at ${Math.round(edge)}px 48%, ${stops})`;
    }
    const panel = this.els.panel;
    if (panel) {
      panel.style.width = g.panelW + "px";
      panel.style.left = g.side === 1 ? "auto" : "0px";
      panel.style.right = g.side === 1 ? "0px" : "auto";
      panel.dataset.phone = g.phone ? "1" : "0";
    }
    this.placeClose();
    if (panel) this.fitLinks();
  }
  /** Link size for a panel: fits the longest label in the width and all rows in the height. */ linkFit(
    panelW,
    VH,
    phone,
    cols,
  ) {
    const p = this.get();
    const pad = pad4(p.menu.padding, [40, 56, 40, 56]);
    const padX = phone
      ? Math.min(pad[1], 24) + Math.min(pad[3], 24)
      : pad[1] + pad[3];
    const innerW = panelW - padX;
    const base = fontPx(p.menu.font, 56);
    const n = Math.max(1, p.links.length);
    const rows = Math.ceil(n / cols);
    const longest = p.links.reduce(
      (m, l) => Math.max(m, (l.label || "").length),
      4,
    );
    const byWidth =
      (cols === 2 ? (innerW - 32) / 2 : innerW) / (longest * 0.56);
    const short = VH < 520;
    const head = Math.max(phone ? 20 : pad[0], short ? 64 : 80);
    const footEl = this.els.panel
      ? this.els.panel.querySelector(".stm-foot")
      : null;
    const footH = p.footerLinks.length
      ? Math.max(footEl ? footEl.offsetHeight : 0, 34) + 14
      : 0;
    const foot = (phone ? 28 : short ? Math.min(pad[2], 16) : pad[2]) + footH;
    const avail = VH - head - foot - (short ? 16 : 48);
    const byHeight = avail / (rows * 1.14);
    const natural = Math.min(base, byWidth, byHeight, phone ? 44 : base);
    return { size: Math.max(22, natural), natural, rows };
  }
  fitLinks() {
    const g = this.geo;
    const p = this.get();
    const list = this.els.list;
    const panel = this.els.panel;
    if (!g || !list || !panel) return;
    const f = this.linkFit(g.panelW, g.VH, g.phone, g.cols);
    list.dataset.cols = String(g.cols);
    list.style.setProperty("--stm-rows", String(f.rows));
    list.style.setProperty("--stm-size", f.size.toFixed(1) + "px"); // the current-page dot hangs in the left padding (label column stays flush) when it fits there
    const pad = pad4(p.menu.padding, [40, 56, 40, 56]);
    const pl = g.phone ? Math.min(pad[3], 24) : pad[3];
    list.dataset.hang =
      g.cols === 1 && (pl - f.size * 0.13) / 2 >= 6 ? "1" : "0";
    const nav = list.parentElement;
    if (nav) nav.style.padding = g.VH < 520 ? "4px 0 12px" : "8px 0 32px";
  }
  /** Hold the trigger on its home spot (screen), whatever the card does underneath; off: its own values back. */ pinTrigger(
    on,
  ) {
    const s = this.saved;
    const trig = this.els.trigger;
    const a = this.anchor;
    if (!s || !trig) return;
    const [t0, s0, o0] = s.trigPin;
    const put = (p, v) =>
      v ? trig.style.setProperty(p, v) : trig.style.removeProperty(p);
    put("translate", t0);
    put("scale", s0);
    put("transform-origin", o0);
    this.trigPinned = false;
    if (!on || !a) return;
    const r = trig.getBoundingClientRect();
    const h = trig.offsetHeight;
    if (!r.height || !h) return; // the card's scale at the trigger; the trigger keeps its right edge + middle, at full size
    const k = r.height / h;
    const dx = (window.innerWidth - a.right - r.right) / k;
    const dy = (a.top + a.h / 2 - (r.top + r.height / 2)) / k;
    trig.style.transformOrigin = "100% 50%";
    trig.style.translate = `${dx.toFixed(2)}px ${dy.toFixed(2)}px`;
    trig.style.scale = (1 / k).toFixed(5);
    this.trigPinned = true;
  }
  /** Opacity of a button's contents (label + icon); -1 hands it back to the stylesheet. */ fadeKids(
    btn,
    o,
  ) {
    const val = o < 0 ? "" : o.toFixed(3);
    for (const el of Array.from(btn.children))
      if (el.style.opacity !== val) el.style.opacity = val;
  }
  /** Close begins in the trigger's own fill + ink and eases into its stage look (t = 1); fill = how much of its pill shows. */ tintClose(
    t,
    fill = 1,
  ) {
    const close = this.els.close;
    const look = this.saved ? this.saved.trigLook : null;
    if (!close) return;
    if (!this.closeLook)
      this.closeLook = [
        close.style.getPropertyValue("--stm-close-bg"),
        close.style.getPropertyValue("--stm-close-ink"),
        close.style.getPropertyValue("--stm-close-ring"),
        close.style.getPropertyValue("--stm-close-bg-h"),
      ];
    const [bg, fg, ring, bgh] = this.closeLook;
    if ((t >= 1 && fill >= 1) || !look) {
      if (this.closeTinted) {
        close.style.setProperty("--stm-close-bg", bg);
        close.style.setProperty("--stm-close-ink", fg);
        close.style.setProperty("--stm-close-ring", ring);
        close.style.setProperty("--stm-close-bg-h", bgh);
        close.style.removeProperty("transition");
        this.closeTinted = false;
      }
      return;
    }
    const pc = (t * 100).toFixed(1);
    const fa = (clamp01(fill) * 100).toFixed(1); // driven per frame: the stylesheet's color easing would trail behind (and cover the label underneath)
    if (!this.closeTinted)
      close.style.transition = "transform 160ms ease, box-shadow 160ms ease";
    close.style.setProperty(
      "--stm-close-bg",
      `color-mix(in srgb, color-mix(in srgb, ${bg} ${pc}%, ${look[0]}) ${fa}%, transparent)`,
    ); // under the pointer: the trigger's hover light (a 7 % white veil) on the way in, Close's own hover on the way out
    close.style.setProperty(
      "--stm-close-bg-h",
      `color-mix(in srgb, color-mix(in srgb, ${bgh} ${pc}%, color-mix(in srgb, #fff 7%, ${look[0]})) ${fa}%, transparent)`,
    );
    close.style.setProperty(
      "--stm-close-ink",
      `color-mix(in srgb, ${fg} ${pc}%, ${look[1]})`,
    );
    close.style.setProperty(
      "--stm-close-ring",
      ring && ring !== "none"
        ? `inset 0 0 0 1px color-mix(in srgb, ${ring.replace(/^inset 0 0 0 1px /, "")} ${pc}%, transparent)`
        : ring,
    );
    this.closeTinted = true;
  }
  placeClose() {
    const g = this.geo;
    const close = this.els.close;
    if (!g || !close) return;
    const p = this.get();
    const pad = pad4(p.menu.padding, [40, 56, 40, 56]);
    const pt = g.phone ? Math.min(pad[0], 20) : pad[0];
    const pr = g.phone ? Math.min(pad[1], 24) : pad[1];
    const pb = g.phone
      ? Math.min(pad[2], 28)
      : g.VH < 520
        ? Math.min(pad[2], 16)
        : pad[2];
    const pl = g.phone ? Math.min(pad[3], 24) : pad[3];
    const cw = close.offsetWidth || 96;
    const ch = close.offsetHeight || 44;
    const panelLeft = g.side === 1 ? g.VW - g.panelW : 0;
    const panelRight = panelLeft + g.panelW;
    const a = this.anchor;
    let x;
    let y; // keep the button exactly where the trigger was, so it reads as the same control
    const ax = a ? g.VW - a.right - cw : -1;
    this.anchorMatched =
      !!a &&
      ax >= panelLeft + 8 &&
      ax + cw <= panelRight + 1 &&
      a.top >= 0 &&
      a.top < g.VH * 0.3;
    if (a && this.anchorMatched) {
      x = ax;
      y = a.top + (a.h - ch) / 2;
    } else {
      const inset = Math.max(16, pr - 8);
      x = panelRight - inset - cw;
      y = Math.max(16, pt - 8);
    }
    const target = this.saved ? this.saved.target : null;
    const look = this.saved ? this.saved.trigLook : null;
    this.swapOn = !!(
      a &&
      this.anchorMatched &&
      target &&
      !this.reduced &&
      look &&
      close.dataset.canSwap === "1"
    );
    if (this.swapOn && a && look) {
      // anchored by its right edge like the trigger, so the pill can change width (Menu ↔ Close) in place
      close.style.left = "auto";
      close.style.right = a.right + "px";
      close.style.setProperty("--stm-trig-bg", look[0]);
      close.style.setProperty("--stm-trig-ink", look[1]);
      const sw = close.querySelector(".stm-swap");
      if (sw) {
        const [wm, wc] = Array.from(sw.children).map((el) =>
          Math.ceil(el.scrollWidth),
        );
        close.style.setProperty("--stm-w-menu", (wm || 0) + "px");
        close.style.setProperty("--stm-w-close", (wc || 0) + "px");
      }
      close.setAttribute("data-swapping", "");
    } else {
      close.style.right = "auto";
      close.style.left = Math.round(x) + "px";
      close.removeAttribute("data-swapping");
      close.setAttribute("data-swap", "close");
    }
    close.style.top = Math.round(y) + "px";
    this.closeBox = [Math.round(x), cw];
    const panel = this.els.panel;
    if (panel) {
      const top = Math.max(pt, y + ch + 16);
      panel.style.padding = `${top}px ${pr}px ${pb}px ${pl}px`;
      panel.style.setProperty("--stm-pl", pl + "px");
      panel.style.setProperty("--stm-head-top", Math.round(y) + "px");
      panel.style.setProperty("--stm-head-h", ch + "px");
    }
  } // ---- frame
  frame() {
    const g = this.geo;
    if (!g) return;
    const v = this.main.value; // past the open position the card eases into a soft limit instead of a hard stop
    const u = v > 1 ? 1 + 0.08 * Math.tanh((v - 1) / 0.08) : Math.max(0, v);
    const p01 = clamp01(v);
    const props = this.get();
    const target = this.saved ? this.saved.target : null;
    const move = !!target && !this.reduced;
    const sc = 1 + (g.s - 1) * u;
    const tx = g.tx * u;
    const ry = g.ry * u;
    const rl = (g.r * p01) / Math.max(0.4, sc);
    const tf = `perspective(${g.persp.toFixed(0)}px) translate3d(${tx.toFixed(2)}px, 0px, 0px) scale(${sc.toFixed(5)}) rotateY(${ry.toFixed(3)}deg)`;
    if (move && target) {
      // section preview: the page scrolls inside the card (content up, visible window down by the same amount)
      const pk = Math.abs(this.peek.value) < 0.01 ? 0 : this.peek.value;
      target.style.transform = pk
        ? `${tf} translate3d(0px, ${(-pk).toFixed(2)}px, 0px)`
        : tf;
      const clip = `inset(${Math.max(0, g.top + pk).toFixed(2)}px 0px ${Math.max(0, g.bottom - pk).toFixed(2)}px 0px round ${rl.toFixed(2)}px)`;
      target.style.setProperty("clip-path", clip);
      target.style.setProperty("-webkit-clip-path", clip);
      if (
        this.saved &&
        (this.saved.fixed.length || this.saved.sticky.length) &&
        Math.abs(this.peek.value - this.peekSynced) > 0.01
      )
        this.syncFixed();
    }
    const catcher = this.els.catcher;
    if (catcher) {
      catcher.style.transform = move ? tf : "none";
      catcher.style.borderRadius = (move ? rl : 0).toFixed(2) + "px";
      catcher.style.opacity = String(
        p01 * (1 - 0.45 * clamp01(this.hoverDim.value)),
      );
      catcher.style.pointerEvents = this.main.target === 1 ? "auto" : "none";
    }
    const shadow = this.els.shadow;
    if (shadow) {
      shadow.style.transform = tf;
      shadow.style.opacity = move ? String(p01) : "0";
    } // the card's outer edge and the edge of the sheet stack (the panel and Close are uncovered there)
    const cardEdge = g.PL + g.PW / 2 + g.side * ((g.PW * sc) / 2) + tx;
    const outer = cardEdge + g.side * (g.spines ? g.n * g.step * p01 : 0); // spines: one sheet per link behind the page card
    if (g.spines && move) {
      const stage = props.menu.stage || D.menu.stage || "#101113";
      for (let i = 0; i < g.n; i++) {
        const el = this.els.spines[i];
        if (!el) continue;
        const sp = clamp01((v - 0.1 - i * 0.035) / 0.55);
        const pull = this.pulls[i] ? clamp(this.pulls[i].value, -0.2, 1.3) : 0;
        const k = 1 - (i + 1) * 0.026;
        const sci = sc * k; // a pulled sheet always clears the whole stack by Pull, whichever link it belongs to
        const expose =
          sp * (i + 1) * g.step +
          pull * (g.pull + (g.n - 1 - i) * g.step) * p01;
        const edge = cardEdge + g.side * expose;
        const cx = edge - g.side * ((g.PW * sci) / 2);
        const txi = cx - (g.PL + g.PW / 2);
        el.style.transform = `perspective(${g.persp.toFixed(0)}px) translate3d(${txi.toFixed(2)}px, 0px, 0px) scale(${sci.toFixed(5)}) rotateY(${ry.toFixed(3)}deg)`;
        el.style.opacity = String(clamp01(sp * 1.6)); // deeper sheets sit in shade; the pulled one comes into full light
        const shade =
          Math.min(0.3, 0.12 + 0.045 * i) * (1 - clamp01(pull)) * p01;
        el.style.backgroundColor = mixColor(
          tintOf(props.links[i], i),
          stage,
          shade,
        );
        const label = el.firstElementChild;
        if (label && props.spines.labels)
          label.style.opacity = String(clamp01(pull * 1.4 - 0.25));
      }
    } // the trigger hands over to Close in place; on phone the whole header leaves the peeking card
    const s = this.saved;
    const trig = this.els.trigger; // Menu and Close cross in one spot: the trigger rides on the card, so it is held at its home spot while they cross
    const pinned = move && this.anchorMatched && !!this.anchor && !this.swapOn;
    const hand = this.reduced
      ? p01
      : smooth(clamp01(v / (pinned ? HANDOFF : 0.035)));
    if (s && trig && this.swapOn) {
      // Close has taken the trigger's place and look: the trigger rests hidden until the card is home
      if (trig.style.opacity !== "0") trig.style.opacity = "0";
      if (s.head)
        s.head.style.opacity = g.phone
          ? (1 - (this.reduced ? p01 : smooth(clamp01(v / 0.3)))).toFixed(3)
          : s.headOpacity;
    } else if (s && trig) {
      this.pinTrigger(pinned && hand < 1 && v > 0); // held in place, the trigger stays solid under Close (which starts in its colors): only the labels cross
      trig.style.opacity = pinned
        ? hand >= 1
          ? "0"
          : "1"
        : (1 - hand).toFixed(3); // only the contents cross: Menu's label + lines leave while Close's arrive on one unchanging pill
      const crossing = pinned && hand > 0 && hand < 1; // overlapping, so the label never reads empty in the middle
      this.fadeKids(trig, crossing ? clamp01((1 - hand) * 1.3) : -1);
      if (this.els.close)
        this.fadeKids(this.els.close, crossing ? clamp01(hand * 1.3) : -1); // phone: the header leaves only after Menu has handed over (a fading header would thin the crossing labels)
      const lead = pinned ? HANDOFF : 0;
      if (s.head)
        s.head.style.opacity = g.phone
          ? (
              1 - (this.reduced ? p01 : smooth(clamp01((v - lead) / 0.3)))
            ).toFixed(3)
          : s.headOpacity;
    }
    const close = this.els.close;
    if (close && this.swapOn) {
      if (close.style.opacity !== "1") close.style.opacity = "1";
    } else if (close) {
      if (!move || this.anchorMatched) {
        // held handoff: Close's pill is fully there (its fill rises over the identical trigger pill), its contents fade
        close.style.opacity =
          pinned && hand > 0 ? "1" : (move ? hand : p01).toFixed(3);
        this.tintClose(
          pinned ? smooth(clamp01(v / (HANDOFF * 2.4))) : 1,
          pinned ? hand : 1,
        );
      } else {
        // Close elsewhere: it appears once the stage under it is uncovered, never over the card
        const [cx, cw] = this.closeBox;
        const open = g.side === 1 ? (cx + cw - outer) / cw : (outer - cx) / cw;
        close.style.opacity = (
          smooth(clamp01(open)) * clamp01(v / 0.2)
        ).toFixed(3);
      }
    } // panel content arrives in a short cascade, and leaves in reverse
    const count = this.items.length; // the whole cascade always completes before the spring settles
    const per = Math.min(
      clamp(num(props.motion.stagger, 0.05), 0, 0.2),
      0.32 / Math.max(1, count - 1),
    );
    const shift = this.reduced ? 0 : 24;
    for (let k = 0; k < count; k++) {
      const el = this.items[k];
      const order = num(el.dataset.stmItem, k);
      const q = clamp01((v - 0.22 - order * per) / 0.42);
      el.style.opacity = String(q); // a layer only while moving: at rest the text is painted crisp on whole pixels
      el.style.transform =
        shift && q < 1
          ? `translate3d(${(g.side * shift * (1 - q)).toFixed(2)}px, 0px, 0px)`
          : "none";
      const wc = shift && q > 0 && q < 1 ? "transform, opacity" : "auto";
      if (el.style.willChange !== wc) el.style.willChange = wc;
    }
    if (this.closeLines.length === 2) {
      // the lines meet while Close is still faint, then turn into the X
      // rolling over: the icon keeps time with the word (its own clock); otherwise it follows the card
      const lv = this.swapOn ? this.lines.value : v;
      const mm = this.reduced
        ? 1
        : this.swapOn
          ? smooth(clamp01(lv / 0.38))
          : smooth(clamp01((v - 0.1) / 0.16));
      const r = this.reduced
        ? 1
        : 1 -
          Math.pow(
            1 - clamp01(this.swapOn ? (lv - 0.28) / 0.72 : (v - 0.24) / 0.34),
            3,
          );
      this.closeLines[0].setAttribute(
        "transform",
        `rotate(${(45 * r).toFixed(2)} 12 12) translate(0 ${(3.5 * mm).toFixed(2)})`,
      );
      this.closeLines[1].setAttribute(
        "transform",
        `rotate(${(-45 * r).toFixed(2)} 12 12) translate(0 ${(-3.5 * mm).toFixed(2)})`,
      ); // a trigger opened from hover hands over its short lower line, which grows back while the lines meet
      const len = this.hoverShort ? 0.55 + 0.45 * mm : 1;
      this.closeLines[1].setAttribute("x2", (5 + 14 * len).toFixed(2));
    }
    const panel = this.els.panel;
    if (panel) {
      const sheet = this.reduced || !target;
      panel.style.backgroundColor = sheet
        ? props.menu.stage || D.menu.stage || "#101113"
        : "transparent";
      panel.style.opacity = sheet ? String(p01) : "1";
      if (sheet) {
        panel.style.clipPath = "none";
      } else {
        // the menu is uncovered by the page sliding away, never drawn on top of it
        const panelLeft = g.side === 1 ? g.VW - g.panelW : 0;
        const reveal =
          g.side === 1
            ? clamp(outer - panelLeft, 0, g.panelW)
            : clamp(g.panelW - outer, 0, g.panelW);
        panel.style.clipPath =
          g.side === 1
            ? `inset(0px 0px 0px ${reveal.toFixed(1)}px)`
            : `inset(0px ${reveal.toFixed(1)}px 0px 0px)`;
      }
    }
    const back = this.els.back;
    if (back) back.style.visibility = move ? "visible" : "hidden";
  } // ---- loop
  kick() {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }
  /** Peek progress tied to the main spring while closing (from the value at close() to the landing spot). */ linkPeek() {
    const m = this.main;
    const k = clamp01(m.value / this.mFrom);
    if (!Number.isNaN(this.peekCut) && k < 0.85 && k > 0) {
      // rebase so the lerp continues from the cut point
      this.peekFrom = this.peekTo + (this.peekCut - this.peekTo) / k;
      this.peekCut = NaN;
    }
    this.peek.value = this.peekTo + (this.peekFrom - this.peekTo) * k;
    this.peek.velocity = 0;
  }
  /** opts.peek false: light the link and pull its sheet only (touch presses never move the card) */ setHover(
    i,
    opts = {},
  ) {
    if (this.hover === i) return;
    this.hover = i;
    if (opts.peek !== false || i < 0)
      this.schedulePeek(i, opts.intent, opts.homeDelay);
    const list = this.els.list;
    if (list) {
      list.classList.toggle("stm-dim", i >= 0);
      Array.from(list.children).forEach((li, k) =>
        li.classList.toggle("is-hot", k === i),
      );
    }
    this.kick();
  } // touch has no hover: a press lights its link and pulls its sheet (after 100 ms, so scrolling never lights)
  pressStart(i, x, y) {
    this.pressStop();
    const t = this.press;
    t.i = i;
    t.x = x;
    t.y = y;
    t.timer = setTimeout(this.pressLight, 100);
  }
  pressMove(x, y) {
    const t = this.press;
    if (t.i >= 0 && Math.hypot(x - t.x, y - t.y) > 10) this.pressStop();
  }
  pressEnd() {
    const t = this.press;
    if (t.i < 0) return;
    if (t.timer) clearTimeout(t.timer);
    if (!t.lit) this.pressLight();
    t.timer = setTimeout(() => this.pressStop(), 260);
  }
  pressStop() {
    const t = this.press;
    if (t.timer) clearTimeout(t.timer);
    t.timer = 0;
    if (t.lit && this.hover === t.i) this.setHover(-1);
    t.i = -1;
    t.lit = false;
  }
  /** Release velocity in px/ms from the last 100 ms only; 0 when the finger rested before lifting. */ releaseVelocity(
    d,
    x,
    now,
  ) {
    const s = d.samples.filter(([t]) => now - t <= 100);
    const last = d.samples[d.samples.length - 1];
    if (!last || now - last[0] > 60 || s.length < 2) return 0;
    const first = s[0];
    return (x - first[1]) / Math.max(16, now - first[0]);
  } // ---- teardown
  teardown(notify = true) {
    if (!this.prepared) return;
    const s = this.saved;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("scroll", this.onScroll);
    window.removeEventListener("pageshow", this.onPageShow);
    document.removeEventListener("keydown", this.onKey, true);
    if (s) {
      const html = document.documentElement;
      html.style.overflow = s.htmlOverflow;
      html.style.paddingRight = s.htmlPadding;
      const t = s.target;
      if (t) {
        for (const p of TARGET_PROPS) {
          const val = s.style[p];
          if (val) t.style.setProperty(p, val);
          else t.style.removeProperty(p);
        }
        t.inert = s.inert;
      }
      for (const f of s.fixed) {
        for (const [p, v] of [
          ["translate", f.translate],
          ["width", f.width],
          ["height", f.height],
        ]) {
          if (v) f.el.style.setProperty(p, v);
          else f.el.style.removeProperty(p);
        }
      }
      for (const r of s.sticky) {
        if (r.translate) r.el.style.setProperty("translate", r.translate);
        else r.el.style.removeProperty("translate");
      }
      if (s.fixed.length || s.sticky.length) {
        // settle the restored values before the site's transitions come back, so nothing animates home
        void document.documentElement.offsetWidth;
        for (const f of [...s.fixed, ...s.sticky]) {
          if (f.transition) f.el.style.setProperty("transition", f.transition);
          else f.el.style.removeProperty("transition");
        }
      }
      const trig = this.els.trigger;
      if (trig) {
        trig.style.opacity = s.trigOpacity;
        this.pinTrigger(false);
        this.fadeKids(trig, -1); // the hovered look stays until the pointer really leaves the trigger (no flick while hover is re-read)
        if (trig.hasAttribute("data-stm-hover")) {
          const off = () => trig.removeAttribute("data-stm-hover");
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              let over = false;
              try {
                over = trig.matches(":hover");
              } catch {
                over = false;
              }
              if (over)
                trig.addEventListener("pointerleave", off, { once: true });
              else off();
            }),
          );
        }
      }
      this.tintClose(1);
      this.closeLook = null;
      if (s.head) s.head.style.opacity = s.headOpacity; // a chosen section: the card already shows it, so the window jumps there in the same frame (no visible scroll)
      if (this.committed && Math.abs(this.peek.target) >= 0.5) {
        const sb = html.style.scrollBehavior;
        html.style.scrollBehavior = "auto";
        window.scrollTo(
          window.scrollX,
          Math.round(window.scrollY + this.peek.target),
        );
        html.style.scrollBehavior = sb;
      }
    } // where focus goes after a section link: into that section, like a native in-page link
    const links = this.get().links;
    const land =
      this.committed && this.peekIndex >= 0 && links[this.peekIndex]
        ? sectionOf(links[this.peekIndex].link)
        : null;
    this.clearPeekTimer();
    this.committed = false;
    this.peekLinked = false;
    this.peekCut = NaN;
    this.peekIndex = -1;
    this.peek.value = 0;
    this.peek.velocity = 0;
    this.peek.target = 0;
    this.peekSynced = 0;
    this.pressStop();
    this.catcherHover = false;
    this.hoverDim.value = 0;
    this.hoverDim.velocity = 0;
    this.hoverDim.target = 0;
    this.saved = null;
    this.prepared = false;
    this.drag = null;
    this.hover = -1;
    this.main.value = 0;
    this.lines.value = 0;
    this.lines.velocity = 0;
    this.lines.target = 0;
    this.main.velocity = 0;
    this.main.target = 0;
    for (const p of this.pulls) {
      p.value = 0;
      p.velocity = 0;
    }
    const hash = this.pendingHash;
    this.pendingHash = null;
    if (notify) this.onClosed();
    if (land) focusSection(land);
    if (hash && hash.hash) {
      const el = resolveId(hash.hash);
      if (el) {
        focusSection(el);
        const y =
          el.getBoundingClientRect().top +
          window.scrollY -
          this.landingOffset(el);
        window.scrollTo({
          top: Math.max(0, y),
          behavior: this.reduced ? "auto" : "smooth",
        });
      }
    }
  }
  destroy() {
    this.clearPeekTimer();
    if (this.prepared) {
      this.main.target = 0;
      this.teardown(false);
    }
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  constructor(get, onClosed) {
    _define_property(this, "get", void 0);
    _define_property(this, "onClosed", void 0);
    /** every close path (button, Escape, card tap, drag) reports here, so React state follows at once */ _define_property(
      this,
      "onClosing",
      () => {},
    );
    _define_property(this, "main", new Spring(0));
    _define_property(this, "pulls", []);
    /** card dim while the pointer is over it, as a spring so it never jumps */ _define_property(
      this,
      "hoverDim",
      new Spring(0),
    );
    /** section preview: how far (px of page) the card has scrolled inside itself */ _define_property(
      this,
      "peek",
      new Spring(0),
    );
    _define_property(this, "peekTimer", 0);
    /** a section link was chosen: the card keeps its preview and the window lands there on close */ _define_property(
      this,
      "committed",
      false,
    );
    /** per link: its section's top inside the page (px), or null */ _define_property(
      this,
      "sections",
      [],
    );
    /** per link: the tone behind the header bar at its landing spot */ _define_property(
      this,
      "tones",
      [],
    );
    /** a long trip skips ahead once the card is visibly moving (NaN: no cut) */ _define_property(
      this,
      "peekCut",
      NaN,
    );
    /** pointer hover intent: last pointer sample over the list, to wait until it rests */ _define_property(
      this,
      "hoverSample",
      [0, 0, 0],
    );
    _define_property(this, "peekIntent", 0);
    /** the link whose section the preview is heading for (-1: where the visitor was) */ _define_property(
      this,
      "peekIndex",
      -1,
    );
    _define_property(this, "peekSynced", 0);
    /** while closing, the preview rides on the main spring so card and content land in the same frame */ _define_property(
      this,
      "peekLinked",
      false,
    );
    _define_property(this, "peekFrom", 0);
    _define_property(this, "peekTo", 0);
    _define_property(this, "mFrom", 1);
    /** height of the pinned header row: sections land just below it */ _define_property(
      this,
      "headerOffset",
      0,
    );
    /** the header row inside the card shows the state the page will have where the card is looking (null: as it was) */ _define_property(
      this,
      "onGlass",
      () => {},
    );
    _define_property(this, "hover", -1);
    _define_property(this, "press", {
      i: -1,
      x: 0,
      y: 0,
      timer: 0,
      lit: false,
    });
    _define_property(this, "anchorMatched", false);
    /** the trigger is held on its home spot right now */ _define_property(
      this,
      "trigPinned",
      false,
    );
    /** Close starts as the header's Menu (same spot, look and word) and rolls over to Close on its own clock */ _define_property(
      this,
      "swapOn",
      false,
    );
    /** the Close icon's own clock (= ↔ X) while Close rolls over: 0 = Menu lines, 1 = X */ _define_property(
      this,
      "lines",
      new Spring(0),
    );
    /** Close's own fill, text color, ring (inline), and whether a tint from the trigger replaces them now */ _define_property(
      this,
      "closeLook",
      null,
    );
    _define_property(this, "closeTinted", false);
    /** the trigger was hovered when it opened (its lower line is short): Close starts from that shape */ _define_property(
      this,
      "hoverShort",
      false,
    );
    _define_property(this, "closeBox", [0, 0]);
    _define_property(this, "pageDark", false);
    _define_property(this, "raf", 0);
    _define_property(this, "last", 0);
    _define_property(this, "prepared", false);
    _define_property(this, "reduced", false);
    _define_property(this, "saved", null);
    _define_property(this, "geo", null);
    _define_property(this, "els", { spines: [] });
    _define_property(this, "items", []);
    _define_property(this, "closeLines", []);
    _define_property(this, "drag", null);
    _define_property(this, "pendingHash", null);
    _define_property(this, "scrollY", 0);
    _define_property(this, "catcherHover", false);
    _define_property(this, "anchor", null);
    _define_property(this, "tick", (now) => {
      this.raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1e3));
      this.last = now;
      const m = this.main;
      if (!this.drag) m.step(dt); // closing lands flush at home: no overshoot past full screen
      if (!this.drag && m.target === 0 && m.value <= 0) {
        m.value = 0;
        m.velocity = 0;
      }
      const ln = this.lines;
      if (this.swapOn) {
        ln.step(dt);
        if (ln.resting) ln.snap();
      }
      const hd = this.hoverDim;
      hd.target =
        this.catcherHover && m.target === 1
          ? 1
          : m.target === 0
            ? hd.target
            : 0;
      hd.step(dt);
      let busy = !this.drag && !m.resting;
      if (this.swapOn && !ln.resting) busy = true;
      if (!hd.resting) busy = true;
      else hd.snap();
      for (let i = 0; i < this.pulls.length; i++) {
        const s = this.pulls[i];
        s.target = i === this.hover && m.target === 1 ? 1 : 0;
        s.step(dt);
        if (!s.resting) busy = true;
        else s.snap();
      }
      const pk = this.peek;
      const g = this.geo;
      let peekDone = true;
      if (this.peekLinked && m.target === 0 && !this.drag) {
        // closing: the preview follows the card's own progress
        this.linkPeek();
      } else {
        // a speed limit: several screens glide by at ~110 px per frame at most, never as a smear
        pk.step(dt, 6500); // the preview spring rests in px: a quarter pixel is still
        peekDone =
          Math.abs(pk.value - pk.target) < 0.25 && Math.abs(pk.velocity) < 2;
        if (!peekDone) busy = true;
        else pk.snap();
      }
      if (!busy && !this.drag && m.resting) m.snap(); // release the page as soon as the remaining motion is below a pixel (energy, not value)
      if (!this.drag && this.prepared && m.target === 0 && g && peekDone) {
        const travel = this.reduced
          ? 255
          : Math.abs(g.tx) + (g.VW * (1 - g.s)) / 2;
        const rest = Math.hypot(m.value, m.velocity / Math.sqrt(m.k)); // linked content travels further than the card: both must be under a pixel
        const content = this.peekLinked
          ? (rest * Math.abs(this.peekFrom - this.peekTo)) / this.mFrom
          : 0; // the icon is back to the Menu lines too, so the trigger takes over in the very same shape
        if (
          rest * travel < 0.75 &&
          content < 0.75 &&
          (!this.swapOn || ln.value < 0.01)
        ) {
          m.snap();
          if (this.peekLinked) this.linkPeek();
          this.frame();
          this.teardown();
          return;
        }
      }
      this.frame();
      if (this.drag) {
        // the card follows the pointer; preview, sheet pulls and dim keep animating underneath
        if (busy) this.raf = requestAnimationFrame(this.tick);
        return;
      }
      if (busy) {
        this.raf = requestAnimationFrame(this.tick);
        return;
      }
      if (m.target === 0 && this.prepared) this.teardown();
    });
    /** Pointer moving over the list: a pending preview waits until the pointer (nearly) rests. */ _define_property(
      this,
      "listMove",
      (e) => {
        if (e.pointerType !== "mouse") return;
        const [x0, y0, t0] = this.hoverSample;
        const t = evTime(e);
        this.hoverSample = [e.clientX, e.clientY, t];
        const speed =
          t > t0 ? Math.hypot(e.clientX - x0, e.clientY - y0) / (t - t0) : 0;
        if (
          this.peekTimer &&
          this.peekIntent &&
          speed > 0.15 &&
          this.hover >= 0
        ) {
          const intent = this.peekIntent;
          this.clearPeekTimer();
          const to = this.peekDelta(this.hover);
          const index = this.hover;
          this.peekTimer = setTimeout(() => {
            this.peekTimer = 0;
            this.peekIntent = 0;
            if (
              this.committed ||
              this.main.target !== 1 ||
              to === null ||
              this.hover !== index
            )
              return;
            this.tunePeek(to);
            this.peek.target = to;
            this.peekIndex = index;
            this.emitGlass();
            this.kick();
          }, intent);
        }
      },
    );
    _define_property(this, "pressLight", () => {
      const t = this.press;
      if (t.i >= 0 && this.main.target === 1) {
        t.lit = true;
        this.setHover(t.i, { peek: false });
      }
    }); // ---- events
    _define_property(this, "onResize", () => {
      if (!this.prepared) return;
      this.measure();
      const s = this.saved;
      const t = s ? s.target : null;
      if (t && !this.reduced) {
        // sections move with the new layout: read them untransformed, then aim the preview again
        const tf = t.style.transform;
        t.style.transform = "none";
        this.measureSections(t);
        t.style.transform = tf;
        const d =
          this.committed || this.canPeek()
            ? this.peekDelta(this.peekIndex)
            : null;
        this.peek.target = d === null ? 0 : d;
        if (d === null) this.peekIndex = -1;
        if (this.peekLinked) this.peekTo = this.peek.target;
      }
      this.measureFixed();
      this.frame();
      this.kick();
    });
    _define_property(this, "onPageShow", (e) => {
      if (!e.persisted || !this.prepared) return;
      this.main.target = 0;
      this.main.snap();
      this.teardown();
    });
    _define_property(this, "onScroll", () => {
      // something scrolled the window anyway (e.g. a smooth-scroll library): follow it
      if (!this.prepared || Math.abs(window.scrollY - this.scrollY) < 1) return;
      const ds = window.scrollY - this.scrollY;
      this.scrollY = window.scrollY;
      this.measure();
      if (!this.reduced && this.peekIndex >= 0 && !this.peekLinked) {
        // keep showing the same section: the window moved, so the preview offset moves the other way
        const d = this.peekDelta(this.peekIndex);
        if (d !== null) {
          this.peek.target = d;
          this.peek.value -= ds;
        } else {
          this.peek.target = 0;
          this.peekIndex = -1;
        }
        this.kick();
      }
      this.syncFixed();
      this.frame();
    });
    _define_property(this, "onKey", (e) => {
      if (!this.prepared || this.main.target !== 1) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        this.close();
        return;
      } // leave browser and OS tab shortcuts alone
      if (e.key !== "Tab" || e.ctrlKey || e.metaKey) return;
      const dialog = this.els.dialog;
      if (!dialog) return;
      const f = Array.from(
        dialog.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex="0"]',
        ),
      ).filter(
        (el) => el.offsetParent !== null || el.getClientRects().length > 0,
      );
      if (!f.length) {
        e.preventDefault();
        return;
      } // move focus ourselves: the same cycle in every browser (Safari's default Tab skips links)
      e.preventDefault();
      const a = document.activeElement;
      const i = a ? f.indexOf(a) : -1;
      const next = e.shiftKey
        ? i <= 0
          ? f.length - 1
          : i - 1
        : i < 0 || i >= f.length - 1
          ? 0
          : i + 1;
      f[next].focus();
    }); // swipe / drag the page card back into place
    _define_property(this, "onCatcherDown", (e) => {
      if (!this.geo || this.main.target !== 1) return;
      if (e.button !== 0) return;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // synthetic or already released pointers cannot be captured; dragging still works
      }
      this.drag = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        v0: this.main.value,
        samples: [[evTime(e), e.clientX]],
        moved: false,
      };
    });
    _define_property(this, "onCatcherMove", (e) => {
      const d = this.drag;
      const g = this.geo;
      if (!d || !g || d.id !== e.pointerId) return;
      const now = evTime(e);
      const dx = e.clientX - d.x0; // a tap is a short press in both axes; a vertical swipe on the card is not a tap
      if (Math.hypot(dx, e.clientY - d.y0) > 8) d.moved = true; // Reduce Motion: a tap still closes, but the card never follows the pointer
      if (this.reduced) return;
      const travel = Math.max(80, Math.abs(g.tx)); // dragging toward the closed position (opposite of tx) lowers progress
      const toward = -Math.sign(g.tx || -1) * dx; // past the open position the card resists like a rubber band
      const raw = d.v0 - toward / travel;
      this.main.value =
        raw > 1
          ? 1 + 0.1 * (1 - 1 / (((raw - 1) * 0.55) / 0.1 + 1))
          : Math.max(0, raw);
      this.main.velocity = 0;
      d.samples.push([now, e.clientX]);
      if (d.samples.length > 12) d.samples.shift();
      this.frame();
    });
    _define_property(this, "onCatcherUp", (e) => {
      const d = this.drag;
      const g = this.geo;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      if (!d.moved || !g || this.reduced) {
        if (!d.moved || !g) this.close();
        return;
      }
      const travel = Math.max(80, Math.abs(g.tx));
      const towardV =
        -Math.sign(g.tx || -1) * this.releaseVelocity(d, e.clientX, evTime(e)); // px per ms toward closed
      const shouldClose = this.main.value < 0.62 || towardV > 0.45; // keep the fling, but never throw the card past home or far past open
      this.main.velocity = clamp(
        (-towardV * 1e3) / travel,
        -8,
        shouldClose ? 0 : 1.5,
      );
      if (shouldClose) {
        this.close();
        return;
      }
      this.main.target = 1;
      this.tune();
      this.kick();
    }); // touch: swiping the menu back toward its side closes it, like a drawer
    _define_property(this, "swipe", null);
    _define_property(this, "onPanelDown", (e) => {
      if (
        e.pointerType === "mouse" ||
        !this.geo ||
        this.reduced ||
        this.main.target !== 1
      )
        return;
      this.swipe = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        v0: this.main.value,
      };
    });
    _define_property(this, "onPanelMove", (e) => {
      if (e.pointerType !== "mouse") this.pressMove(e.clientX, e.clientY);
      const w = this.swipe;
      if (w && !this.drag && w.id === e.pointerId) {
        const dx = e.clientX - w.x0;
        const dy = e.clientY - w.y0;
        const g = this.geo;
        const toward = g ? -Math.sign(g.tx || -1) * dx : 0;
        if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
          this.swipe = null;
          return;
        }
        if (toward > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          this.drag = {
            id: e.pointerId,
            x0: w.x0,
            y0: w.y0,
            v0: w.v0,
            samples: [[evTime(e), e.clientX]],
            moved: true,
          };
        }
      }
      if (this.drag && this.drag.id === e.pointerId) this.onCatcherMove(e);
    });
    _define_property(this, "onPanelUp", (e) => {
      this.swipe = null;
      if (this.drag && this.drag.id === e.pointerId) this.onCatcherUp(e);
    });
    _define_property(this, "onCatcherEnter", (e) => {
      if (e.pointerType === "touch") return;
      this.catcherHover = true;
      this.kick();
    });
    _define_property(this, "onCatcherLeave", () => {
      this.catcherHover = false;
      this.kick();
    });
    _define_property(this, "onCatcherCancel", () => {
      if (!this.drag) return;
      this.drag = null;
      this.main.target = 1;
      this.kick();
    });
    this.get = get;
    this.onClosed = onClosed;
    this.hoverDim.tune(0.26, 0);
    this.peek.tune(0.62, 0);
  }
}
/** Move focus into a section without scrolling (tabindex and outline are lent only until focus leaves). */ function focusSection(
  el,
) {
  const lent = !el.hasAttribute("tabindex");
  const outline = el.style.outline;
  if (lent) {
    el.setAttribute("tabindex", "-1");
    el.style.outline = "none";
    el.addEventListener(
      "blur",
      () => {
        el.removeAttribute("tabindex");
        el.style.outline = outline;
      },
      { once: true },
    );
  }
  try {
    el.focus({ preventScroll: true });
  } catch {
    // focus is best effort
  }
}
const useIsoLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect; // ---------------------------------------------------------------- icons
export { StageEngine, focusSection, useIsoLayoutEffect };
