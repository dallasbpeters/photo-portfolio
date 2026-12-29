/**
 * The widget's CSS, inside its shadow root so the client's site and the
 * widget never restyle each other. The colours and font come from the
 * site's own settings as custom properties on the host (ui.ts applyTheme).
 */
export const CSS = `
:host {
  all: initial;
}
.fb {
  --fb-muted: color-mix(in oklab, var(--fb-fg) 62%, var(--fb-bg));
  --fb-line: color-mix(in oklab, var(--fb-fg) 14%, var(--fb-bg));
  --fb-raised: color-mix(in oklab, var(--fb-fg) 6%, var(--fb-bg));
  --fb-radius: 12px;
  color: var(--fb-fg);
  font-family: var(--fb-font);
  font-size: 14px;
  line-height: 1.45;
  -webkit-font-smoothing: antialiased;
}
.fb *,
.fb *::before,
.fb *::after {
  box-sizing: border-box;
}
.fb button,
.fb textarea {
  font: inherit;
  color: inherit;
}
.fb button {
  cursor: pointer;
}
.fb :focus-visible {
  outline: 2px solid var(--fb-accent);
  outline-offset: 2px;
}
.fb [hidden] {
  display: none !important;
}

.fb-launcher {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border: 1px solid var(--fb-line);
  border-radius: 999px;
  background: var(--fb-bg);
  box-shadow: 0 8px 28px rgb(0 0 0 / 0.22);
  font-weight: 600;
  transition: transform 160ms ease, box-shadow 160ms ease;
}
.fb-launcher:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 32px rgb(0 0 0 / 0.28);
}
.fb-launcher:active {
  transform: scale(0.97);
}
.fb-launcher__count {
  min-width: 20px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--fb-accent);
  color: var(--fb-accent-ink);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.fb-panel {
  position: fixed;
  right: 20px;
  bottom: 76px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  width: min(380px, calc(100vw - 40px));
  max-height: min(640px, calc(100vh - 110px));
  border: 1px solid var(--fb-line);
  border-radius: var(--fb-radius);
  background: var(--fb-bg);
  box-shadow: 0 18px 48px rgb(0 0 0 / 0.3);
  overflow: hidden;
  animation: fb-rise 180ms ease-out;
}
@keyframes fb-rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
.fb-panel__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--fb-line);
}
.fb-panel__title {
  flex: 1;
  margin: 0;
  overflow: hidden;
  font-size: 15px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fb-panel__body {
  flex: 1;
  padding: 14px 16px;
  overflow-y: auto;
}
.fb-panel__foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--fb-line);
}
.fb-panel__who {
  flex: 1;
  overflow: hidden;
  color: var(--fb-muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fb-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 6px 14px;
  border: 1px solid var(--fb-line);
  border-radius: 8px;
  background: transparent;
  font-weight: 600;
  transition: background-color 140ms ease, transform 120ms ease;
}
.fb-button:hover {
  background: var(--fb-raised);
}
.fb-button:active {
  transform: scale(0.97);
}
.fb-button:disabled {
  cursor: default;
  opacity: 0.5;
}
.fb-button--filled {
  border-color: var(--fb-accent);
  background: var(--fb-accent);
  color: var(--fb-accent-ink);
}
.fb-button--filled:hover {
  background: color-mix(in oklab, var(--fb-accent) 88%, var(--fb-fg));
}
.fb-button--quiet {
  border-color: transparent;
  color: var(--fb-muted);
}
.fb-icon {
  display: inline-grid;
  width: 30px;
  height: 30px;
  place-items: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--fb-muted);
}
.fb-icon:hover {
  background: var(--fb-raised);
  color: var(--fb-fg);
}

.fb-note {
  margin: 0 0 12px;
  color: var(--fb-muted);
}
.fb-error {
  margin: 0 0 12px;
  color: #e5484d;
}
.fb-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.fb-card {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 10px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--fb-line);
  border-radius: 10px;
  background: transparent;
  text-align: left;
  transition: background-color 140ms ease;
}
.fb-card:hover {
  background: var(--fb-raised);
}
.fb-card--done {
  opacity: 0.6;
}
.fb-card__text {
  display: -webkit-box;
  grid-column: 2;
  margin: 0;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
.fb-card__meta {
  grid-column: 2;
  color: var(--fb-muted);
  font-size: 12px;
}
.fb-num {
  display: inline-grid;
  width: 24px;
  height: 24px;
  place-items: center;
  border-radius: 999px;
  background: var(--pin, var(--fb-accent));
  color: var(--pin-ink, var(--fb-accent-ink));
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.fb-kind {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
}
.fb-kind::before {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--pin, var(--fb-accent));
  content: "";
}
.fb-link {
  border: 0;
  background: none;
  color: var(--fb-muted);
  font-size: 13px;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.fb-kinds {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0 0 10px;
  padding: 0;
  border: 0;
}
.fb-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid var(--fb-line);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
}
.fb-chip::before {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--pin);
  content: "";
}
.fb-chip[aria-pressed="true"] {
  border-color: var(--pin);
  background: color-mix(in oklab, var(--pin) 18%, var(--fb-bg));
}
.fb-textarea {
  width: 100%;
  min-height: 96px;
  padding: 10px 12px;
  border: 1px solid var(--fb-line);
  border-radius: 10px;
  background: var(--fb-raised);
  resize: vertical;
}
.fb-shot {
  position: relative;
  margin: 10px 0 0;
}
.fb-shot img {
  display: block;
  width: 100%;
  border: 1px solid var(--fb-line);
  border-radius: 8px;
}
.fb-shot__drop {
  position: absolute;
  top: 6px;
  right: 6px;
  background: var(--fb-bg);
}
.fb-said {
  margin: 0 0 14px;
}
.fb-said__body {
  margin: 6px 0 4px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.fb-said__meta {
  color: var(--fb-muted);
  font-size: 12px;
}
.fb-replies {
  display: grid;
  gap: 12px;
  margin: 0 0 14px;
  padding: 12px 0 0;
  border-top: 1px solid var(--fb-line);
  list-style: none;
}

.fb-pins {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  width: 0;
  height: 0;
}
.fb-pin {
  position: absolute;
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  padding: 0;
  border: 2px solid #fff;
  border-radius: 999px 999px 999px 2px;
  background: var(--pin);
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.3);
  color: var(--pin-ink);
  font: 700 12px/1 var(--fb-font);
  font-variant-numeric: tabular-nums;
  transform: translate(-2px, -26px);
  transition: transform 140ms ease;
}
.fb-pin:hover,
.fb-pin--current {
  transform: translate(-2px, -26px) scale(1.12);
}
.fb-pin-box {
  position: absolute;
  border: 2px solid var(--pin);
  border-radius: 4px;
  background: color-mix(in oklab, var(--pin) 12%, transparent);
  pointer-events: none;
}

.fb-overlay {
  position: fixed;
  inset: 0;
  z-index: 2;
  cursor: crosshair;
}
.fb-overlay__hint {
  position: fixed;
  top: 16px;
  left: 50%;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--fb-bg);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.25);
  font-weight: 600;
  pointer-events: none;
  transform: translateX(-50%);
}
.fb-overlay__outline,
.fb-overlay__box {
  position: fixed;
  border: 2px solid var(--fb-accent);
  border-radius: 4px;
  pointer-events: none;
}
.fb-overlay__box {
  background: color-mix(in oklab, var(--fb-accent) 14%, transparent);
}

@media (prefers-reduced-motion: reduce) {
  .fb-panel,
  .fb-launcher,
  .fb-pin {
    animation: none;
    transition: none;
  }
}
`;
