import { FileText, Globe, Hash, Link2, Mail, X } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  CMS_HREF,
  cmsHref,
  cmsHrefItem,
  isCmsHref,
  isPageHref,
  PAGE_HREF,
  pageHref,
  pageHrefSlug,
} from "../../../../config/cmsLinks.js";
import { cleanHref } from "../../../../config/conceptLink.js";
import { pageLabel, useBoardPages } from "../BoardPages";
import { useSiteCms } from "./SiteCms";
import "./LinkPicker.css";

/**
 * A link, picked as Framer picks one: type to search the site's pages and
 * every CMS item (each collection its own group), or type an address, an
 * email, or a #section. A page or item is kept as `page:<slug>` or
 * `cms:<id>` (config/cmsLinks.ts), so it still lands when a slug changes,
 * and shows by its name, not its code.
 */

interface Choice {
  draft?: boolean;
  group: string;
  href: string;
  label: string;
  /** Searched as well as the label: an item's slug, a page's path. */
  more: string;
}

const icon = (href: string) => {
  if (PAGE_HREF.test(href)) {
    return FileText;
  }
  if (CMS_HREF.test(href)) {
    return Link2;
  }
  if (href.startsWith("#")) {
    return Hash;
  }
  return href.startsWith("mailto:") ? Mail : Globe;
};

/** Every place on the site a link can go, grouped as the list shows them. */
const useChoices = (): Choice[] => {
  const pages = useBoardPages();
  const content = useSiteCms()?.content;
  return useMemo(
    () => [
      ...pages.map((page) => ({
        group: "Pages",
        href: pageHref(page.slug),
        label: pageLabel(page),
        more: `/${page.slug}`,
      })),
      ...(content?.collections ?? []).flatMap((collection) =>
        (content?.items ?? [])
          .filter((item) => item.collectionId === collection.id)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((item) => ({
            draft: item.status !== "published",
            group: collection.name,
            href: cmsHref(item.id),
            label: item.title,
            more: `/${collection.slug}/${item.slug}`,
          }))
      ),
    ],
    [pages, content]
  );
};

/** What a link reads as in the field: a page's or item's name, else itself. */
const nameOf = (href: string, choices: Choice[]): string => {
  const choice = choices.find((c) => c.href === href);
  if (choice) {
    return choice.group === "Pages"
      ? `Page · ${choice.label}`
      : `${choice.group} · ${choice.label}`;
  }
  if (isPageHref(href)) {
    return `Page · /${pageHrefSlug(href)} (not found)`;
  }
  return isCmsHref(href) ? `Item ${cmsHrefItem(href)} (not found)` : href;
};

/** `example.com` or `www.example.com/path`: a host with a dot, no scheme. */
const BARE_DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i;

/** The room kept between the list and the window's edge. */
const EDGE = 8;
const LIST_MAX = 288;

/**
 * Where the open list sits: on the window, over whatever holds the field (a
 * form or panel that clips what sticks out of it), under the field, or over
 * it when there is more room above. Followed as the page scrolls.
 */
const useListPlace = (
  field: RefObject<HTMLDivElement | null>,
  open: boolean
): CSSProperties | null => {
  const [place, setPlace] = useState<CSSProperties | null>(null);
  useLayoutEffect(() => {
    if (!open) {
      setPlace(null);
      return;
    }
    const measure = () => {
      const box = field.current?.getBoundingClientRect();
      if (!box) {
        return;
      }
      const below = window.innerHeight - box.bottom - EDGE;
      const above = box.top - EDGE;
      const up = below < Math.min(LIST_MAX, 160) && above > below;
      setPlace({
        left: box.left,
        maxHeight: Math.min(LIST_MAX, (up ? above : below) - 4),
        position: "fixed",
        width: box.width,
        ...(up
          ? { bottom: window.innerHeight - box.top + 4 }
          : { top: box.bottom + 4 }),
      });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [field, open]);
  return place;
};

/** A typed link, if it is one: an address, a path, #section, mail or phone. */
const typedLink = (text: string): string => {
  const trimmed = text.trim();
  if (!trimmed) {
    return "";
  }
  // A bare domain is meant as a web address.
  const withScheme =
    BARE_DOMAIN.test(trimmed) && !trimmed.includes("@")
      ? `https://${trimmed}`
      : trimmed;
  return cleanHref(withScheme);
};

export function LinkPicker({
  label,
  onChange,
  placeholder = "Search pages and CMS items, or paste a link",
  value,
}: {
  label: string;
  /** The picked or typed link, or null for none. */
  onChange: (href: string | null) => void;
  placeholder?: string;
  value: string | null | undefined;
}) {
  const choices = useChoices();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const href = value ?? "";
  const q = query.trim().toLowerCase();
  const shown = q
    ? choices.filter((c) =>
        `${c.label} ${c.group} ${c.more}`.toLowerCase().includes(q)
      )
    : choices;
  const typed = typedLink(query);
  // The typed link, first, when it is one and isn't a choice's own address.
  const rows: Choice[] = [
    ...(typed && !choices.some((c) => c.href === typed)
      ? [{ group: "Link", href: typed, label: typed, more: "" }]
      : []),
    ...shown,
  ].slice(0, 80);
  const pick = (next: string | null) => {
    onChange(next);
    setOpen(false);
    setQuery("");
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((a) => Math.max(0, Math.min(rows.length - 1, a + step)));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const row = rows[active];
      if (open && row) {
        pick(row.href);
      }
    } else if (event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
      setQuery("");
    }
  };
  const Icon = href ? icon(href) : Link2;
  const fieldRef = useRef<HTMLDivElement>(null);
  const place = useListPlace(fieldRef, open && rows.length > 0);
  // Drawn where the field's colors are set (data-surface), on the window.
  const host = fieldRef.current?.closest<HTMLElement>("[data-surface]");
  return (
    <div className="link-picker">
      <div className="link-picker__field" ref={fieldRef}>
        <Icon aria-hidden className="link-picker__icon" size={14} />
        <input
          aria-activedescendant={
            open && rows[active] ? `${listId}-${active}` : undefined
          }
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={open}
          aria-label={label}
          className="link-picker__input"
          onBlur={() => {
            // A typed link stands when the field is left; a search is let go.
            if (typed && query !== nameOf(href, choices)) {
              onChange(typed);
            }
            setOpen(false);
            setQuery("");
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          role="combobox"
          value={open ? query : nameOf(href, choices)}
        />
        {href ? (
          <button
            aria-label={`Clear ${label}`}
            className="link-picker__clear"
            onClick={() => pick(null)}
            // Kept from taking the focus, so the field's blur doesn't run first.
            onMouseDown={(event) => event.preventDefault()}
            type="button"
          >
            <X aria-hidden size={13} />
          </button>
        ) : null}
      </div>
      {open && rows.length && place && host
        ? createPortal(
            <div
              className="link-picker__list"
              id={listId}
              role="listbox"
              style={place}
            >
              {rows.map((row, index) => {
                const RowIcon = icon(row.href);
                const first =
                  index === 0 || rows[index - 1]?.group !== row.group;
                return (
                  <div key={`${row.group}:${row.href}`}>
                    {first ? (
                      <span className="link-picker__group">{row.group}</span>
                    ) : null}
                    <button
                      aria-selected={index === active}
                      className="link-picker__option"
                      id={`${listId}-${index}`}
                      onClick={() => pick(row.href)}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActive(index)}
                      role="option"
                      type="button"
                    >
                      <RowIcon aria-hidden size={13} />
                      <span className="link-picker__label">{row.label}</span>
                      {row.draft ? (
                        <span className="link-picker__note">Draft</span>
                      ) : null}
                      {row.more ? (
                        <span className="link-picker__path">{row.more}</span>
                      ) : null}
                    </button>
                  </div>
                );
              })}
            </div>,
            host
          )
        : null}
    </div>
  );
}
