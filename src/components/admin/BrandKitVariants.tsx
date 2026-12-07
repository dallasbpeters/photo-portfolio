import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { ConceptStyle } from "../../../config/conceptStyle.js";
import {
  filterKitGroups,
  type groupKitVariants,
} from "../../../config/kitVariants.js";
import { rememberedOpen, rememberOpen } from "../../hooks/useRememberedOpen";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ConceptSelect, kindLabel } from "./ConceptControls";
import { SortableList } from "./SortableList";

type Kind = ConceptStyle["kind"];
type Groups = ReturnType<typeof groupKitVariants>;

/** Each group's fold, remembered in this browser; open until folded. */
export const useGroupFolds = () => {
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  const isOpen = (kind: Kind) =>
    !folded.has(kind) && rememberedOpen(`kit-group:${kind}`) !== false;
  const set = (kinds: Kind[], open: boolean) => {
    for (const kind of kinds) {
      rememberOpen(`kit-group:${kind}`, open);
    }
    setFolded((was) => {
      const next = new Set(was);
      for (const kind of kinds) {
        if (open) {
          next.delete(kind);
        } else {
          next.add(kind);
        }
      }
      return next;
    });
  };
  return { isOpen, set };
};

/** Search the kit's components, show one kind, fold or open every group. */
export function KitFind({
  folds,
  groups,
  kind,
  onKind,
  onQuery,
  query,
}: {
  folds: ReturnType<typeof useGroupFolds>;
  groups: Groups;
  kind: string;
  onKind: (kind: string) => void;
  onQuery: (query: string) => void;
  query: string;
}) {
  const anyOpen = groups.some((g) => folds.isOpen(g.id));
  return (
    <div className="brand-kit-components__find">
      <Input
        aria-label="Search components"
        onChange={(e) => onQuery(e.target.value)}
        placeholder="Search by name or kind"
        type="search"
        value={query}
      />
      <ConceptSelect
        label="Show kind"
        onChange={onKind}
        options={[
          { label: "All kinds", value: "all" },
          ...groups.map((g) => ({ label: kindLabel(g.id), value: g.id })),
        ]}
        value={kind}
      />
      <Button
        onClick={() =>
          folds.set(
            groups.map((g) => g.id),
            !anyOpen
          )
        }
        size="xs"
        type="button"
        variant="ghost"
      >
        {anyOpen ? "Collapse all" : "Expand all"}
      </Button>
    </div>
  );
}

/** The search, kind filter and folds, and the groups they leave shown. */
export const useKitFind = (groups: Groups) => {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const folds = useGroupFolds();
  const filtering = query.trim() !== "" || kind !== "all";
  const shown = filtering
    ? filterKitGroups(groups, query, kind, kindLabel)
    : groups;
  const bar =
    groups.length > 0 ? (
      <>
        <KitFind
          folds={folds}
          groups={groups}
          kind={kind}
          onKind={setKind}
          onQuery={setQuery}
          query={query}
        />
        {filtering && shown.length === 0 ? (
          <p className="brand-kit__hint">No component matches.</p>
        ) : null}
      </>
    ) : null;
  return { bar, filtering, folds, shown };
};

function Group({
  children,
  folds,
  group: { id, variants },
  handle,
  onAdd,
}: {
  children: ReactNode;
  folds: ReturnType<typeof useGroupFolds>;
  group: Groups[number];
  handle?: ReactNode;
  onAdd?: (kind: Kind) => void;
}) {
  const open = folds.isOpen(id);
  return (
    <section
      aria-label={`${kindLabel(id)} variants`}
      className="brand-kit-components__variants"
      data-folded={open ? undefined : ""}
    >
      <header className="brand-kit-components__variants-head">
        {handle}
        <button
          aria-expanded={open}
          className="brand-kit-components__fold"
          onClick={() => folds.set([id], !open)}
          type="button"
        >
          <ChevronDown aria-hidden size={14} />
          <h3>{kindLabel(id)}</h3>
        </button>
        <span>
          {variants.length} {variants.length === 1 ? "variant" : "variants"}
        </span>
        <Button
          aria-label={`Add ${kindLabel(id)} variant`}
          disabled={!onAdd}
          onClick={() => onAdd?.(id)}
          size="xs"
          type="button"
          variant="outline"
        >
          Add variant
        </Button>
      </header>
      {open ? children : null}
    </section>
  );
}

/**
 * The kit's component styles, a group per kind: each folds to its header,
 * and groups and variants reorder by dragging, except while a search or
 * filter hides some (`locked`), when a drag would lose the hidden ones.
 */
export function BrandKitVariants({
  folds,
  groups,
  locked = false,
  onAdd,
  onReorder,
  children,
}: {
  folds: ReturnType<typeof useGroupFolds>;
  groups: Groups;
  locked?: boolean;
  onAdd?: (kind: Kind) => void;
  onReorder: (styles: ConceptStyle[]) => void;
  children: (style: ConceptStyle, handle: ReactNode) => ReactNode;
}) {
  if (locked) {
    return (
      <>
        {groups.map((group) => (
          <Group folds={folds} group={group} key={group.id} onAdd={onAdd}>
            {group.variants.map((style) => (
              <div key={style.id}>{children(style, null)}</div>
            ))}
          </Group>
        ))}
      </>
    );
  }
  return (
    <SortableList
      itemLabel={(group) => `${kindLabel(group.id)} group`}
      items={groups}
      markDrop
      onReorder={(ids) =>
        onReorder(
          ids.flatMap(
            (id) => groups.find((group) => group.id === id)?.variants ?? []
          )
        )
      }
    >
      {(group, { handle }) => (
        <Group folds={folds} group={group} handle={handle} onAdd={onAdd}>
          <SortableList
            itemLabel={(style) => `${kindLabel(style.kind)} ${style.name}`}
            items={group.variants}
            markDrop
            onReorder={(ids) => {
              const ordered = ids.flatMap(
                (key) => group.variants.find((style) => style.id === key) ?? []
              );
              onReorder(
                groups.flatMap((each) =>
                  each.id === group.id ? ordered : each.variants
                )
              );
            }}
          >
            {(style, ctx) => children(style, ctx.handle)}
          </SortableList>
        </Group>
      )}
    </SortableList>
  );
}
