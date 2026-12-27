import type { PinKind } from "../../config/pinKinds";
import type {
  FeedbackComment,
  FeedbackConfig,
  FeedbackThread,
  FeedbackUser,
} from "../../config/webFeedback";
import { ago, h, icons, inkOn } from "./dom";

/**
 * The panel's screens, as plain functions of what to show and what each
 * button does. ui.ts holds the state and puts the result on the page.
 */

export interface Draft {
  body: string;
  kind: PinKind;
  /** Null while the screenshot is being taken, or when there is none. */
  screenshot: string | null;
  taking: boolean;
}

const pinVars = (config: FeedbackConfig, kind: PinKind | null) => {
  const color = kind ? config.theme.pinColors[kind] : config.theme.accent;
  return { "--pin": color, "--pin-ink": inkOn(color) };
};

const labelOf = (config: FeedbackConfig, kind: PinKind | null) =>
  config.kinds.find((k) => k.id === kind)?.label ?? "Comment";

const safeImage = (url: string | null) =>
  url?.startsWith("https://") ? url : null;

export const head = (
  title: string,
  actions: { onBack?: () => void; onClose: () => void }
) =>
  h(
    "header",
    { class: "fb-panel__head" },
    actions.onBack
      ? h(
          "button",
          {
            "aria-label": "Back",
            class: "fb-icon",
            onClick: actions.onBack,
            type: "button",
          },
          icons.back()
        )
      : null,
    h("h2", { class: "fb-panel__title", text: title }),
    h(
      "button",
      {
        "aria-label": "Close feedback",
        class: "fb-icon",
        onClick: actions.onClose,
        type: "button",
      },
      icons.close()
    )
  );

export const signedOutBody = (
  config: FeedbackConfig,
  onSignIn: () => void,
  error: string
) =>
  h(
    "div",
    { class: "fb-panel__body" },
    h("p", {
      class: "fb-note",
      text: `Sign in to see and leave feedback on ${config.project.name}.`,
    }),
    error ? h("p", { class: "fb-error", role: "alert", text: error }) : null,
    h("button", {
      class: "fb-button fb-button--filled",
      onClick: onSignIn,
      text: "Sign in",
      type: "button",
    })
  );

const card = (
  config: FeedbackConfig,
  thread: FeedbackThread,
  n: number,
  onOpen: () => void
) => {
  const replies = thread.replies.length;
  const meta = [
    thread.author,
    ago(thread.createdAt),
    replies ? `${replies} ${replies === 1 ? "reply" : "replies"}` : "",
    thread.resolved ? "Resolved" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return h(
    "li",
    {},
    h(
      "button",
      {
        class: thread.resolved ? "fb-card fb-card--done" : "fb-card",
        onClick: onOpen,
        type: "button",
        ...pinVars(config, thread.kind),
      },
      h("span", { class: "fb-num", text: String(n) }),
      h("span", { class: "fb-kind", text: labelOf(config, thread.kind) }),
      h("p", { class: "fb-card__text", text: thread.body }),
      h("span", { class: "fb-card__meta", text: meta })
    )
  );
};

export const listBody = (
  config: FeedbackConfig,
  state: {
    error: string;
    note: string;
    numbers: Map<string, number>;
    showResolved: boolean;
    threads: FeedbackThread[];
  },
  on: { open: (id: string) => void; toggleResolved: () => void }
) => {
  const open = state.threads.filter((t) => !t.resolved);
  const done = state.threads.filter((t) => t.resolved);
  const shown = state.showResolved ? [...open, ...done] : open;
  return h(
    "div",
    { class: "fb-panel__body" },
    state.note
      ? h("p", { class: "fb-note", role: "status", text: state.note })
      : null,
    state.error
      ? h("p", { class: "fb-error", role: "alert", text: state.error })
      : null,
    shown.length === 0
      ? h("p", {
          class: "fb-note",
          text:
            open.length === 0 && done.length > 0
              ? "Everything on this page is resolved."
              : "No feedback on this page yet. Click “Add feedback” to leave some.",
        })
      : h(
          "ul",
          { class: "fb-list" },
          ...shown.map((t) =>
            card(config, t, state.numbers.get(t.id) ?? 0, () => on.open(t.id))
          )
        ),
    done.length > 0
      ? h("button", {
          class: "fb-link",
          onClick: on.toggleResolved,
          text: state.showResolved
            ? "Hide resolved"
            : `Show resolved (${done.length})`,
          type: "button",
        })
      : null
  );
};

export const listFoot = (
  user: FeedbackUser,
  on: { add: () => void; signOut: () => void }
) =>
  h(
    "footer",
    { class: "fb-panel__foot" },
    h("span", { class: "fb-panel__who", text: `Signed in as ${user.name}` }),
    h("button", {
      class: "fb-button fb-button--quiet",
      onClick: on.signOut,
      text: "Sign out",
      type: "button",
    }),
    h("button", {
      class: "fb-button fb-button--filled",
      onClick: on.add,
      text: "Add feedback",
      type: "button",
    })
  );

export const composeBody = (
  config: FeedbackConfig,
  draft: Draft,
  error: string,
  on: {
    dropShot: () => void;
    setBody: (v: string) => void;
    setKind: (k: PinKind) => void;
  }
) => {
  const text = h("textarea", {
    "aria-label": "Your comment",
    class: "fb-textarea",
    placeholder: "What should change here?",
  });
  text.value = draft.body;
  text.addEventListener("input", () => on.setBody(text.value));
  queueMicrotask(() => text.focus());
  const shot = draft.screenshot?.startsWith("data:image/jpeg")
    ? draft.screenshot
    : null;
  return h(
    "div",
    { class: "fb-panel__body" },
    h(
      "fieldset",
      { "aria-label": "Kind of comment", class: "fb-kinds" },
      ...config.kinds.map((k) =>
        h("button", {
          "aria-pressed": String(draft.kind === k.id),
          class: "fb-chip",
          onClick: () => on.setKind(k.id),
          text: k.label,
          type: "button",
          ...pinVars(config, k.id),
        })
      )
    ),
    text,
    error ? h("p", { class: "fb-error", role: "alert", text: error }) : null,
    draft.taking
      ? h("p", { class: "fb-note", text: "Taking a screenshot…" })
      : null,
    shot
      ? h(
          "figure",
          { class: "fb-shot" },
          h("img", { alt: "Screenshot of the spot", src: shot }),
          h(
            "button",
            {
              "aria-label": "Leave the screenshot out",
              class: "fb-icon fb-shot__drop",
              onClick: on.dropShot,
              type: "button",
            },
            icons.close()
          )
        )
      : null
  );
};

export const composeFoot = (
  busy: boolean,
  on: { cancel: () => void; send: () => void }
) =>
  h(
    "footer",
    { class: "fb-panel__foot" },
    h("button", {
      class: "fb-button fb-button--quiet",
      onClick: on.cancel,
      text: "Cancel",
      type: "button",
    }),
    h("button", {
      class: "fb-button fb-button--filled",
      disabled: busy,
      onClick: on.send,
      text: busy ? "Sending…" : "Send",
      type: "button",
    })
  );

const said = (c: FeedbackComment) =>
  h(
    "div",
    {},
    h("p", { class: "fb-said__body", text: c.body }),
    h("span", {
      class: "fb-said__meta",
      text: `${c.author} · ${ago(c.createdAt)}`,
    })
  );

export const threadBody = (
  config: FeedbackConfig,
  thread: FeedbackThread,
  n: number,
  state: { error: string; reply: string },
  on: { setReply: (v: string) => void }
) => {
  const text = h("textarea", {
    "aria-label": "Your reply",
    class: "fb-textarea",
    placeholder: "Reply…",
  });
  text.value = state.reply;
  text.addEventListener("input", () => on.setReply(text.value));
  const shot = safeImage(thread.screenshotUrl);
  return h(
    "div",
    { class: "fb-panel__body" },
    h(
      "div",
      { class: "fb-said", ...pinVars(config, thread.kind) },
      h("span", { class: "fb-num", text: String(n) }),
      " ",
      h("span", { class: "fb-kind", text: labelOf(config, thread.kind) }),
      said(thread),
      shot
        ? h(
            "a",
            { class: "fb-shot", href: shot, rel: "noopener", target: "_blank" },
            h("img", {
              alt: "Screenshot of the spot",
              loading: "lazy",
              src: shot,
            })
          )
        : null
    ),
    thread.replies.length > 0
      ? h(
          "ul",
          { class: "fb-replies" },
          ...thread.replies.map((r) => h("li", {}, said(r)))
        )
      : null,
    text,
    state.error
      ? h("p", { class: "fb-error", role: "alert", text: state.error })
      : null
  );
};

export const threadFoot = (
  thread: FeedbackThread,
  busy: boolean,
  on: { reply: () => void; toggle: () => void }
) =>
  h(
    "footer",
    { class: "fb-panel__foot" },
    thread.mine
      ? h("button", {
          class: "fb-button fb-button--quiet",
          disabled: busy,
          onClick: on.toggle,
          text: thread.resolved ? "Reopen" : "Resolve",
          type: "button",
        })
      : null,
    h("button", {
      class: "fb-button fb-button--filled",
      disabled: busy,
      onClick: on.reply,
      text: busy ? "Sending…" : "Reply",
      type: "button",
    })
  );
