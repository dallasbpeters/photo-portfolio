// Records a walk-through video of Pretext from a script file.
//
//   node apps/pretext/videos/record.mjs <script.json> [--look]
//
// The script is a title and a list of steps. Each step has a caption (the
// words on screen, since the videos have no voice) and the actions done while
// it shows. A pointer is drawn and moved at a person's speed, so the viewer
// can follow each click. The output is an MP4 in videos/out/.
//
// --look does not record: it runs the steps and prints what is on screen
// after each one (buttons, fields, headings), to write the next steps by.
//
// It signs in to the LOCAL app with the local test account kept in
// .local/auth/film-test-account.txt. It never uses a real account.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const [scriptPath, flag] = process.argv.slice(2);
if (!scriptPath) {
  throw new Error("Usage: record.mjs <script.json> [--look]");
}
const look = flag === "--look";
const script = JSON.parse(readFileSync(scriptPath, "utf8"));
const base = process.env.PRETEXT_URL ?? "http://localhost:5180";
const size = script.size ?? { height: 1080, width: 1920 };
// The app is drawn larger, so a 1080p video reads well on a small screen.
const zoom = script.zoom ?? 1.5;
const out = resolve(here, "out");
mkdirSync(out, { recursive: true });

const EMAIL_LABEL = /email/i;
const PASSWORD_LABEL = /password/i;
const SIGN_IN_NAME = /sign in/i;

/** Does the work for each item in turn: the next starts when the last is done. */
const inTurn = (items, work) =>
  items.reduce(async (before, item, index) => {
    await before;
    await work(item, index);
  }, Promise.resolve());

const account = () => {
  const text = readFileSync(
    resolve(here, "../.local/auth/film-test-account.txt"),
    "utf8"
  );
  const read = (key) =>
    new RegExp(`^${key}:\\s*(.+)$`, "m").exec(text)?.[1]?.trim() ?? "";
  return { email: read("email"), password: read("password") };
};

/** The pointer, the caption bar and the title card, drawn over the page. */
const OVERLAY = `(() => {
  if (window.__film) return;
  document.documentElement.style.zoom = String(ZOOM);
  const style = document.createElement("style");
  style.textContent = \`
    #film-pointer, #film-ring, #film-caption, #film-card { zoom: calc(1 / ZOOM); }
    #film-pointer { position: fixed; left: 0; top: 0; z-index: 2147483647; width: 28px; height: 28px; margin: -3px 0 0 -3px; pointer-events: none; transition: transform 0.12s ease; filter: drop-shadow(0 2px 4px rgba(0,0,0,.35)); }
    #film-pointer[data-down] { transform: scale(0.82); }
    #film-ring { position: fixed; z-index: 2147483646; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; border: 3px solid #2853dd; pointer-events: none; opacity: 0; }
    #film-ring[data-on] { animation: film-ring 0.55s ease-out; }
    @keyframes film-ring { from { opacity: .9; transform: scale(.3); } to { opacity: 0; transform: scale(1.5); } }
    #film-caption { position: fixed; left: 50%; bottom: 56px; z-index: 2147483645; max-width: 1200px; transform: translate(-50%, 12px); padding: 18px 30px; border-radius: 16px; background: rgba(12, 16, 32, 0.92); color: #fff; font: 500 30px/1.35 Geist, system-ui, sans-serif; text-align: center; pointer-events: none; opacity: 0; transition: opacity .35s ease, transform .35s ease; box-shadow: 0 12px 40px rgba(0,0,0,.3); }
    #film-caption[data-on] { opacity: 1; transform: translate(-50%, 0); }
    #film-card { position: fixed; inset: 0; z-index: 2147483644; display: grid; place-content: center; gap: 20px; background: #0d22bd; color: #fff; text-align: center; font-family: Geist, system-ui, sans-serif; pointer-events: none; opacity: 0; transition: opacity .5s ease; }
    #film-card[data-on] { opacity: 1; }
    #film-card h1 { margin: 0; font: 600 84px/1.05 Literata, Georgia, serif; letter-spacing: -0.02em; }
    #film-card p { margin: 0; font-size: 32px; opacity: .8; }
  \`;
  document.documentElement.append(style);
  const make = (id, html = "") => { const el = document.createElement("div"); el.id = id; el.innerHTML = html; document.documentElement.append(el); return el; };
  const pointer = make("film-pointer", '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 2.5v17l4.6-4.3 3 6.6 2.7-1.2-3-6.5h6.2z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>');
  const ring = make("film-ring");
  const caption = make("film-caption");
  const card = make("film-card", "<h1></h1><p></p>");
  window.__film = {
    hide(off) { pointer.style.opacity = off ? "0" : "1"; },
    move(x, y) { pointer.style.left = x + "px"; pointer.style.top = y + "px"; },
    down(x, y) { pointer.setAttribute("data-down", ""); ring.style.left = x + "px"; ring.style.top = y + "px"; ring.removeAttribute("data-on"); void ring.offsetWidth; ring.setAttribute("data-on", ""); },
    up() { pointer.removeAttribute("data-down"); },
    caption(text) { if (text) { caption.textContent = text; caption.setAttribute("data-on", ""); } else { caption.removeAttribute("data-on"); } },
    card(title, sub) { if (title) { card.querySelector("h1").textContent = title; card.querySelector("p").textContent = sub || ""; card.setAttribute("data-on", ""); } else { card.removeAttribute("data-on"); } },
  };
})()`.replaceAll("ZOOM", String(zoom));

/** The element a step names: by role and name, label, placeholder, text or CSS. */
const find = (tab, t) => {
  const pick = (loc) => (t.nth === undefined ? loc.first() : loc.nth(t.nth));
  if (t.css) {
    return pick(tab.locator(t.css));
  }
  if (t.role) {
    return pick(tab.getByRole(t.role, { exact: t.exact, name: t.name }));
  }
  if (t.label) {
    return pick(tab.getByLabel(t.label, { exact: t.exact }));
  }
  if (t.placeholder) {
    return pick(tab.getByPlaceholder(t.placeholder));
  }
  return pick(tab.getByText(t.text, { exact: t.exact }));
};

const film = (page) => {
  let at = { x: size.width / 2, y: size.height / 2 };
  const ensure = () => page.evaluate(OVERLAY);
  /** The pointer travels there on an eased path, as a hand moves it. */
  const moveTo = async (x, y) => {
    await ensure();
    const steps = Math.max(12, Math.round(Math.hypot(x - at.x, y - at.y) / 18));
    const counts = Array.from({ length: steps }, (_, n) => n + 1);
    await inTurn(counts, async (i) => {
      const k = i / steps;
      const ease = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const px = at.x + (x - at.x) * ease;
      const py = at.y + (y - at.y) * ease;
      await page.mouse.move(px, py);
      await page.evaluate(([a, b]) => window.__film?.move(a, b), [px, py]);
      await page.waitForTimeout(12);
    });
    at = { x, y };
  };
  const center = async (target) => {
    const el = find(page, target);
    await el.waitFor({ state: "visible", timeout: 15_000 });
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const box = await el.boundingBox();
    return { el, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const press = async (x, y) => {
    await page.evaluate(([a, b]) => window.__film?.down(a, b), [x, y]);
    await page.mouse.down();
    await page.waitForTimeout(90);
    await page.mouse.up();
    await page.evaluate(() => window.__film?.up());
  };
  return {
    async caption(text) {
      await ensure();
      await page.evaluate((t) => window.__film.caption(t), text ?? "");
    },
    async card(title, sub) {
      await ensure();
      await page.evaluate((off) => window.__film.hide(off), Boolean(title));
      await page.evaluate(([a, b]) => window.__film.card(a, b), [title, sub]);
    },
    async run(action) {
      if (action.goto !== undefined) {
        await page.goto(`${base}${action.goto}`);
        await page.waitForLoadState("networkidle");
      } else if (action.click) {
        const { x, y } = await center(action.click);
        await moveTo(x, y);
        await page.waitForTimeout(220);
        await press(x, y);
      } else if (action.hover) {
        const { x, y } = await center(action.hover);
        await moveTo(x, y);
      } else if (action.type) {
        const { el, x, y } = await center(action.type);
        await moveTo(x, y);
        await press(x, y);
        if (action.clear) {
          await el.fill("");
        }
        await el.pressSequentially(action.text, { delay: action.delay ?? 55 });
      } else if (action.select) {
        const { el, x, y } = await center(action.select);
        await moveTo(x, y);
        await page.waitForTimeout(200);
        await el.selectOption(action.option);
      } else if (action.key) {
        await page.keyboard.press(action.key);
      } else if (action.scroll !== undefined) {
        await page.mouse.wheel(0, action.scroll);
      }
      await page.waitForTimeout(action.wait ?? 500);
    },
  };
};

/** What the screen offers now: to write the next steps by. */
const describe = (tab) =>
  tab.evaluate(() => {
    const seen = (el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.height > 0 &&
        getComputedStyle(el).visibility !== "hidden"
      );
    };
    const text = (el) =>
      (el.getAttribute("aria-label") || el.textContent || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 60);
    const list = (sel) =>
      [...document.querySelectorAll(sel)]
        .filter(seen)
        .map(text)
        .filter(Boolean);
    const fields = [...document.querySelectorAll("input, textarea, select")]
      .filter(seen)
      .map((el) => {
        const label =
          el.labels?.[0]?.textContent ||
          el.getAttribute("aria-label") ||
          el.getAttribute("placeholder") ||
          el.name;
        return `${el.tagName.toLowerCase()}${el.type ? `:${el.type}` : ""} "${(label || "").replace(/\s+/g, " ").trim().slice(0, 50)}"`;
      });
    return {
      buttons: [
        ...new Set(
          list(
            'button, [role="button"], a[href], [role="tab"], [role="radio"], [role="option"]'
          )
        ),
      ].slice(0, 60),
      fields: fields.slice(0, 30),
      headings: list("h1, h2, h3").slice(0, 14),
      url: location.hash || location.pathname,
    };
  });

const signIn = async (launched, savePath) => {
  const context = await launched.newContext({ viewport: size });
  const page = await context.newPage();
  const { email, password } = account();
  await page.goto(`${base}/#/login`);
  await page.getByLabel(EMAIL_LABEL).first().fill(email);
  await page.getByLabel(PASSWORD_LABEL).first().fill(password);
  await page.getByRole("button", { name: SIGN_IN_NAME }).first().click();
  await page.waitForFunction(() => !location.hash.includes("login"), null, {
    timeout: 20_000,
  });
  await page.waitForLoadState("networkidle");
  await context.storageState({ path: savePath });
  await context.close();
};

const browser = await chromium.launch();
const statePath = resolve(out, ".state.json");
await signIn(browser, statePath);

const videoDir = resolve(out, ".raw");
rmSync(videoDir, { force: true, recursive: true });
const context = await browser.newContext({
  recordVideo: look ? undefined : { dir: videoDir, size },
  storageState: statePath,
  viewport: size,
});
// The overlay is put back after each page load.
await context.addInitScript(
  `addEventListener("DOMContentLoaded", () => ${OVERLAY})`
);
const stage = await context.newPage();
// The video starts when the page is made; what comes before the title card is cut.
const began = Date.now();
let lead = 0;
const f = film(stage);

try {
  await stage.goto(`${base}${script.start ?? "/"}`);
  await stage.waitForLoadState("networkidle");
  if (!look) {
    await f.card(script.title, script.subtitle);
    lead = (Date.now() - began) / 1000 + 0.6;
    await stage.waitForTimeout(2600);
    await f.card("");
    await stage.waitForTimeout(700);
  }
  await inTurn(script.steps, async (step, index) => {
    await f.caption(step.caption);
    await stage.waitForTimeout(look ? 0 : 900);
    await inTurn(step.do ?? [], (action) =>
      f.run(look ? { ...action, wait: 150 } : action)
    );
    await stage.waitForTimeout(look ? 300 : (step.hold ?? 1800));
    if (look) {
      console.log(`\n== after step ${index + 1}: ${step.caption ?? ""}`);
      console.log(JSON.stringify(await describe(stage), null, 1));
    }
  });
  if (!look) {
    await f.caption("");
    await f.card(
      script.end ?? script.title,
      script.endNote ?? "pretext.viask.ai"
    );
    await stage.waitForTimeout(2400);
  }
} finally {
  const video = stage.video();
  await context.close();
  await browser.close();
  rmSync(statePath, { force: true });
  if (video) {
    const name = basename(scriptPath, ".json");
    const raw = resolve(out, `${name}.webm`);
    renameSync(await video.path(), raw);
    execFileSync("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-ss",
      lead.toFixed(2),
      "-i",
      raw,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "20",
      "-movflags",
      "+faststart",
      resolve(out, `${name}.mp4`),
    ]);
    rmSync(raw);
    rmSync(videoDir, { force: true, recursive: true });
    console.log(`Saved ${resolve(out, `${name}.mp4`)}`);
  }
}
