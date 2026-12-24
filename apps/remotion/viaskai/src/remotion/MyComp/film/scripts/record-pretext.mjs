// Films the real Pretext in use, one clip per scene, for the landing film.
//
//   cd apps/pretext && pnpm dev --port 5199      (in the addison-photos repo)
//   node scripts/record-pretext.mjs               (here)
//
// Signs in with the local film test account (pretext-session.mjs), then
// drives the app like a person: moves, clicks, scrolls and types, at a
// person's pace. Writes public/pretext/clips/<scene>.webm at 1600 × 1000.
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { chromium } from "/Users/dallas/Development/addison-photos/node_modules/playwright/index.mjs";
import { SESSION, signIn } from "./pretext-session.mjs";

const APP = process.env.PRETEXT_URL ?? "http://localhost:5199";
const SIZE = { height: 1000, width: 1600 };
const OUT = new URL("../public/pretext/clips/", import.meta.url).pathname;
const TMP = new URL("../out/clip-tmp/", import.meta.url).pathname;
const PROJECT = `${APP}/#/project/RF-0569`;

/** A visible cursor and click ripple: a recording shows no real cursor. */
const CURSOR = () => {
  const style = document.createElement("style");
  style.textContent = `
    #film-cursor{position:fixed;z-index:2147483647;left:0;top:0;width:22px;height:22px;pointer-events:none;transform:translate(-3px,-2px);transition:transform 60ms}
    #film-cursor.down{transform:translate(-3px,-2px) scale(.85)}
    .film-ripple{position:fixed;z-index:2147483646;width:36px;height:36px;margin:-18px 0 0 -18px;border:3px solid #00ab8c;border-radius:50%;pointer-events:none;animation:film-ripple .5s ease-out forwards}
    @keyframes film-ripple{from{opacity:1;transform:scale(.3)}to{opacity:0;transform:scale(1.6)}}
    /* The local developer tools aren't part of the app. */
    rolemodel-dev-overlay,[data-dev-overlay],#dev-overlay-root{display:none!important}`;
  const cursor = document.createElement("div");
  cursor.id = "film-cursor";
  cursor.innerHTML =
    '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 2l7.5 19 2.6-7.6L21 10.8z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  const mount = () => {
    document.head.append(style);
    document.body.append(cursor);
  };
  if (document.body) {
    mount();
  } else {
    addEventListener("DOMContentLoaded", mount);
  }
  addEventListener(
    "mousemove",
    (e) => {
      cursor.style.left = `${e.clientX}px`;
      cursor.style.top = `${e.clientY}px`;
    },
    true
  );
  addEventListener(
    "mousedown",
    (e) => {
      cursor.classList.add("down");
      const ring = document.createElement("div");
      ring.className = "film-ripple";
      ring.style.left = `${e.clientX}px`;
      ring.style.top = `${e.clientY}px`;
      document.body.append(ring);
      setTimeout(() => ring.remove(), 600);
    },
    true
  );
  addEventListener("mouseup", () => cursor.classList.remove("down"), true);
};

const pause = (page, ms) => page.waitForTimeout(ms);

/** The cursor glides to the middle of what `target` finds. */
async function glide(page, target, steps = 28) {
  const box = await target.first().boundingBox();
  if (!box) {
    return null;
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y, { steps });
  return { x, y };
}

async function click(page, target) {
  if (await glide(page, target)) {
    await pause(page, 250);
    await target.first().click();
  }
}

/** A slow scroll where the cursor is, like a wheel turned by hand. */
async function scroll(page, dy, ticks = 18) {
  for (let i = 0; i < ticks; i += 1) {
    await page.mouse.wheel(0, dy / ticks);
    await pause(page, 40);
  }
}

async function type(page, target, text) {
  await click(page, target);
  await page.keyboard.type(text, { delay: 45 });
}

/** Each scene: where it starts, and what a person does there. */
const SCENES = {
  "0-dashboard": {
    async act(page) {
      await page.mouse.move(800, 900);
      await glide(page, page.getByText("LMX-318").first());
      await pause(page, 500);
      await glide(page, page.getByText("RA DMARD Vin Thesis").first());
      await pause(page, 500);
      await glide(page, page.getByRole("button", { name: "Open RF-0569" }));
      await pause(page, 700);
    },
    url: `${APP}/#/dashboard`,
  },
  "1-setup": {
    async act(page) {
      await page.mouse.move(250, 600);
      await scroll(page, 500);
      await pause(page, 400);
      await click(page, page.getByRole("button", { name: "View digest" }));
      await pause(page, 1600);
      await page.keyboard.press("Escape");
      await pause(page, 500);
      await page.mouse.move(800, 700, { steps: 20 });
      await scroll(page, 400);
      await pause(page, 600);
    },
    url: `${PROJECT}/setup`,
  },
  "2-results": {
    async act(page) {
      await page.mouse.move(800, 700);
      await click(page, page.getByText("Table 2").first());
      await pause(page, 900);
      await scroll(page, 450);
      await pause(page, 500);
      await click(page, page.getByRole("tab", { name: /Findings/ }));
      await pause(page, 1200);
    },
    url: `${PROJECT}/results`,
  },
  "3-evidence": {
    async act(page) {
      await page.mouse.move(800, 700);
      await click(page, page.getByRole("button", { name: /All Results/ }));
      await pause(page, 700);
      await scroll(page, 700, 26);
      await pause(page, 500);
      await click(page, page.getByRole("button", { name: /Shortlisted/ }));
      await pause(page, 1200);
    },
    url: `${PROJECT}/evidence`,
  },
  "4-full-text": {
    async act(page) {
      await page.mouse.move(800, 760);
      await scroll(page, 600, 26);
      await pause(page, 500);
      // Selects a sentence, as a person linking a passage would.
      const passage = page
        .locator("p")
        .filter({ hasText: /fulvestrant/ })
        .first();
      const box = await passage.boundingBox();
      if (box) {
        await page.mouse.move(box.x + 4, box.y + 6, { steps: 20 });
        await page.mouse.down();
        await page.mouse.move(box.x + Math.min(box.width, 520), box.y + 6, {
          steps: 30,
        });
        await page.mouse.up();
      }
      await pause(page, 1500);
    },
    url: `${PROJECT}/full-text`,
  },
  "5-drafting": {
    async act(page) {
      await page.mouse.move(800, 700);
      await click(
        page,
        page.getByRole("button", { name: "Chapter Introduction" })
      );
      await pause(page, 900);
      await scroll(page, 350);
      await click(page, page.getByRole("button", { name: /Ask Pretext/ }));
      await pause(page, 500);
      await type(
        page,
        page.getByPlaceholder(/Ask about/),
        "How do I cite the papers I linked in Full Text Review?"
      );
      await pause(page, 1200);
    },
    url: `${PROJECT}/draft`,
  },
};

await signIn();
rmSync(TMP, { force: true, recursive: true });
mkdirSync(TMP, { recursive: true });
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const only = process.argv.slice(2);
for (const [name, scene] of Object.entries(SCENES)) {
  if (only.length && !only.includes(name)) {
    continue;
  }
  const dir = `${TMP}${name}/`;
  const context = await browser.newContext({
    recordVideo: { dir, size: SIZE },
    storageState: SESSION,
    viewport: SIZE,
  });
  await context.addInitScript(CURSOR);
  const page = await context.newPage();
  await page.goto(scene.url);
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await pause(page, 1200);
  try {
    await scene.act(page);
  } catch (e) {
    console.warn(`${name}: ${e.message.split("\n")[0]}`);
  }
  await context.close();
  const [file] = readdirSync(dir).filter((f) => f.endsWith(".webm"));
  renameSync(`${dir}${file}`, `${OUT}${name}.webm`);
  console.log(`Recorded ${name}`);
}
await browser.close();
rmSync(TMP, { force: true, recursive: true });
