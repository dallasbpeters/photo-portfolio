import { useEffect, useState } from "react";
import {
  type PageLink,
  type PageRoute,
  slugify,
} from "../../../config/pageRoute.js";
import { Input } from "../../components/ui/input";
import { pageLabel, useBoardPages } from "./BoardPages";
import { CmsItemLinkSelect } from "./cms/CmsItemLinkSelect";
import { useSiteCms } from "./cms/SiteCms";
import { PageField, PageSelect } from "./PageFields";
import { PageLiveField } from "./PageLiveField";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/**
 * A text field that saves when it loses focus or on Enter, not on each key:
 * the frame's cleaner tidies a slug as it saves, and tidying on every key
 * would swallow a hyphen before the next word is typed.
 */
export function DraftField({
  label,
  value,
  placeholder,
  onCommit,
}: {
  label: string;
  onCommit: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft !== value) {
      onCommit(draft);
    }
  };
  return (
    <PageField label={label}>
      <Input
        aria-label={label}
        onBlur={commit}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            commit();
          }
        }}
        placeholder={placeholder}
        size="sm"
        tone="board"
        value={draft}
      />
    </PageField>
  );
}

/** Whether the frame is a page of the board's website, and its address. */
export function PageRouteFields({ editor }: { editor: Editor }) {
  const { route } = editor.page;
  const save = (next: PageRoute | undefined) =>
    editor.write({ ...editor.resolved, route: next });
  if (!route) {
    return (
      <button
        className="page-builder__button"
        onClick={() =>
          save({
            description: "",
            home: false,
            // Its name's address: where links to it on the canvas point.
            slug: slugify(editor.page.concept.title) || "page",
            title: "",
          })
        }
        type="button"
      >
        Use as a website page
      </button>
    );
  }
  return (
    <>
      <h2>Website page</h2>
      <DraftField
        label="Address"
        onCommit={(slug) =>
          save({ ...route, slug: slugify(slug) || route.slug })
        }
        placeholder="about"
        value={route.slug}
      />
      <DraftField
        label="Page title"
        onCommit={(title) => save({ ...route, title })}
        value={route.title}
      />
      <DraftField
        label="Description"
        onCommit={(description) => save({ ...route, description })}
        value={route.description}
      />
      <PageSelect
        label="Home page"
        onChange={(value) => save({ ...route, home: value === "yes" })}
        options={[
          { label: "No", value: "no" },
          { label: "Yes", value: "yes" },
        ]}
        value={route.home ? "yes" : "no"}
      />
      <PageLiveField route={route} save={save} />
      <PageSelect
        label="Sync with Sanity"
        onChange={(value) => {
          const { sanity: _old, ...rest } = route;
          save(value === "yes" ? { ...rest, sanity: true } : rest);
        }}
        options={[
          { label: "No", value: "no" },
          { label: "Yes", value: "yes" },
        ]}
        value={route.sanity ? "yes" : "no"}
      />
      <button
        className="page-builder__button"
        onClick={() => save(undefined)}
        type="button"
      >
        Remove from the website
      </button>
    </>
  );
}

const LINK_KINDS = [
  { label: "No link", value: "none" },
  { label: "Page on this site", value: "page" },
  { label: "A CMS item's page", value: "item" },
  { label: "Web address", value: "url" },
  { label: "Email", value: "email" },
];

const VALUE_LABEL: Record<string, string> = {
  email: "Email",
  page: "Page address",
  url: "URL",
};

const linkValue = (link: PageLink | undefined): string => {
  switch (link?.kind) {
    case "page":
      return link.slug;
    case "url":
      return link.url;
    case "email":
      return link.email;
    default:
      return "";
  }
};

const linkFrom = (kind: string, value: string): PageLink | null => {
  switch (kind) {
    case "page":
      return { kind: "page", slug: slugify(value) || "home" };
    case "url":
      return {
        kind: "url",
        url: value.includes("://") ? value : `https://${value}`,
      };
    case "email":
      return { email: value.trim(), kind: "email" };
    default:
      return null;
  }
};

/** Where the selected element goes when the published page is clicked. */
export function PageLinkFields({ editor, id }: { editor: Editor; id: string }) {
  const firstItem = useSiteCms()?.content?.items[0]?.id;
  const pages = useBoardPages();
  const link = editor.page.links?.[id];
  const kind = link?.kind ?? "none";
  const save = (next: PageLink | null) => {
    const links = { ...editor.page.links };
    if (next) {
      links[id] = next;
    } else {
      delete links[id];
    }
    editor.write({ ...editor.resolved, links });
  };
  return (
    <PageSection title="Link">
      <PageSelect
        label="Link"
        onChange={(value) => {
          if (value === "item") {
            // A CMS item's page: the first item until another is chosen.
            save(firstItem ? { itemId: firstItem, kind: "item" } : null);
            return;
          }
          if (value === "page" && pages[0] && link?.kind !== "page") {
            save({ kind: "page", slug: pages[0].slug });
            return;
          }
          save(value === "none" ? null : linkFrom(value, linkValue(link)));
        }}
        options={LINK_KINDS}
        value={kind}
      />
      {link?.kind === "item" ? (
        <CmsItemLinkSelect
          label="CMS item"
          onChange={(itemId) => save(itemId ? { itemId, kind: "item" } : null)}
          value={link.itemId}
        />
      ) : null}
      {link?.kind === "page" && pages.length ? (
        <PageSelect
          label="Page"
          onChange={(slug) => save({ kind: "page", slug })}
          options={[
            // A slug typed before, not on the board, stays choosable.
            ...(pages.some((p) => p.slug === link.slug)
              ? []
              : [{ label: link.slug, value: link.slug }]),
            ...pages.map((p) => ({ label: pageLabel(p), value: p.slug })),
          ]}
          value={link.slug}
        />
      ) : null}
      {link &&
      link.kind !== "item" &&
      !(link.kind === "page" && pages.length) ? (
        <DraftField
          label={VALUE_LABEL[kind] ?? "Address"}
          onCommit={(value) => save(linkFrom(kind, value))}
          value={linkValue(link)}
        />
      ) : null}
    </PageSection>
  );
}
