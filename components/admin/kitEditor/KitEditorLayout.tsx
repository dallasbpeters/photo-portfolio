"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import PaintBoardIcon from "@hugeicons-pro/core-stroke-standard/PaintBoardIcon";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { MAX_KIT_NAME } from "../../../config/brandKit";
import { docsSlugOf } from "../../../config/docsSite";
import { useBrandKits } from "../../../hooks/useBrandKits";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { useConfirm } from "../ConfirmProvider";
import { EditorShell, PanelGroup } from "../EditorShell";
import { KitSiteSync } from "../KitSiteSync";
import type { KitSaveState } from "../useKitAutosave";
import { KitEditorProvider, useKitEditor } from "./KitEditorContext";
import { KIT_SECTION_NAMES, kitHref } from "./kitSectionNames";
import "../../../styles/primitives.css";
import "../../../styles/adminChrome.css";
import "../BrandKitsPanel.css";
import "./KitEditorLayout.css";

const SAVE_LABELS: Record<KitSaveState, string> = {
  failed: "Not saved",
  saved: "Saved",
  saving: "Saving…",
  unsaved: "Saving soon",
};

/**
 * Every page of one brand kit: the panel on the left (its pages, whether it
 * is saved, its name) and the page on the right. It stays mounted as the
 * pages change (app/admin/(shell)/brand-kits/[kitId]/layout.tsx).
 */
export function KitEditorLayout({ children }: { children: ReactNode }) {
  const { kitId } = useParams<{ kitId: string }>();
  const { error, isLoading, kits, refresh } = useBrandKits();
  const kit = kits.find((one) => one.id === kitId);
  if (!kit) {
    return (
      <p className="kit-editor__note" role="status">
        {isLoading ? "Opening the kit…" : null}
        {!isLoading && error ? "The kit couldn't be loaded." : null}
        {isLoading || error ? null : (
          <>
            There is no such kit.{" "}
            <Link href="/admin/brand-kits">All brand kits</Link>
          </>
        )}
      </p>
    );
  }
  return (
    <KitEditorProvider
      // One editor per kit: the kit's refresh after each save must not reset it.
      key={kit.id}
      kit={kit}
      onSaved={() => void refresh()}
      parentDoc={
        kits.find((one) => one.id === kit.parentId)?.resolvedDoc ?? null
      }
    >
      <KitShell>{children}</KitShell>
    </KitEditorProvider>
  );
}

function KitShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { confirm } = useConfirm();
  const { flush, inheriting, kit, name, prompt, setName, state } =
    useKitEditor();

  /** Leaving: the last change saved first, and asked about only if it failed. */
  const close = async () => {
    const left =
      (await flush()) ||
      (await confirm({
        cancelLabel: "Keep editing",
        confirmLabel: "Leave anyway",
        description:
          "The last changes to this kit could not be saved. Leaving now throws them away.",
        destructive: true,
        title: "Changes not saved",
      }));
    if (left) {
      router.push("/admin/brand-kits");
    }
  };

  return (
    <EditorShell
      backLabel="Brand kits"
      label="Brand kit settings"
      onBack={() => void close()}
      panel={
        <>
          <h2 className="editor-shell__title">
            <HugeiconsIcon aria-hidden icon={PaintBoardIcon} size={16} />
            {name.trim() || kit.name}
          </h2>

          <nav aria-label="Kit pages" className="kit-editor__nav">
            {KIT_SECTION_NAMES.map((section) => {
              const href = kitHref(kit.id, section.slug);
              const current = pathname === href;
              return (
                <Link
                  aria-current={current ? "page" : undefined}
                  className="kit-editor__link"
                  href={href}
                  key={section.slug}
                >
                  {section.title}
                </Link>
              );
            })}
          </nav>

          <PanelGroup title="Version">
            <p className="brand-kit__version">
              {kit.version === null
                ? "No version yet"
                : `v${kit.version} of ${kit.versionCount}`}
              <span
                className="brand-kit__unsaved"
                data-state={state}
                role="status"
              >
                {" · "}
                {SAVE_LABELS[state]}
              </span>
            </p>
            {state === "failed" ? (
              <div className="editor-shell__buttons">
                <Button onClick={() => void flush()} type="button">
                  Try saving again
                </Button>
              </div>
            ) : null}
          </PanelGroup>

          {docsSlugOf(kit.name) === "pretext" ? (
            <PanelGroup title="Sync to the demo">
              <KitSiteSync kitName={kit.name} saveState={state} />
            </PanelGroup>
          ) : null}

          <PanelGroup title="Settings">
            <div className="editor-shell__field">
              <label className="admin-caps" htmlFor="brand-kit-name">
                Name
              </label>
              <Input
                id="brand-kit-name"
                maxLength={MAX_KIT_NAME}
                onChange={(e) => setName(e.target.value)}
                value={name}
              />
            </div>
            {kit.parentName ? (
              <p className="brand-kit__inherits">
                A sub-brand of <strong>{kit.parentName}</strong>
                {inheriting.length > 0
                  ? ` — taking its ${inheriting.join(", ")}. Fill a part in here to override it.`
                  : " — overriding every part."}
              </p>
            ) : null}
          </PanelGroup>

          <PanelGroup title="What this sends to a model">
            <p className="brand-kit__prompt">
              {prompt || "Nothing yet — add a color or a line of voice."}
            </p>
          </PanelGroup>
        </>
      }
      storageKey="brand-kit-panel-open"
    >
      {children}
    </EditorShell>
  );
}
