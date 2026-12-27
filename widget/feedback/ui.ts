import type {
  FeedbackConfig,
  FeedbackThread,
  FeedbackUser,
} from "../../config/webFeedback";
import { type Api, FeedbackError, makeApi } from "./api";
import { signInWithPopup, tokenStore } from "./auth";
import { captureView } from "./capture";
import { h, icons, inkOn } from "./dom";
import { type Picked, pickSpot } from "./picker";
import { drawPins, type PinSpot } from "./pins";
import { CSS } from "./styles";
import {
  composeBody,
  composeFoot,
  type Draft,
  head,
  listBody,
  listFoot,
  signedOutBody,
  threadBody,
  threadFoot,
} from "./views";

/**
 * The feedback widget on a client's page: a button at the bottom right
 * that opens a panel of the page's comments, pins where they were left,
 * and a way to add one by clicking a spot or dragging a box.
 */

type Screen = "list" | "compose" | "thread";

interface PanelState {
  busy: boolean;
  error: string;
  note: string;
  open: boolean;
  reply: string;
  showResolved: boolean;
}

const REFRESH_MS = 1500;
const TRAILING_SLASHES = /\/+$/;

/** The page's address, as the server keys it (config/webFeedback.ts pageKey). */
const pageUrl = () => {
  const path = window.location.pathname.replace(TRAILING_SLASHES, "") || "/";
  return `${window.location.origin}${path}`;
};

export class Widget {
  private readonly api: Api;
  private readonly base: string;
  private readonly key: string;
  private readonly tokens: ReturnType<typeof tokenStore>;

  private host: HTMLElement | null = null;
  private root: HTMLElement | null = null;
  private pins: HTMLElement | null = null;
  private panel: HTMLElement | null = null;
  private launcher: HTMLButtonElement | null = null;

  private config: FeedbackConfig | null = null;
  private user: FeedbackUser | null = null;
  private threads: FeedbackThread[] = [];
  private page = pageUrl();
  private screen: Screen = "list";
  private threadId: string | null = null;
  private draft: Draft | null = null;
  private picked: Picked | null = null;
  private timer = 0;
  /** What the panel shows, apart from the data. */
  private readonly ui: PanelState = {
    busy: false,
    error: "",
    note: "",
    open: false,
    reply: "",
    showResolved: false,
  };

  constructor(base: string, key: string) {
    this.base = base;
    this.key = key;
    this.tokens = tokenStore(key);
    this.api = makeApi(base, key, () => this.tokens.get());
  }

  async start() {
    try {
      this.config = await this.api.config();
    } catch (err) {
      console.warn(
        "[feedback]",
        err instanceof Error ? err.message : "The widget couldn't start."
      );
      return;
    }
    this.mount(this.config);
    if (this.tokens.get()) {
      this.user = await this.api.me().catch(() => {
        this.tokens.set(null);
        return null;
      });
    }
    await this.load();
    this.timer = window.setInterval(() => this.tick(), REFRESH_MS);
    window.addEventListener("resize", this.redrawPins);
  }

  destroy() {
    window.clearInterval(this.timer);
    window.removeEventListener("resize", this.redrawPins);
    this.host?.remove();
    this.host = null;
  }

  openPanel() {
    this.ui.open = true;
    this.render();
  }

  // ── Setting up ───────────────────────────────────────────────────────────

  private mount(config: FeedbackConfig) {
    const host = h("div", {
      "data-feedback-widget": "",
      style:
        "position:absolute;top:0;left:0;width:0;height:0;z-index:2147483000",
    });
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = CSS;
    const { theme } = config;
    this.root = h("div", {
      "--fb-accent": theme.accent,
      "--fb-accent-ink": inkOn(theme.accent),
      "--fb-bg": theme.background,
      "--fb-fg": theme.foreground,
      "--fb-font": theme.font.stack,
      class: "fb",
    });
    this.pins = h("div", { class: "fb-pins" });
    this.panel = h("section", {
      "aria-label": "Feedback",
      class: "fb-panel",
      hidden: true,
    });
    this.launcher = h(
      "button",
      { class: "fb-launcher", onClick: () => this.toggle(), type: "button" },
      icons.comment(),
      "Feedback"
    );
    this.root.append(this.pins, this.panel, this.launcher);
    shadow.append(style, this.root);
    document.body.append(host);
    this.host = host;
    this.loadFont(theme.font.css);
    this.root.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.ui.open) {
        this.ui.open = false;
        this.render();
      }
    });
  }

  /** The site's font, from the client's page (fonts are not per shadow root). */
  private loadFont(href: string | null) {
    const id = "dp-feedback-font";
    if (!href || document.getElementById(id)) {
      return;
    }
    const link = h("link", {
      crossorigin: "anonymous",
      href,
      id,
      rel: "stylesheet",
    });
    document.head.append(link);
  }

  // ── Data ─────────────────────────────────────────────────────────────────

  private signOut(note = "") {
    this.tokens.set(null);
    this.user = null;
    this.threads = [];
    this.screen = "list";
    this.ui.note = note;
    this.render();
  }

  /** A call that answers 401 means the sign-in ran out: show the sign-in again. */
  private failed(err: unknown) {
    if (err instanceof FeedbackError && err.status === 401) {
      this.signOut("Your sign-in ran out. Sign in again.");
      return;
    }
    this.ui.error = err instanceof Error ? err.message : "Something went wrong";
    this.render();
  }

  private async load() {
    if (!this.user) {
      this.render();
      return;
    }
    try {
      this.threads = await this.api.comments(this.page);
      this.ui.error = "";
    } catch (err) {
      this.failed(err);
      return;
    }
    this.render();
  }

  /** Follows a page change in a single-page site, and keeps pins in place. */
  private tick() {
    const now = pageUrl();
    if (now !== this.page) {
      this.page = now;
      this.threadId = null;
      this.screen = this.screen === "compose" ? "list" : this.screen;
      void this.load();
      return;
    }
    this.redrawPins();
  }

  // ── Doing things ─────────────────────────────────────────────────────────

  private toggle() {
    this.ui.open = !this.ui.open;
    if (this.ui.open) {
      void this.load();
    }
    this.render();
  }

  private async signIn() {
    this.ui.error = "";
    const signed = await signInWithPopup(this.base, this.key);
    if (!signed) {
      this.ui.error =
        "Sign-in didn't finish. If no window opened, allow pop-ups for this site and try again.";
      this.render();
      return;
    }
    this.tokens.set(signed.token);
    this.user = signed.user;
    this.ui.note = "";
    await this.load();
  }

  private async add() {
    const { host, root } = this;
    if (!(host && root && this.config)) {
      return;
    }
    this.ui.open = false;
    this.render();
    const picked = await pickSpot(root, host);
    this.ui.open = true;
    if (!picked) {
      this.render();
      return;
    }
    this.picked = picked;
    this.screen = "compose";
    this.ui.error = "";
    this.draft = {
      body: "",
      kind: "suggestion",
      screenshot: null,
      taking: true,
    };
    this.render();
    const shot = await captureView(host, {
      box: picked.clientBox,
      color: this.config.theme.accent,
      x: picked.clientX,
      y: picked.clientY,
    });
    if (this.draft) {
      this.draft = { ...this.draft, screenshot: shot, taking: false };
      this.render();
    }
  }

  private async send() {
    const { draft, picked } = this;
    if (!(draft && picked)) {
      return;
    }
    if (!draft.body.trim()) {
      this.ui.error = "Write a comment first";
      this.render();
      return;
    }
    this.ui.busy = true;
    this.render();
    try {
      await this.api.create({
        body: draft.body,
        kind: draft.kind,
        pageTitle: document.title || null,
        parentId: null,
        screenshot: draft.screenshot,
        selector: picked.selector,
        url: this.page,
        view: picked.view,
        x: picked.x,
        y: picked.y,
      });
      this.draft = null;
      this.picked = null;
      this.screen = "list";
      this.ui.note = "Sent. Thank you!";
      await this.load();
    } catch (err) {
      this.failed(err);
    } finally {
      this.ui.busy = false;
      this.render();
    }
  }

  private async sendReply(thread: FeedbackThread) {
    if (!this.ui.reply.trim()) {
      this.ui.error = "Write a reply first";
      this.render();
      return;
    }
    this.ui.busy = true;
    this.render();
    try {
      await this.api.create({
        body: this.ui.reply,
        kind: null,
        pageTitle: null,
        parentId: thread.id,
        screenshot: null,
        selector: null,
        url: this.page,
        view: null,
        x: null,
        y: null,
      });
      this.ui.reply = "";
      await this.load();
    } catch (err) {
      this.failed(err);
    } finally {
      this.ui.busy = false;
      this.render();
    }
  }

  private async toggleResolved(thread: FeedbackThread) {
    this.ui.busy = true;
    this.render();
    try {
      await this.api.setResolved(thread.id, !thread.resolved);
      await this.load();
    } catch (err) {
      this.failed(err);
    } finally {
      this.ui.busy = false;
      this.render();
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  /** Each thread's number: its place among the page's threads, oldest first. */
  private numbers() {
    const sorted = [...this.threads].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    );
    return new Map(sorted.map((t, i) => [t.id, i + 1]));
  }

  private readonly redrawPins = () => {
    const { pins, host, config } = this;
    if (!(pins && host && config)) {
      return;
    }
    if (!(this.ui.open && this.user)) {
      pins.replaceChildren();
      return;
    }
    const numbers = this.numbers();
    const spots: PinSpot[] = this.threads
      .filter((t) => !t.resolved || t.id === this.threadId)
      .map((t) => ({ ...t, n: numbers.get(t.id) ?? 0 }));
    if (this.picked && this.screen === "compose") {
      spots.push({
        id: "draft",
        kind: this.draft?.kind ?? null,
        n: 0,
        selector: this.picked.selector,
        view: this.picked.view,
        x: this.picked.x,
        y: this.picked.y,
      });
    }
    drawPins(pins, host, config, spots, this.threadId, (id) => {
      if (id !== "draft") {
        this.showThread(id);
      }
    });
  };

  private showThread(id: string) {
    this.threadId = id;
    this.screen = "thread";
    this.ui.reply = "";
    this.ui.error = "";
    this.ui.note = "";
    this.render();
  }

  private back() {
    this.screen = "list";
    this.threadId = null;
    this.draft = null;
    this.picked = null;
    this.ui.error = "";
    this.render();
  }

  private close() {
    this.ui.open = false;
    this.render();
  }

  private renderLauncher() {
    const { launcher } = this;
    if (!launcher) {
      return;
    }
    const open = this.threads.filter((t) => !t.resolved).length;
    launcher.setAttribute("aria-expanded", String(this.ui.open));
    launcher.querySelector(".fb-launcher__count")?.remove();
    if (this.user && open > 0) {
      launcher.append(
        h("span", {
          "aria-label": `${open} open`,
          class: "fb-launcher__count",
          text: String(open),
        })
      );
    }
  }

  private renderPanel(config: FeedbackConfig, panel: HTMLElement) {
    const onClose = () => this.close();
    if (!this.user) {
      panel.replaceChildren(
        head(config.project.name, { onClose }),
        signedOutBody(
          config,
          () => void this.signIn(),
          this.ui.error || this.ui.note
        )
      );
      return;
    }
    const thread = this.threads.find((t) => t.id === this.threadId);
    if (this.screen === "thread" && thread) {
      panel.replaceChildren(
        head("Comment", { onBack: () => this.back(), onClose }),
        threadBody(
          config,
          thread,
          this.numbers().get(thread.id) ?? 0,
          { error: this.ui.error, reply: this.ui.reply },
          {
            setReply: (v) => {
              this.ui.reply = v;
            },
          }
        ),
        threadFoot(thread, this.ui.busy, {
          reply: () => void this.sendReply(thread),
          toggle: () => void this.toggleResolved(thread),
        })
      );
      return;
    }
    const { draft } = this;
    if (this.screen === "compose" && draft) {
      panel.replaceChildren(
        head("New feedback", { onBack: () => this.back(), onClose }),
        composeBody(config, draft, this.ui.error, {
          dropShot: () => {
            this.draft = { ...draft, screenshot: null };
            this.render();
          },
          setBody: (v) => {
            draft.body = v;
          },
          setKind: (k) => {
            this.draft = { ...draft, kind: k };
            this.render();
          },
        }),
        composeFoot(this.ui.busy, {
          cancel: () => this.back(),
          send: () => void this.send(),
        })
      );
      return;
    }
    panel.replaceChildren(
      head(config.project.name, { onClose }),
      listBody(
        config,
        {
          error: this.ui.error,
          note: this.ui.note,
          numbers: this.numbers(),
          showResolved: this.ui.showResolved,
          threads: this.threads,
        },
        {
          open: (id) => this.showThread(id),
          toggleResolved: () => {
            this.ui.showResolved = !this.ui.showResolved;
            this.render();
          },
        }
      ),
      listFoot(this.user, {
        add: () => void this.add(),
        signOut: () => this.signOut(),
      })
    );
  }

  private render() {
    const { config, panel } = this;
    if (!(config && panel)) {
      return;
    }
    panel.hidden = !this.ui.open;
    if (this.ui.open) {
      this.renderPanel(config, panel);
    }
    this.renderLauncher();
    this.redrawPins();
  }
}
