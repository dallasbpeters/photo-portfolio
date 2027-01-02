"use client";

import { useEffect } from "react";
import { Toaster } from "sonner";
import { NavLink } from "@/lib/nextRouterCompat";
import { ActiveBrandProvider } from "../../boards/brand/ActiveBrand";
import { StudioPanel } from "../../boards/studio/StudioPanel";
import { AgentsPanel } from "../../components/admin/AgentsPanel";
import { ConfirmProvider } from "../../components/admin/ConfirmProvider";
import { CoversPanel } from "../../components/admin/CoversPanel";
import { EMPTY_KIT } from "../../config/brandKit";
import { coverSize } from "../../config/coverScene";
import { portfolioService } from "../../services/portfolioService";
import { measureBar, SECTIONS, sectionClass } from "../spa-pages/AdminPage";

const PALETTE = [
  { name: "Blue", role: "primary", value: "#0b41e0" },
  { name: "Mint", role: "", value: "#00ab8c" },
  { name: "Yellow", role: "accent", value: "#e3c51f" },
  { name: "Muted ink", role: "text", value: "#2c312b" },
  { name: "Paper", role: "background", value: "#f7f7f2" },
  { name: "Coral", role: "", value: "#ff7a5c" },
  { name: "Sky", role: "", value: "#7fa0ff" },
  { name: "Error", role: "", value: "#a7002a" },
];
const DOC = { ...EMPTY_KIT, palette: PALETTE };
const KIT = {
  createdAt: "2026-12-31",
  doc: DOC,
  id: "11111111-1111-4111-8111-111111111111",
  inherited: [],
  name: "Demo brand",
  parentId: null,
  parentName: null,
  resolvedDoc: DOC,
  updatedAt: "2026-12-31",
  version: 1,
  versionCount: 1,
  versionId: null,
};
const OTHER_DOC = {
  ...EMPTY_KIT,
  palette: [
    { name: "Forest", role: "primary", value: "#1f6b3a" },
    { name: "Violet", role: "", value: "#7a3ff2" },
    { name: "Orange", role: "accent", value: "#f0922b" },
    { name: "Plum", role: "text", value: "#2a1230" },
    { name: "Cream", role: "background", value: "#fff6e6" },
  ],
};
const OTHER_KIT = {
  ...KIT,
  doc: OTHER_DOC,
  id: "55555555-5555-4555-8555-555555555555",
  name: "Second demo brand",
  resolvedDoc: OTHER_DOC,
};
const COLLECTION = {
  coverUrl: null,
  createdAt: "2026-12-31",
  description: null,
  id: "22222222-2222-4222-8222-222222222222",
  itemCount: 9,
  name: "Demo collection",
  updatedAt: "2026-12-31",
};

const json = (value: unknown) =>
  new Response(JSON.stringify(value), {
    headers: { "Content-Type": "application/json" },
  });

const items = Array.from({ length: 9 }, (_, i) => ({
  alt: null,
  height: 400,
  id: String(i),
  kind: "image",
  title: ["Toy cube", "Paper crane", "Desk lamp"][i] ?? null,
  url: `${window.location.origin}/demo-refs/${i + 1}.svg`,
  width: 640,
}));
const state: { agents: object[]; ready: boolean; skills: object[] } = {
  agents: [],
  ready: true,
  skills: [],
};
const skillsAnswer = (posted: Record<string, any> | null) => {
  if (posted?.action === "skills.save") {
    state.skills.push({ ...posted.skill, id: "44444444-4444-4444-8444-444444444444" });
  }
  if (posted?.action === "agents.save") {
    state.agents.push({ ...posted.agent, id: "a1", lastRunAt: null, lastSummary: null });
  }
  return json(structuredClone(state));
};

const cell = (text: string) => ({ kind: "text", text });
const PROMPTS = {
  fields: ["Title", "Brand", "Idea", "Scene", "Main Color", "Second Color", "Accent Color", "Ground Color"].map(
    (name, i) => ({ id: `f${i}`, name, type: "singleLineText" })
  ),
  primaryFieldId: "f0",
  records: [
    ["Steps to a door", "Second demo brand", "A staircase that ends at one open door.", "A wide staircase of plain blocks climbs from the lower left. At the top stands one open door, the accent.", "Forest", "Violet", "Orange", "Cream"],
    ["A row of windows", "Demo brand", "One lit window in a dark wall.", "A tall flat wall of evenly spaced windows. One window near the middle is filled: the accent.", "Mint", "Blue", "Yellow", "Muted ink"],
    ["Boxes on a belt", "Demo brand", "Plain boxes move along in a line.", "Isometric view of a long belt on one diagonal, carrying equal boxes. The last box is the accent.", "Blue", "Coral", "Yellow", "Chartreuse"],
  ].map((cells, r) => ({
    id: `r${r}`,
    values: Object.fromEntries(cells.map((text, i) => [`f${i}`, cell(text)])),
  })),
};
const PAGES = {
  fields: [
    { id: "t", name: "Title", type: "singleLineText" },
    { id: "b", name: "Body", type: "multilineText" },
    { id: "p", name: "Picture", type: "multipleAttachments" },
  ],
  primaryFieldId: "t",
  records: Array.from({ length: 12 }, (_, i) => ({
    id: `p${i}`,
    values: {
      b: cell(`Stand-in text for page ${i + 1}. It says in a sentence or two what the page is about, so there is something to read here.`),
      p: { kind: "picture", pictureId: `a${i}`, preview: `${window.location.origin}/demo-refs/${(i % 9) + 1}.svg` },
      t: cell(`Demo page ${i + 1}`),
    },
  })),
};
const airtableAnswer = (posted: Record<string, any>) => {
  switch (posted.action) {
    case "portal.airtable":
      return json({ link: { baseId: "appDemo", label: "Demo base / Pages", tableId: "tblPages" }, ready: true });
    case "portal.airtableBases":
      return json([{ id: "appDemo", name: "Demo base" }]);
    case "portal.airtableTables":
      return json([
        { fields: [], id: "tblPages", name: "Pages", primaryFieldId: "t" },
        { fields: [], id: "tblPrompts", name: "Cover Prompts", primaryFieldId: "f0" },
      ]);
    case "portal.airtableRecords":
      return json(posted.tableId === "tblPrompts" ? PROMPTS : PAGES);
    default:
      return json({ url: `${window.location.origin}/demo-refs/${(Number(String(posted.pictureId).slice(1)) % 9) + 1}.svg` });
  }
};

/** Boards and the kit's posts, kept while the page lives. */
const boards: any[] = [];
const kits: any[] = [KIT, OTHER_KIT];
const SOCIAL = { accounts: [], configured: true, token: null };
const boardAnswer = (url: string, method: string, posted: any) => {
  const id = url.split("/api/boards/")[1];
  if (!id) {
    if (method !== "POST") {
      return json(boards.map(({ items: _, ...board }) => board));
    }
    const made = { createdAt: "2027-01-01", id: crypto.randomUUID(), items: [], sources: [], title: posted.title, updatedAt: new Date().toISOString(), wires: [] };
    boards.push(made);
    return json(made);
  }
  const board = boards.find((b) => id.startsWith(b.id));
  if (method === "PATCH") {
    Object.assign(board, { items: posted.items ?? board.items, updatedAt: new Date().toISOString() });
  }
  return json(structuredClone(board));
};
const kitAnswer = (url: string, method: string, posted: any) => {
  const kit = kits.find((k) => url.includes(k.id));
  if (method === "PATCH") {
    Object.assign(kit, { doc: posted.doc, resolvedDoc: posted.doc });
  }
  return json(structuredClone(kit));
};
localStorage.setItem("cyan_admin_token", "demo");
// Nothing is uploaded from here: a finished cover stays in the page.
(portfolioService as any).uploadImageFile = (file: File) =>
  new Promise((done) => {
    const reader = new FileReader();
    reader.onload = () => done({ url: String(reader.result) });
    reader.readAsDataURL(file);
  });

/** A flat stand-in scene, drawn at any shape: a path, steps and one door. */
const standIn = (w: number, h: number, turn: number): string => {
  const k = Math.min(w, h);
  const [ground, main, second, accent] = turn % 2 ? ["#2c312b", "#0b41e0", "#00ab8c", "#e3c51f"] : ["#f1eee7", "#0b41e0", "#7fa0ff", "#e3c51f"];
  const x = w / 2;
  const y = h / 2;
  const u = k / 20;
  const steps = Array.from({ length: 6 }, (_, i) => {
    const half = u * (3 + i * 0.9);
    const top = y + u * (2 + i * 1.1);
    return `<path d="M${x - half} ${top}h${half * 2}l${u * 0.9} ${u * 1.1}h${-(half * 2 + u * 1.8)}z" fill="${i % 2 ? second : main}"/>`;
  }).join("");
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${ground}"/><path d="M${x - u * 4} ${y - u * 7}h${u * 8}v${u * 9}h${-u * 8}z" fill="${main}"/><path d="M${x - u * 2.2} ${y - u * 5}h${u * 4.4}v${u * 7}h${-u * 4.4}z" fill="${accent}"/><path d="M${x - u * 2.2} ${y - u * 5}l${-u * 2.4} ${-u * 1}v${u * 9.4}l${u * 2.4} ${-u * 1.4}z" fill="${second}"/>${steps}</svg>`)}`;
};

const asData = async (url: string): Promise<string> => {
  const blob = await (await fetch(url)).blob();
  return await new Promise((done) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.readAsDataURL(blob);
  });
};
/** As the models that draw pictures answer, so a cut-out can be made of it. */
const asPng = async (svg: string, w: number, h: number, model: string): Promise<string> => {
  if (!["gpt", "nano"].includes(model)) {
    return svg;
  }
  const img = new Image();
  await new Promise((done) => {
    img.onload = done;
    img.src = svg;
  });
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/png");
};
/** A stand-in for a change: the cover, with the pictures it went by put on it. */
const changedIn = async (posted: any, w: number, h: number): Promise<string> => {
  const base = await asData(posted.changeUrl);
  const refs = await Promise.all(posted.references.map((r: any) => asData(r.url)));
  const s = Math.min(w, h) * 0.3;
  const on = refs.map((r, i) => `<image href="${r}" x="${w * 0.06 + i * s * 1.1}" y="${h - s * 1.15}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid slice"/>`).join("");
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image href="${base}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>${on}</svg>`)}`;
};

const real = window.fetch.bind(window);
let seed = 10;
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes("/api/")) {
    return real(input, init);
  }
  const method = init?.method ?? "GET";
  const sent = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  const posted = method === "POST" ? sent : null;
  if (url.includes("/api/boards/print-pdf")) {
    // No print server here: the sheet it would get, shown instead.
    const { heightIn, widthIn, bleedIn, marksIn, html } = sent;
    const w = widthIn + 2 * (bleedIn + marksIn);
    const h = heightIn + 2 * (bleedIn + marksIn);
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;inset:0;z-index:99999;background:#888;overflow:hidden";
    const fits = Math.min(window.innerWidth / (w * 96), (window.innerHeight - 30) / (h * 96));
    box.innerHTML = `<p style="margin:4px;color:#000">Sheet: ${widthIn} x ${heightIn} in, bleed ${bleedIn}, marks ${marksIn}</p>`;
    const page = document.createElement("iframe");
    page.srcdoc = html;
    page.style.cssText = `border:0;background:#fff;width:${w * 96}px;height:${h * 96}px;transform:scale(${fits});transform-origin:0 0`;
    box.append(page);
    document.body.append(box);
    return new Response("{}", { status: 503 });
  }
  if (url.includes("/api/boards")) {
    return boardAnswer(url, method, sent);
  }
  if (url.includes("/api/brand-kits/") && posted?.action?.startsWith("social")) {
    return json(posted.action === "social" ? SOCIAL : { posts: [] });
  }
  if (url.includes("/api/brand-kits/") && method !== "POST") {
    return kitAnswer(url, method, sent);
  }
  if (url.endsWith("/api/brand-kits") && posted?.action === "cover") {
    await new Promise((done) => setTimeout(done, 4000));
    seed += 1;
    console.info("COVER ASK", JSON.stringify({ ...posted, changeUrl: posted.changeUrl?.slice(0, 40), references: posted.references.map((r: any) => ({ ...r, url: r.url.slice(0, 60) })) }));
    (window as any).lastAsk = posted;
    const size = coverSize(posted.size);
    const big = Math.min(1, 2400 / Math.max(size.w, size.h));
    const [w, h] = [Math.round(size.w * big), Math.round(size.h * big)];
    return json({
      height: h,
      model: posted.model,
      prompt: "",
      scene: `A stand-in drawing (${seed}): this page asks no model.`,
      url: await asPng(posted.changeUrl ? await changedIn(posted, w, h) : standIn(w, h, seed), w, h, posted.model),
      width: w,
    });
  }
  if (url.endsWith("/api/brand-kits")) {
    return json([KIT, OTHER_KIT]);
  }
  if (url.includes("skills=1") || /^(skills|agents)\./.test(posted?.action ?? "")) {
    return skillsAnswer(posted);
  }
  if (String(posted?.action).startsWith("portal.airtable")) {
    return airtableAnswer(posted);
  }
  if (url.endsWith("/api/collections") && posted) {
    return json({ ...COLLECTION, id: "33333333-3333-4333-8333-333333333333", name: posted.name });
  }
  if (url.endsWith("/api/collections")) {
    return json([COLLECTION]);
  }
  if (url.includes("/api/collections/")) {
    return json({ ...COLLECTION, items });
  }
  return json([]);
};
localStorage.setItem("board-brand:covers", KIT.id);
if (!window.location.search.includes("keep")) {
  localStorage.removeItem("studio:story-covers");
  localStorage.removeItem("studio:cover-bar");
}
localStorage.removeItem("covers:collection");

/** ?touch: the styles a finger gets, which a desktop browser won't apply. */
const asTouch = () => {
  const visit = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule) {
        const text = rule.media.mediaText;
        if (text.includes("pointer: coarse")) {
          rule.media.mediaText = "all";
        } else if (text.includes("pointer: fine") || text.includes("hover: hover")) {
          rule.media.mediaText = "not all";
        }
      }
      if ("cssRules" in rule) {
        visit((rule as CSSGroupingRule).cssRules);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      visit(sheet.cssRules);
    } catch {
      // Another site's sheet can't be read.
    }
  }
};

/** ?keyboard: what a phone says is left of the screen with its keyboard up. */
if (window.location.search.includes("keyboard")) {
  const seen = new EventTarget();
  Object.assign(seen, { height: 844 - 336, offsetTop: 0, scale: 1, width: 390 });
  Object.defineProperty(window, "visualViewport", { value: seen });
}
document.head.insertAdjacentHTML(
  "beforeend",
  "<style>vercel-live-feedback{display:none!important}</style>"
);

/** ?phones: the page at a phone's real widths, side by side. */
function Phones() {
  const more = new URLSearchParams(window.location.search).get("phones") ?? "";
  const one = (width: number, height: number, also = "") => (
    <iframe
      key={`${width}${also}`}
      src={`/cover-preview?touch&keep${also}`}
      style={{ background: "#000", border: 0, height, width }}
      title={`${width}${also}`}
    />
  );
  return (
    <div style={{ background: "#555", display: "flex", gap: 24, padding: 16 }}>
      {one(390, 844)}
      {more ? one(390, 844, "&b") : one(375, 667)}
      {one(390, 844, more ? "&c" : "&keyboard")}
    </div>
  );
}

export function CoverPreviewPage() {
  useEffect(() => {
    document.documentElement.classList.add("admin-rail");
    if (window.location.search.includes("touch")) {
      setTimeout(asTouch, 1500);
    }
  }, []);
  if (window.location.search.includes("phones")) {
    return <Phones />;
  }
  if (window.location.search.includes("studio")) {
    return (
      <ActiveBrandProvider boardId="covers">
        <div className="board-fixed">
          <StudioPanel
            initialTool="story-covers"
            onAdd={() => undefined}
            onClose={() => undefined}
          />
        </div>
      </ActiveBrandProvider>
    );
  }
  return (
    <div className="page admin-page admin-page--rail">
      <Toaster position="top-center" theme="dark" />
      <nav className="hairline admin-page__bar" ref={measureBar}>
        <div className="row admin-page__bar-inner row--between">
          <h1 className="admin-page__title">Demo Admin</h1>
        </div>
      </nav>
      <nav aria-label="Admin sections" className="admin-page__rail">
        {SECTIONS.map((s) => (
          <NavLink
            className={() => sectionClass({
                isActive:
                  s.label ===
                  (window.location.search.includes("agents") ? "Agents" : "Covers"),
              })}
            key={s.to}
            to={s.to}
          >
            {s.label}
          </NavLink>
        ))}
      </nav>
      <main className="admin-page__main">
        {window.location.search.includes("agents") ? <AgentsPanel /> : <ConfirmProvider><CoversPanel /></ConfirmProvider>}
      </main>
    </div>
  );
}
