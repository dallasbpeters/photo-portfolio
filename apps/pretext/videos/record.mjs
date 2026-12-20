// Records a walk-through video of Pretext from a script file.
//
//   node apps/pretext/videos/record.mjs <script.json> [--look]
//
// The script is a title and a list of steps. Each step has a caption (the
// words on screen, since the videos have no voice) and the actions done while
// it shows. A pointer is drawn and moved at a person's speed, so the viewer
// can follow each click. A camera zooms in on each thing acted on and pans
// between them; the target is outlined, and a click flashes. The page is
// recorded at twice the size, so a zoomed picture stays sharp. The output is
// a 1080p MP4 in videos/out/.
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
// How far the camera goes in on an action; 1 is the whole window.
const cameraZoom = script.camera ?? 1.75;
// The page is recorded this many times larger than the video.
const DENSITY = 1.5;
// The window the page is recorded in: the video's size, DENSITY times over.
const shot = { height: size.height * DENSITY, width: size.width * DENSITY };
// The window as the page sees it: smaller than the video, so the app is drawn
// larger. The browser draws it at a higher density, which keeps pop-up lists
// in their right place (a CSS zoom on the page moves them).
const logical = {
  height: Math.round(size.height / zoom),
  width: Math.round(size.width / zoom),
};
const FPS = 30;
const out = resolve(here, "out");
mkdirSync(out, { recursive: true });

const CONTROLS =
  'button, [role="button"], a[href], [role="tab"], [role="radio"], [role="option"], [role="menuitem"], summary';
const SPECIAL = /[.*+?^${}()|[\]\\]/g;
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
  const Z = ZOOM;
  const style = document.createElement("style");
  style.textContent = \`
    #film-pointer, #film-halo, #film-ring, #film-flash, #film-box, #film-card { zoom: calc(1 / ZOOM); }
    #film-pointer { position: fixed; left: 0; top: 0; z-index: 2147483647; width: 34px; height: 34px; margin: -4px 0 0 -4px; pointer-events: none; transition: transform 0.12s ease; filter: drop-shadow(0 3px 6px rgba(0,0,0,.4)); }
    #film-pointer[data-down] { transform: scale(0.78); }
    #film-halo { position: fixed; left: 0; top: 0; z-index: 2147483645; width: 76px; height: 76px; margin: -38px 0 0 -38px; border-radius: 50%; background: rgba(255, 196, 0, 0.28); box-shadow: 0 0 0 2px rgba(255, 196, 0, 0.55); pointer-events: none; transition: transform .15s ease, background .15s ease; }
    #film-halo[data-down] { transform: scale(0.7); background: rgba(255, 196, 0, 0.6); }
    #film-ring, #film-flash { position: fixed; z-index: 2147483646; width: 120px; height: 120px; margin: -60px 0 0 -60px; border-radius: 50%; pointer-events: none; opacity: 0; }
    #film-ring { border: 6px solid #ffc400; }
    #film-flash { background: rgba(255, 196, 0, 0.55); }
    #film-ring[data-on] { animation: film-ring 0.7s cubic-bezier(.2,.7,.2,1); }
    #film-flash[data-on] { animation: film-flash 0.45s ease-out; }
    @keyframes film-ring { from { opacity: 1; transform: scale(.25); } to { opacity: 0; transform: scale(1.6); } }
    @keyframes film-flash { from { opacity: .9; transform: scale(.2); } to { opacity: 0; transform: scale(1); } }
    #film-box { position: fixed; z-index: 2147483643; box-sizing: border-box; border: 4px solid #ffc400; border-radius: 12px; box-shadow: 0 0 0 6px rgba(255, 196, 0, 0.25), 0 0 28px rgba(255, 196, 0, 0.55); pointer-events: none; opacity: 0; transition: opacity .25s ease, left .3s ease, top .3s ease, width .3s ease, height .3s ease; }
    #film-box[data-on] { opacity: 1; }
    #film-card { position: fixed; inset: 0; z-index: 2147483644; display: grid; place-content: center; gap: 20px; background: #0d22bd; color: #fff; text-align: center; font-family: Geist, system-ui, sans-serif; pointer-events: none; opacity: 0; transition: opacity .5s ease; }
    #film-card[data-on] { opacity: 1; }
    #film-card h1 { margin: 0; font: 600 128px/1.05 Literata, Georgia, serif; letter-spacing: -0.02em; }
    #film-card p { margin: 0; font-size: 44px; opacity: .8; }
  \`;
  document.documentElement.append(style);
  const make = (id, html = "") => { const el = document.createElement("div"); el.id = id; el.innerHTML = html; document.documentElement.append(el); return el; };
  const pointer = make("film-pointer", '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M4 2.5v17l4.6-4.3 3 6.6 2.7-1.2-3-6.5h6.2z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>');
  const halo = make("film-halo");
  const flash = make("film-flash");
  const box = make("film-box");
  const ring = make("film-ring");
  const card = make("film-card", "<h1></h1><p></p>");
  const again = (el) => { el.removeAttribute("data-on"); void el.offsetWidth; el.setAttribute("data-on", ""); };
  window.__film = {
    hide(off) { pointer.style.opacity = off ? "0" : "1"; halo.style.opacity = off ? "0" : "1"; if (off) box.removeAttribute("data-on"); },
    move(x, y) { for (const el of [pointer, halo]) { el.style.left = x * Z + "px"; el.style.top = y * Z + "px"; } },
    down(x, y) { pointer.setAttribute("data-down", ""); halo.setAttribute("data-down", ""); for (const el of [ring, flash]) { el.style.left = x * Z + "px"; el.style.top = y * Z + "px"; again(el); } },
    up() { pointer.removeAttribute("data-down"); halo.removeAttribute("data-down"); },
    box(r) { if (r) { box.style.left = r.x * Z - 8 + "px"; box.style.top = r.y * Z - 8 + "px"; box.style.width = r.width * Z + 16 + "px"; box.style.height = r.height * Z + 16 + "px"; box.setAttribute("data-on", ""); } else { box.removeAttribute("data-on"); } },
    card(title, sub) { if (title) { card.querySelector("h1").textContent = title; card.querySelector("p").textContent = sub || ""; card.setAttribute("data-on", ""); } else { card.removeAttribute("data-on"); } },
  };
})()`.replaceAll("ZOOM", String(zoom));

/** The element a step names: by role and name, label, placeholder, text or CSS. */
const find = (tab, t) => {
  const pick = (loc) => (t.nth === undefined ? loc.first() : loc.nth(t.nth));
  if (t.css) {
    return pick(tab.locator(t.css));
  }
  if (t.named) {
    // A control by the name it shows or is labelled with, whatever kind it is.
    const controls = tab.locator(CONTROLS);
    const exact = new RegExp(`^\\s*${t.named.replace(SPECIAL, "\\$&")}\\s*$`);
    return pick(
      controls
        .filter({ hasText: exact })
        .or(controls.and(tab.getByLabel(t.named, { exact: true })))
    );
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

/** The camera's moves and the captions, each with its time, for the edit. */
const timeline = { captions: [], moves: [] };

const film = (page, now) => {
  let at = { x: logical.width / 2, y: logical.height / 2 };
  let view = { cx: 0.5, cy: 0.5, z: 1 };
  /** The camera goes to a point (in window pixels) at a zoom, over `seconds`. */
  const camera = (x, y, z, seconds = 0.9) => {
    // Kept inside the window: a zoomed view cannot show what is past its edge.
    const edge = 0.5 / z;
    const to = {
      cx: Math.min(1 - edge, Math.max(edge, x / logical.width)),
      // A little low of the target, so the caption at the foot does not cover it.
      cy: Math.min(
        1 - edge,
        Math.max(edge, y / logical.height + (z > 1 ? 0.12 / z : 0))
      ),
      z,
    };
    if (to.cx === view.cx && to.cy === view.cy && to.z === view.z) {
      return;
    }
    const t0 = now();
    timeline.moves.push({ from: view, t0, t1: t0 + seconds, to });
    view = to;
  };
  const wide = (seconds) =>
    camera(logical.width / 2, logical.height / 2, 1, seconds);
  const ensure = () => page.evaluate(OVERLAY);
  /** The pointer travels there on an eased path, as a hand moves it. */
  const moveTo = async (x, y) => {
    await ensure();
    const steps = Math.max(
      12,
      Math.round(Math.hypot(x - at.x, y - at.y) / (18 / zoom))
    );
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
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    if (!look) {
      camera(x, y, target.zoom ?? cameraZoom);
      await page.evaluate((r) => window.__film?.box(r), box);
    }
    return { el, x, y };
  };
  const press = async (x, y) => {
    await page.evaluate(([a, b]) => window.__film?.down(a, b), [x, y]);
    await page.mouse.down();
    await page.waitForTimeout(90);
    await page.mouse.up();
    await page.evaluate(() => window.__film?.up());
  };
  return {
    caption(text) {
      const last = timeline.captions.at(-1);
      if (last && last.t1 === undefined) {
        last.t1 = now();
      }
      if (text) {
        timeline.captions.push({ t0: now(), text });
      }
    },
    async card(title, sub) {
      await ensure();
      await page.evaluate((off) => window.__film.hide(off), Boolean(title));
      await page.evaluate(([a, b]) => window.__film.card(a, b), [title, sub]);
    },
    async clearBox() {
      await page.evaluate(() => window.__film?.box(null));
    },
    async run(action) {
      if (action.goto !== undefined) {
        wide(0.6);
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
    wide,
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

const CAPTION_PAGE = (text) => `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@500;600&display=swap">
<style>
  html, body { margin: 0; width: ${size.width}px; height: ${size.height}px; background: transparent; }
  p { position: absolute; left: 50%; bottom: 64px; transform: translateX(-50%); margin: 0; max-width: 1400px;
      padding: 22px 38px; border-radius: 20px; background: rgba(10, 14, 32, 0.94); color: #fff;
      font: 600 40px/1.3 Geist, system-ui, sans-serif; text-align: center;
      box-shadow: 0 16px 48px rgba(0, 0, 0, 0.35), 0 0 0 2px rgba(255, 255, 255, 0.08); }
</style><p></p><script>document.querySelector("p").textContent = ${JSON.stringify(text)}</script>`;

/** Each caption as a clear picture the size of the video, laid over it in the edit. */
const captionPictures = async (launched, end) => {
  const ctx = await launched.newContext({
    deviceScaleFactor: 1,
    viewport: size,
  });
  const tab = await ctx.newPage();
  const made = [];
  await inTurn(timeline.captions, async (caption, index) => {
    await tab.setContent(CAPTION_PAGE(caption.text), {
      waitUntil: "networkidle",
    });
    const file = resolve(out, `.caption-${index}.png`);
    await tab.screenshot({ omitBackground: true, path: file });
    made.push({ ...caption, file, t1: caption.t1 ?? end });
  });
  await ctx.close();
  return made;
};

/** A value that eases between the camera's moves, as an ffmpeg expression of time. */
const overTime = (pick) => {
  const moves = timeline.moves.map((m) => ({
    a: Math.max(0, m.t0 - lead),
    b: Math.max(0.01, m.t1 - lead),
    from: pick(m.from),
    to: pick(m.to),
  }));
  let expr = String(moves.at(-1)?.to ?? pick({ cx: 0.5, cy: 0.5, z: 1 }));
  for (const m of moves.toReversed()) {
    const p = `((it-${m.a.toFixed(3)})/${(m.b - m.a).toFixed(3)})`;
    const eased = `(${m.from}+(${m.to - m.from})*${p}*${p}*(3-2*${p}))`;
    expr = `if(lt(it,${m.a.toFixed(3)}),${m.from},if(lt(it,${m.b.toFixed(3)}),${eased},${expr}))`;
  }
  return expr;
};

/** The recording cut, moved through by the camera, with its captions: one MP4. */
const edit = (raw, target, captions, seconds) => {
  const zoomAt = overTime((v) => v.z);
  const cx = overTime((v) => v.cx);
  const cy = overTime((v) => v.cy);
  const chain = [
    `[0:v]fps=${FPS},zoompan=z='${zoomAt}':x='max(0,min(iw-iw/zoom,(${cx})*iw-iw/zoom/2))':y='max(0,min(ih-ih/zoom,(${cy})*ih-ih/zoom/2))':d=1:s=${size.width}x${size.height}:fps=${FPS}[v0]`,
  ];
  const inputs = ["-ss", lead.toFixed(2), "-i", raw];
  captions.forEach((caption, index) => {
    const a = Math.max(0, caption.t0 - lead);
    const b = Math.max(a + 0.5, caption.t1 - lead);
    inputs.push(
      "-loop",
      "1",
      "-framerate",
      String(FPS),
      "-t",
      seconds.toFixed(2),
      "-i",
      caption.file
    );
    chain.push(
      `[${index + 1}:v]format=rgba,fade=in:st=${a.toFixed(2)}:d=0.3:alpha=1,fade=out:st=${(b - 0.3).toFixed(2)}:d=0.3:alpha=1[c${index}]`,
      `[v${index}][c${index}]overlay=0:0[v${index + 1}]`
    );
  });
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    ...inputs,
    "-filter_complex",
    chain.join(";"),
    "-map",
    `[v${captions.length}]`,
    "-t",
    seconds.toFixed(2),
    "-r",
    String(FPS),
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "18",
    "-movflags",
    "+faststart",
    target,
  ]);
};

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

const browser = await chromium.launch({
  args: [`--force-device-scale-factor=${zoom * DENSITY}`],
});
const statePath = resolve(out, ".state.json");
await signIn(browser, statePath);

const videoDir = resolve(out, ".raw");
rmSync(videoDir, { force: true, recursive: true });
const context = await browser.newContext({
  deviceScaleFactor: zoom * DENSITY,
  recordVideo: look ? undefined : { dir: videoDir, size: shot },
  storageState: statePath,
  viewport: logical,
});
// The overlay is put back after each page load.
await context.addInitScript(
  `addEventListener("DOMContentLoaded", () => ${OVERLAY})`
);
const stage = await context.newPage();
// The video starts when the page is made; what comes before the title card is cut.
const began = Date.now();
let lead = 0;
const clock = () => (Date.now() - began) / 1000;
const f = film(stage, clock);

try {
  await stage.goto(`${base}${script.start ?? "/"}`);
  await stage.waitForLoadState("networkidle");
  // Done before the title card, and so not in the video: a tips note closed, say.
  await inTurn(script.before ?? [], async (target) => {
    const el = find(stage, target);
    if (await el.isVisible().catch(() => false)) {
      await el.click();
    }
  });
  if (!look) {
    await f.card(script.title, script.subtitle);
    lead = clock() + 0.6;
    await stage.waitForTimeout(2600);
    await f.card("");
    await stage.waitForTimeout(700);
  }
  await inTurn(script.steps, async (step, index) => {
    f.caption(step.caption);
    const acts = (step.do ?? []).some(
      (a) => a.click || a.type || a.hover || a.select
    );
    if (step.wide || !acts) {
      f.wide();
    }
    await stage.waitForTimeout(look ? 0 : 900);
    await inTurn(step.do ?? [], (action) =>
      f.run(look ? { ...action, wait: 150 } : action)
    );
    await stage.waitForTimeout(look ? 300 : (step.hold ?? 1800));
    await f.clearBox();
    if (look) {
      console.log(`\n== after step ${index + 1}: ${step.caption ?? ""}`);
      console.log(JSON.stringify(await describe(stage), null, 1));
    }
  });
  if (!look) {
    f.caption("");
    f.wide(0.7);
    await stage.waitForTimeout(800);
    await f.card(
      script.end ?? script.title,
      script.endNote ?? "pretext.viask.ai"
    );
    await stage.waitForTimeout(2400);
  }
} finally {
  const video = stage.video();
  const total = clock();
  await context.close();
  if (video) {
    const name = basename(scriptPath, ".json");
    const raw = resolve(out, `${name}.webm`);
    renameSync(await video.path(), raw);
    const captions = await captionPictures(browser, total);
    edit(raw, resolve(out, `${name}.mp4`), captions, total - lead);
    if (!process.env.KEEP_RAW) {
      rmSync(raw);
    }
    for (const caption of captions) {
      rmSync(caption.file);
    }
    rmSync(videoDir, { force: true, recursive: true });
    console.log(`Saved ${resolve(out, `${name}.mp4`)}`);
    if (process.env.KEEP_RAW) {
      console.log(
        JSON.stringify(
          timeline.captions.map((c) => [
            Number((c.t0 - lead).toFixed(1)),
            c.text.slice(0, 30),
          ])
        )
      );
    }
  }
  await browser.close();
  rmSync(statePath, { force: true });
}
