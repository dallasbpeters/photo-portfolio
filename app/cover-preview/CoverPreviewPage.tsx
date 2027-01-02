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
const word = (ink: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80" viewBox="0 0 300 80"><path d="M4 8H40V72H4Z" fill="#00ab8c"/><text x="56" y="62" font-family="Arial" font-weight="700" font-size="64" fill="${ink}">demo</text></svg>`)}`;
const DOC = {
  ...EMPTY_KIT,
  logos: [
    { id: "l1", label: "On light", url: word("#080807"), chosenFor: "light", clearSpace: 0 },
    { id: "l2", label: "On dark", url: word("#f7f7f2"), chosenFor: "dark", clearSpace: 0 },
  ],
  palette: [...PALETTE, { name: "Ink", role: "", value: "#080807" }],
  typefaces: [
    { name: "Literata", ref: "g:Literata", role: "headline" },
    { name: "Geist", ref: "g:Geist", role: "body" },
    { name: "Space Mono", ref: "g:Space Mono", role: "mono" },
  ],
} as unknown as typeof EMPTY_KIT;

/** What a model might send: one object on plain ground. */
const drawn = (posted: any): Promise<string> => {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1600;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const colors = posted.colors ?? {};
  ctx.fillStyle = colors.ground ?? "#2c312b";
  ctx.fillRect(0, 0, 1600, 1600);
  const face = (color: string, points: number[][]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x = 0, y = 0] of points) {
      ctx.lineTo(x, y);
    }
    ctx.fill();
  };
  for (const [i, color] of [colors.second, colors.accent, colors.main].entries()) {
    const y = 1000 - i * 240;
    face(color ?? "#00ab8c", [[800, y - 300], [1300, y - 50], [800, y + 200], [300, y - 50]]);
    face("#080807", [[800, y + 200], [1300, y - 50], [1300, y + 50], [800, y + 300]]);
    face("#f7f7f2", [[800, y + 200], [300, y - 50], [300, y + 50], [800, y + 300]]);
  }
  return new Promise((done) =>
    canvas.toBlob((b) => done(URL.createObjectURL(b as Blob)), "image/png")
  );
};
portfolioService.uploadImageFile = (file: File) =>
  Promise.resolve({ url: URL.createObjectURL(file) });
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
  typefaces: [
    { name: "Bebas Neue", ref: "g:Bebas Neue", role: "headline", weights: [400] },
    window.location.search.includes("lost")
      ? { name: "Lost Font", ref: "g:Lost Font", role: "body", weights: [400] }
      : { name: "Public Sans", ref: "g:Public Sans", role: "body", weights: [400, 500, 700] },
  ],
  palette: [
    { name: "Forest", role: "primary", value: "#1f6b3a" },
    { name: "Violet", role: "", value: "#7a3ff2" },
    { name: "Orange", role: "accent", value: "#f0922b" },
    { name: "Plum", role: "text", value: "#2a1230" },
    { name: "Cream", role: "background", value: "#fff6e6" },
  ],
} as unknown as typeof EMPTY_KIT;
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
  title: ["Steps, hatched", "Paper crane", "Desk lamp"][i] ?? null,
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

const PRESETS: object[] = [];
const real = window.fetch.bind(window);
let seed = 10;
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes("/api/")) {
    return real(input, init);
  }
  const posted = init?.method === "POST" ? JSON.parse(String(init.body)) : null;
  if (url.endsWith("/api/brand-kits") && posted?.action === "cover") {
    await new Promise((done) => setTimeout(done, 1500));
    seed += 1;
    return json({
      height: 1440,
      model: posted.model,
      prompt: "",
      scene: `Stand-in picture ${seed}: no model is asked on this page.`,
      url: await drawn(posted),
      width: 2560,
    });
  }
  if (posted?.action === "coverStyle") {
    await new Promise((done) => setTimeout(done, 1800));
    return json({
      name: "Hatched ink",
      style:
        "Pen and ink drawing over a few flat tints, neat but made by hand. Large plain blocks with straight edges, reduced to their faces. No outlines: an edge shows only where one patch of hatching meets another. All shading is fine parallel lines at one steep angle, set closer together on darker faces and wider on lighter ones. Lines are thin, of one weight, and a little uneven at their ends. Tints are flat, with no gradient, blur or soft shadow. Seen straight on with a slight view of the tops, so depth is shallow. The weight builds from one side to the other on a clear diagonal, over a ground of long level lines. The upper third stays empty. Three tints and one dark line color in all, one tint kept for a single part.",
    });
  }
  if (posted?.action === "savePreset") {
    const preset = { id: posted.id ?? `s${PRESETS.length}`, name: posted.name, tool: posted.tool, updatedAt: "", values: posted.values };
    PRESETS.push(preset);
    return json(preset);
  }
  if (url.includes("presets=1")) {
    return json(PRESETS);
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
  localStorage.removeItem("studio:cover-theme");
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
