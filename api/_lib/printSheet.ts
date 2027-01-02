import { PDFDocument } from "pdf-lib";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { launch } from "./screenshot.js";

/**
 * A print-ready sheet as a vector PDF, printed by a real browser.
 *
 * The page arrives as HTML built in the frame editor (boards/creative/
 * printHtml.ts): type as live text with its fonts embedded, shapes as paths,
 * pictures as the pictures themselves. Chromium's PDF output keeps all of it
 * that way, so nothing is flattened to pixels the way a canvas export would.
 *
 * Chromium has no idea where a sheet is cut, so the boxes print software
 * reads (TrimBox, BleedBox) are written in afterwards.
 */

export interface SheetSpec {
  bleedIn: number;
  heightIn: number;
  /** The margin outside the bleed that carries the crop marks. */
  marksIn: number;
  widthIn: number;
}

const PT = 72;
const NAV_TIMEOUT_MS = 20_000;
const LOAD_GRACE_MS = 15_000;
/** The longest side printed: a retractable banner is 80 inches tall. */
const MAX_SIDE_IN = 84;

const finite = (n: unknown, min: number, max: number): number | null =>
  typeof n === "number" && Number.isFinite(n) && n >= min && n <= max
    ? n
    : null;

/** The sheet the request asks for, or null when it isn't a sane one. */
export const sheetSpecFrom = (
  raw: Record<string, unknown>
): SheetSpec | null => {
  const widthIn = finite(raw.widthIn, 0.5, MAX_SIDE_IN);
  const heightIn = finite(raw.heightIn, 0.5, MAX_SIDE_IN);
  const bleedIn = finite(raw.bleedIn ?? 0, 0, 1);
  const marksIn = finite(raw.marksIn ?? 0, 0, 1);
  if (
    widthIn === null ||
    heightIn === null ||
    bleedIn === null ||
    marksIn === null
  ) {
    return null;
  }
  return { bleedIn, heightIn, marksIn, widthIn };
};

/** The whole sheet: trim, bleed both sides, and the marks margin. */
export const sheetSize = (spec: SheetSpec) => ({
  heightIn: spec.heightIn + 2 * (spec.bleedIn + spec.marksIn),
  widthIn: spec.widthIn + 2 * (spec.bleedIn + spec.marksIn),
});

/**
 * TrimBox, BleedBox and CropBox on every page, in points from the sheet's
 * lower left; the boxes are centred, so up and down don't matter.
 */
export const setPrintBoxes = async (
  pdf: Uint8Array,
  spec: SheetSpec
): Promise<Uint8Array> => {
  const doc = await PDFDocument.load(pdf);
  const trimAt = (spec.marksIn + spec.bleedIn) * PT;
  const bleedAt = spec.marksIn * PT;
  for (const page of doc.getPages()) {
    const { width, height } = page.getMediaBox();
    page.setBleedBox(
      bleedAt,
      bleedAt,
      width - 2 * bleedAt,
      height - 2 * bleedAt
    );
    page.setTrimBox(trimAt, trimAt, width - 2 * trimAt, height - 2 * trimAt);
  }
  return doc.save({ useObjectStreams: false });
};

/**
 * Prints the sheet. The page is served at the editor's own origin (the
 * request is answered here, nothing is fetched from the site), so font
 * services that only serve a site's own pages, Adobe Fonts among them,
 * serve this one too.
 */
/**
 * Where a client's print may load from: this site, Blob storage and the font
 * and picture hosts a design uses. Nothing else, so a sheet a client wrote
 * cannot make the server's browser reach anything private.
 */
const OPEN_HOSTS = [
  ".public.blob.vercel-storage.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "use.typekit.net",
  "p.typekit.net",
  "cdn.sanity.io",
  "images.unsplash.com",
];

export const mayLoad = (address: string, origin: string): boolean => {
  if (address.startsWith("data:") || address.startsWith("blob:")) {
    return true;
  }
  try {
    const url = new URL(address);
    if (url.origin === origin) {
      return true;
    }
    return (
      url.protocol === "https:" &&
      OPEN_HOSTS.some((host) =>
        host.startsWith(".")
          ? url.hostname.endsWith(host)
          : url.hostname === host
      )
    );
  } catch {
    return false;
  }
};

export interface SheetOptions {
  /** A client's print: only the hosts in OPEN_HOSTS load. */
  lockNetwork?: boolean;
}

/** The longest the fonts and pictures are waited for before printing. */
const READY_MS = 15_000;
/** The longest one print may take: past it, it fails and the next one runs. */
const PRINT_MS = 120_000;

/** `job`, or a rejection after `ms`: a hung step never holds the queue. */
const within = <T>(job: Promise<T>, ms: number, what: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} took too long`)), ms);
  });
  return Promise.race([job, late]).finally(() => clearTimeout(timer));
};

export const renderSheetPdf = (
  html: string,
  origin: string,
  spec: SheetSpec,
  options: SheetOptions = {}
): Promise<Uint8Array> =>
  oneAtATime(() =>
    within(
      printSheet(html, origin, spec, options),
      PRINT_MS,
      "The print"
    ).catch((e) => {
      // A print that hung may have left the browser stuck: start fresh.
      dropBrowser();
      throw e;
    })
  );

/**
 * One instance answers several requests at once, and each Chromium needs
 * most of its memory: two at a time ran it out, and both crashed. Prints
 * wait their turn instead.
 */
let queue: Promise<unknown> = Promise.resolve();
export const oneAtATime = <T>(job: () => Promise<T>): Promise<T> => {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
};

/**
 * One browser per warm instance, shared by the prints that follow: starting
 * Chromium is most of a print's time. A browser that has crashed or closed
 * is started again for the next print.
 *
 * Its one context is shared too, and never closed. The serverless Chromium
 * runs as a single process, and closing a context there kills the browser
 * while it still says it is connected: with a context per print, every
 * second print died on its first page ("Target page, context or browser has
 * been closed"). Each print opens a page in the shared context and closes
 * only that page.
 */
interface Press {
  browser: Browser;
  context: BrowserContext;
}
let warm: Promise<Press> | null = null;
const startPress = async (): Promise<Press> => {
  const browser = await launch({ graphics: false });
  // No service workers: nothing one sheet starts outlives its page.
  const context = await browser.newContext({ serviceWorkers: "block" });
  return { browser, context };
};
const printPress = async (): Promise<Press> => {
  if (warm) {
    const press = await warm.catch(() => null);
    if (press?.browser.isConnected()) {
      return press;
    }
  }
  warm = startPress();
  return warm;
};
/** Not waited for: a browser that has hung may never finish closing. */
const dropBrowser = () => {
  const was = warm;
  warm = null;
  was?.then((press) => press.browser.close()).catch(() => undefined);
};

/** The longest a warm browser gets to open a page before a fresh one starts. */
const OPEN_MS = 10_000;

/**
 * A page for one print. A warm browser can be dead without saying so (the
 * instance slept between prints, or the last print crashed it): if it will
 * not open a page promptly, the print starts a fresh browser instead of
 * failing.
 */
const openSheetPage = async (): Promise<Page> => {
  const reused = warm !== null;
  try {
    const { context } = await printPress();
    return await within(context.newPage(), OPEN_MS, "Opening the page");
  } catch (e) {
    dropBrowser();
    if (!reused) {
      throw e;
    }
    const { context } = await printPress();
    return context.newPage();
  }
};

const printSheet = async (
  html: string,
  origin: string,
  spec: SheetSpec,
  { lockNetwork = false }: SheetOptions
): Promise<Uint8Array> => {
  const sheet = sheetSize(spec);
  const page = await openSheetPage();
  try {
    // The context is shared: one print's cookies are not the next one's.
    await page.context().clearCookies();
    await page.setViewportSize({
      height: Math.round(sheet.heightIn * 96),
      width: Math.round(sheet.widthIn * 96),
    });
    if (lockNetwork) {
      // On the page, not the shared context, so it ends with this print. The
      // sheet itself is answered by the route below, which wins.
      await page.route("**/*", (route) =>
        mayLoad(route.request().url(), origin)
          ? route.continue()
          : route.abort("blockedbyclient")
      );
    }
    const address = `${origin}/__print-sheet`;
    await page.route(address, (route) =>
      route.fulfill({ body: html, contentType: "text/html; charset=utf-8" })
    );
    await page.goto(address, {
      timeout: NAV_TIMEOUT_MS,
      waitUntil: "domcontentloaded",
    });
    await page
      .waitForLoadState("networkidle", { timeout: LOAD_GRACE_MS })
      .catch(() => undefined);
    // A font or picture that never arrives (a client's print blocks other
    // hosts) prints without it, never holding the print forever.
    await within(
      page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images].map((img) => img.decode().catch(() => undefined))
        );
      }),
      READY_MS,
      "Loading the fonts and pictures"
    ).catch(() => undefined);
    const pdf = await page.pdf({
      height: `${sheet.heightIn}in`,
      printBackground: true,
      width: `${sheet.widthIn}in`,
    });
    return setPrintBoxes(pdf, spec);
  } catch (e) {
    // A crash can leave the browser half alive: the next print starts fresh.
    dropBrowser();
    throw e;
  } finally {
    await page.close().catch(() => undefined);
  }
};
