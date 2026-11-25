import { HugeiconsIcon } from "@hugeicons/react";
import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-standard/ArrowLeft01Icon";
import ArrowRight01Icon from "@hugeicons-pro/core-stroke-standard/ArrowRight01Icon";
import LockKeyIcon from "@hugeicons-pro/core-stroke-standard/LockKeyIcon";
import { ChevronDown, Compass, ImageUp } from "lucide-react";
import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type {
  BrowserNodeConfig,
  BrowserViewport,
} from "../../../config/nodes/browser.js";
import { MARKUP_TOOLS, type MarkupTool } from "./BrowserMarkup";
import type { BrowserSession } from "./useBrowserSession";

/**
 * The browser node dressed as a Safari window: the three window buttons,
 * back and forward, the address centred in its rounded field, and every tool
 * in one menu at the right, so a screenshot reads as a page in a browser and
 * can be shown on a board as it is, without exporting it.
 */

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
const WWW = /^www\./;

/** The host a page is on, as Safari shows it; the address itself if not a URL. */
export const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(WWW, "");
  } catch {
    return url;
  }
};

const isSecure = (url: string) => url.startsWith("https:");

function WindowButtons() {
  return (
    <span aria-hidden className="browser-chrome__lights">
      <span className="browser-chrome__light browser-chrome__light--close" />
      <span className="browser-chrome__light browser-chrome__light--min" />
      <span className="browser-chrome__light browser-chrome__light--max" />
    </span>
  );
}

function Arrows({ back, onBack }: { back: boolean; onBack?: () => void }) {
  return (
    <span className="browser-chrome__arrows">
      <button
        aria-label="Back"
        className="browser-chrome__arrow"
        disabled={!back}
        onClick={onBack}
        onPointerDown={stop}
        type="button"
      >
        <HugeiconsIcon aria-hidden icon={ArrowLeft01Icon} size={15} />
      </button>
      <button
        aria-label="Forward"
        className="browser-chrome__arrow"
        disabled
        type="button"
      >
        <HugeiconsIcon aria-hidden icon={ArrowRight01Icon} size={15} />
      </button>
    </span>
  );
}

/** The rounded address field: the host and a lock, or, browsing, the input. */
function Address({ children, url }: { children?: ReactNode; url: string }) {
  return (
    <span className="browser-chrome__address" title={url}>
      {isSecure(url) ? (
        <HugeiconsIcon
          aria-hidden
          className="browser-chrome__lock"
          icon={LockKeyIcon}
          size={11}
        />
      ) : null}
      {children ?? (
        <span className="browser-chrome__host">{hostOf(url) || "New tab"}</span>
      )}
    </span>
  );
}

function Menu({
  children,
  icon,
  label,
}: {
  children: ReactNode;
  icon: ReactNode;
  label: string;
}) {
  return (
    <span className="browser-chrome__menu">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={label}
          onPointerDown={stop}
          title={label}
        >
          {icon}
          <ChevronDown aria-hidden size={12} />
        </DropdownMenuTrigger>
        {/* Portalled, but React still bubbles its events to the node. */}
        <DropdownMenuContent align="end" onPointerDown={stop}>
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}

/** The window bar over a screenshot: its tools are the markup and its exits. */
export function ShotChrome({
  cfg,
  onBrowse,
  onPlaceImage,
  onTool,
  readOnly,
  tool,
}: {
  cfg: BrowserNodeConfig;
  onBrowse: () => void;
  onPlaceImage?: () => void;
  onTool: (tool: MarkupTool) => void;
  readOnly: boolean;
  tool: MarkupTool;
}) {
  const current = MARKUP_TOOLS.find((t) => t.id === tool) ?? MARKUP_TOOLS[0];
  const Icon = current?.icon;
  return (
    <>
      <WindowButtons />
      <Arrows back={false} />
      <Address url={cfg.pageUrl} />
      {readOnly ? (
        <span className="browser-chrome__spacer" />
      ) : (
        <Menu icon={Icon ? <Icon aria-hidden size={14} /> : null} label="Tools">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Mark up</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              onValueChange={(next) => onTool(next as MarkupTool)}
              value={tool}
            >
              {MARKUP_TOOLS.map(({ hint, icon: ToolIcon, id }) => (
                <DropdownMenuRadioItem key={id} title={hint} value={id}>
                  <ToolIcon aria-hidden />
                  {hint.split(":")[0]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          {onPlaceImage ? (
            <DropdownMenuItem onClick={onPlaceImage}>
              <ImageUp aria-hidden />
              Place full size
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onClick={onBrowse}>
            <Compass aria-hidden />
            Browse again
          </DropdownMenuItem>
        </Menu>
      )}
    </>
  );
}

const VIEWPORTS: { label: string; value: BrowserViewport }[] = [
  { label: "Desktop", value: "desktop" },
  { label: "Phone", value: "mobile" },
];

/** The window bar while browsing: the address to type in, and the tools. */
export function BrowseChrome({
  cfg,
  onLogin,
  readOnly,
  session,
}: {
  cfg: BrowserNodeConfig;
  onLogin: () => void;
  readOnly: boolean;
  session: BrowserSession;
}) {
  const busy = session.busy !== null;
  const canShoot =
    !(readOnly || busy) && Boolean(cfg.pageUrl || session.preview);
  return (
    <>
      <WindowButtons />
      <Arrows back={session.canGoBack && !busy} onBack={session.goBack} />
      <Address url={session.address}>
        <form className="browser-chrome__form" onSubmit={session.open}>
          <input
            aria-label="Address"
            className="browser-chrome__input"
            disabled={readOnly}
            onChange={(e) => session.setAddress(e.target.value)}
            onPointerDown={stop}
            placeholder="Search or enter website name"
            value={session.address}
          />
        </form>
      </Address>
      {readOnly ? (
        <span className="browser-chrome__spacer" />
      ) : (
        <Menu icon={<Compass aria-hidden size={14} />} label="Tools">
          <DropdownMenuItem
            disabled={!canShoot}
            onClick={() => {
              session.screenshot().catch(() => undefined);
            }}
          >
            Screenshot this page
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Width</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              onValueChange={(next) =>
                session.setViewport(next as BrowserViewport)
              }
              value={cfg.viewport}
            >
              {VIEWPORTS.map((v) => (
                <DropdownMenuRadioItem
                  disabled={busy}
                  key={v.value}
                  value={v.value}
                >
                  {v.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onLogin}>
            <HugeiconsIcon aria-hidden icon={LockKeyIcon} size={14} />
            {cfg.loginUser ? `Signed in as ${cfg.loginUser}` : "Add a login…"}
          </DropdownMenuItem>
        </Menu>
      )}
    </>
  );
}
