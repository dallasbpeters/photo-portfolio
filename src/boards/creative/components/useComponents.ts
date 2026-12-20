import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import type { ComponentMotion } from "../../../../config/componentMotion";
import { useConfirm } from "../../../components/admin/ConfirmProvider";
import type { BoardItem } from "../../../types";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { fieldValue } from "../../components/fields";
import { syncKitLogos } from "../../components/logoSync";
import {
  type BrandComponent,
  type ComponentProp,
  draftFrom,
  expandInstance,
  instanceOf,
  newInstance,
  type PropField,
  type PropTarget,
  placeIn,
  resolvedLayers,
  sets,
  stackChildrenAs,
} from "../../components/model";
import { startingProps } from "../../components/startingProps";
import { rememberComponents, useComponentDefs } from "../../components/store";
import { newItemId } from "../../io/newItemId";
import { healStacks } from "../../stack/stackCommands";
import { blockOf } from "../../stack/stackTree";
import { componentsApi } from "./componentsApi";
import { useComponentProps } from "./useComponentProps";

/**
 * The frame editor's brand components (components/model.ts).
 *
 * A component is placed as one item, an instance, drawn from the component.
 * An instance sets the properties the component exposes; nothing else inside
 * it can be changed from the instance. To change the component itself, Edit
 * component opens its layers in place: change anything, expose layers' text
 * or colors as properties, and Done saves it (every instance redraws) and
 * closes it back into the instance.
 *
 * While editing, the open layers carry a link (config.component: c, i, l) so
 * an edit survives a reload and can be finished or cancelled after it.
 */

interface Link {
  c: string;
  i: string;
  l: string;
}

const UUID = /^[0-9a-f-]{36}$/i;

/** The editing link on an open component layer, if it has one. */
export const editLinkOf = (item: BoardItem): Link | null => {
  const o = (item.config as { component?: unknown } | null)?.component as
    | Partial<Link>
    | undefined;
  return item.kind !== "component" &&
    o &&
    typeof o.c === "string" &&
    typeof o.i === "string" &&
    UUID.test(o.i) &&
    typeof o.l === "string"
    ? { c: o.c, i: o.i, l: o.l }
    : null;
};

const shortId = () => newItemId().replaceAll("-", "").slice(0, 12);

const withLink = (item: BoardItem, link: Link): BoardItem => ({
  ...item,
  config: { ...(item.config ?? {}), component: { ...link, base: {} } },
});

interface Editing {
  component: BrandComponent;
  /** The instance being edited through, put back when editing ends. */
  instance: BoardItem;
  props: ComponentProp[];
}

/** The open layers saved as the component, with the properties still set. */
const saveOpened = (
  open: BoardItem[],
  frame: BoardItem,
  editing: Editing,
  keepPlacement: boolean,
  /** Its states, when the screen changed them; null clears them. */
  motion?: ComponentMotion | null
): Promise<BrandComponent> => {
  const { component } = editing;
  const lids = new Set(open.map((l) => editLinkOf(l)?.l));
  // In its own editor with a canvas set (ArtboardSize), the component is
  // that canvas: its size, with the layers where they sit inside it.
  const canvas =
    keepPlacement && frame.config?.canvas === true ? frame : undefined;
  const draft = draftFrom(
    open,
    frame,
    component.name,
    editing.props
      .map((p) => ({ ...p, more: p.more?.filter((t) => lids.has(t.lid)) }))
      .filter((p) => lids.has(p.lid)),
    (l) => editLinkOf(l)?.l ?? null,
    canvas
  );
  const { canvas: _was, motion: had, ...placed } = component.placement;
  const kept = motion === undefined ? had : (motion ?? undefined);
  const where = keepPlacement
    ? { ...placed, ...(canvas ? { canvas: 1 } : {}) }
    : draft.placement;
  return componentsApi.save({
    ...draft,
    id: component.id,
    placement: kept ? { ...where, motion: kept } : where,
  });
};

export const useComponents = ({
  frame,
  items,
  keepPlacement = false,
  onChange,
  select,
}: {
  frame: BoardItem | undefined;
  items: BoardItem[];
  /**
   * Saved without moving where new copies go: a component's own screen
   * (ComponentEditorHost) isn't the frame it was made in.
   */
  keepPlacement?: boolean;
  onChange: (next: BoardItem[]) => void;
  select: (ids: string[]) => void;
}) => {
  const { mutate } = useSWRConfig();
  const { confirm, prompt } = useConfirm();
  const kit = useActiveBrand()?.kit ?? null;
  const kitId = kit?.id ?? null;
  const lookup = useComponentDefs();
  const [components, setComponents] = useState<BrandComponent[]>([]);
  const [stash, setStash] = useState<Editing | null>(null);
  const latest = useRef(items);
  latest.current = items;

  const keep = useCallback((list: BrandComponent[]) => {
    rememberComponents(list);
    setComponents((was) => {
      const byId = new Map(was.map((c) => [c.id, c]));
      for (const c of list) {
        byId.set(c.id, c);
      }
      return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
    });
  }, []);

  useEffect(() => {
    setComponents([]);
    if (!kitId) {
      return;
    }
    let alive = true;
    componentsApi
      .list(kitId)
      .then((list) => alive && keep(list))
      .catch((e: Error) => toast.error(e.message));
    return () => {
      alive = false;
    };
  }, [keep, kitId]);

  // An edit open on this board: the one started here, or one left open by a
  // reload (its instance is put back as it was placed, at the layers' corner).
  const openLayers = items.filter((i) => editLinkOf(i));
  const openLink = openLayers[0] ? editLinkOf(openLayers[0]) : null;
  const openComponent = openLink ? lookup(openLink.c) : null;
  const editing: Editing | null =
    stash ??
    (openLink && openComponent
      ? {
          component: openComponent,
          instance: {
            ...newInstance(openComponent, { x: 0, y: 0 }, []),
            id: openLink.i,
          },
          props: openComponent.props,
        }
      : null);

  const make = useCallback(
    async (picked: BoardItem[]) => {
      if (!(frame && kitId) || picked.length === 0) {
        return;
      }
      // An auto layout brings the layers it holds, at every level.
      const wanted = new Set(
        picked.flatMap((l) => blockOf(latest.current, l.id))
      );
      const chosen = latest.current.filter((l) => wanted.has(l.id));
      if (chosen.some((l) => l.kind === "component")) {
        toast.error("A component can't hold another component yet.");
        return;
      }
      const name = (
        await prompt({
          confirmLabel: "Make component",
          defaultValue: "",
          placeholder: "Vision tag",
          title: `New ${kit?.name ?? "brand"} component`,
        })
      )?.trim();
      if (!name) {
        return;
      }
      try {
        const plain = draftFrom(chosen, frame, name);
        const draft = { ...plain, props: startingProps(plain) };
        const saved = await componentsApi.save({ ...draft, kitId });
        keep([saved]);
        // The chosen layers become one instance, where they were.
        const ids = new Set(chosen.map((l) => l.id));
        const instance = {
          ...newInstance(
            saved,
            {
              x: frame.x + (draft.placement.x ?? 0),
              y: frame.y + (draft.placement.y ?? 0),
            },
            []
          ),
          z: Math.min(...chosen.map((l) => l.z)),
        };
        onChange([...latest.current.filter((i) => !ids.has(i.id)), instance]);
        select([instance.id]);
        toast.success(
          `${name} saved to ${kit?.name ?? "the brand"}. Edit component to choose what each copy can change.`
        );
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save it");
      }
    },
    [frame, keep, kit?.name, kitId, onChange, prompt, select]
  );

  const insert = useCallback(
    (component: BrandComponent) => {
      if (!frame) {
        return;
      }
      const item = newInstance(
        component,
        placeIn(component, frame),
        latest.current
      );
      onChange([...latest.current, item]);
      select([item.id]);
    },
    [frame, onChange, select]
  );

  /** Each of these instances' property values, worked out from its own. */
  const patchInstances = useCallback(
    (
      targets: BoardItem[],
      next: (props: Record<string, string>) => Record<string, string>
    ) => {
      const ids = new Set(targets.map((t) => t.id));
      onChange(
        latest.current.map((i) =>
          ids.has(i.id)
            ? {
                ...i,
                config: {
                  ...(i.config ?? {}),
                  props: next(instanceOf(i)?.props ?? {}),
                },
              }
            : i
        )
      );
    },
    [onChange]
  );

  /** One property set on every selected instance. */
  const setProp = useCallback(
    (targets: BoardItem[], id: string, value: string) =>
      patchInstances(targets, (props) => ({ ...props, [id]: value })),
    [patchInstances]
  );

  const resetProps = useCallback(
    (targets: BoardItem[]) => patchInstances(targets, () => ({})),
    [patchInstances]
  );

  /** The instance made into ordinary layers, no longer linked. */
  const detach = useCallback(
    (item: BoardItem) => {
      const instance = instanceOf(item);
      const component = instance ? lookup(instance.component) : null;
      if (!component) {
        return;
      }
      const expanded = expandInstance(item, component);
      const ids = new Map(expanded.map((layer) => [layer.id, newItemId()]));
      const layers = expanded.map((layer, k) => ({
        ...layer,
        config: layer.config
          ? stackChildrenAs(layer.config, (id) => ids.get(id))
          : null,
        id: ids.get(layer.id) ?? newItemId(),
        z: item.z + k * 0.001,
      }));
      if (layers.length === 0) {
        toast.error("This component has no layers to detach.");
        return;
      }
      onChange([...latest.current.filter((i) => i.id !== item.id), ...layers]);
      select(layers.map((l) => l.id));
    },
    [lookup, onChange, select]
  );

  /** Opens the component's layers in place of this instance. */
  const startEdit = useCallback(
    (item: BoardItem) => {
      const instance = instanceOf(item);
      const component = instance ? lookup(instance.component) : null;
      if (!component || editing) {
        return;
      }
      const layers = resolvedLayers(component, {}).map((layer, k) =>
        withLink(
          {
            body: layer.body,
            config: layer.config,
            creditName: null,
            creditUrl: null,
            fontSize: layer.fontSize,
            height: layer.height,
            id: newItemId(),
            imageUrl: layer.imageUrl,
            kind: layer.kind,
            nodeType: null,
            photoId: null,
            result: null,
            rotation: layer.rotation ?? 0,
            runError: null,
            runState: null,
            textStyle: layer.textStyle ?? null,
            thumbUrl: layer.thumbUrl,
            width: layer.width,
            x: item.x + layer.x,
            y: item.y + layer.y,
            z: item.z + k * 0.001,
          },
          { c: component.id, i: item.id, l: layer.lid }
        )
      );
      // Auto layouts inside list their items by layer id: back to board ids.
      const idOfLid = new Map(
        layers.map((l) => [editLinkOf(l)?.l ?? "", l.id])
      );
      const opened = layers.map((l) =>
        l.config
          ? {
              ...l,
              config: stackChildrenAs(l.config, (lid) => idOfLid.get(lid)),
            }
          : l
      );
      setStash({ component, instance: item, props: component.props });
      onChange([
        ...latest.current.filter((i) => i.id !== item.id),
        ...healStacks(opened),
      ]);
      select([]);
    },
    [editing, lookup, onChange, select]
  );

  const setProps = (props: ComponentProp[]) =>
    editing && setStash({ ...editing, props });

  const expose = (
    layer: BoardItem,
    field: PropField,
    label: string,
    type: ComponentProp["type"]
  ) => {
    const link = editLinkOf(layer);
    if (!(editing && link)) {
      return;
    }
    // The open layers like this one (same field, same value) share it.
    const value = fieldValue(layer, field)?.toLowerCase();
    const more: PropTarget[] =
      field === "body" || value === undefined
        ? []
        : latest.current
            .map((i) => ({ i, l: editLinkOf(i) }))
            .filter(
              ({ i, l }) =>
                l?.i === editing.instance.id &&
                l.l !== link.l &&
                fieldValue(i, field)?.toLowerCase() === value &&
                !editing.props.some((p) => sets(p, l.l, field))
            )
            .map(({ l }) => ({ field, lid: l?.l ?? "" }));
    setProps([
      ...editing.props,
      {
        field,
        id: shortId(),
        lid: link.l,
        name: label,
        type,
        ...(more.length > 0 ? { more } : {}),
      },
    ]);
  };

  /** While editing: a layer's field joins a property that's already there. */
  const share = (layer: BoardItem, field: PropField, propId: string) => {
    const link = editLinkOf(layer);
    if (!(editing && link)) {
      return;
    }
    setProps(
      editing.props.map((p) =>
        p.id === propId
          ? { ...p, more: [...(p.more ?? []), { field, lid: link.l }] }
          : p
      )
    );
  };

  /** A layer of the frame taken into the component being edited. */
  const addToComponent = (layer: BoardItem) => {
    if (!editing) {
      return;
    }
    onChange(
      latest.current.map((i) =>
        i.id === layer.id
          ? withLink(i, {
              c: editing.component.id,
              i: editing.instance.id,
              l: shortId(),
            })
          : i
      )
    );
  };

  const finishEdit = useCallback(
    async (
      save: boolean,
      /** The layers as they are now, and its states (useMotionStates). */
      now?: { items: BoardItem[]; motion: ComponentMotion | null }
    ) => {
      if (!(editing && frame)) {
        return;
      }
      const source = now?.items ?? latest.current;
      const open = source.filter(
        (i) => editLinkOf(i)?.i === editing.instance.id
      );
      const rest = source.filter(
        (i) => editLinkOf(i)?.i !== editing.instance.id
      );
      let { component } = editing;
      if (save && open.length > 0) {
        try {
          component = await saveOpened(
            open,
            frame,
            editing,
            keepPlacement,
            now?.motion
          );
          keep([component]);
          const updated = component;
          void mutate(
            ["kit-components", component.kitId],
            (list?: BrandComponent[]) =>
              list?.map((entry) => (entry.id === updated.id ? updated : entry)),
            { revalidate: false }
          );
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Couldn't save it");
          return;
        }
      }
      const corner =
        open.length > 0
          ? {
              x: Math.min(...open.map((l) => l.x)),
              y: Math.min(...open.map((l) => l.y)),
            }
          : { x: editing.instance.x, y: editing.instance.y };
      const back: BoardItem = save
        ? {
            ...editing.instance,
            height: component.height,
            width: component.width,
            x: corner.x,
            y: corner.y,
            z: Math.min(...open.map((l) => l.z), editing.instance.z),
          }
        : editing.instance;
      setStash(null);
      onChange([...rest, back]);
      select([back.id]);
      if (save) {
        toast.success(`${component.name} saved. Every copy has the change.`);
        // A brand logo drawn from this component follows it.
        const saved = component;
        syncKitLogos(saved)
          .then((n) => {
            if (n > 0) {
              toast.success(
                `The brand's ${n === 1 ? "logo" : `${n} logos`} now show the new ${saved.name}.`
              );
            }
          })
          .catch((e: Error) =>
            toast.error(`Couldn't update the brand logo: ${e.message}`)
          );
      }
    },
    [editing, frame, keep, keepPlacement, mutate, onChange, select]
  );

  const remove = useCallback(
    async (component: BrandComponent) => {
      const ok = await confirm({
        confirmLabel: "Delete",
        description:
          "Copies already placed will show as an empty box. Detach them first to keep them as layers.",
        title: `Delete ${component.name}?`,
      });
      if (!ok) {
        return;
      }
      try {
        await componentsApi.remove(component.id);
        setComponents((was) => was.filter((c) => c.id !== component.id));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't delete it");
      }
    },
    [confirm]
  );

  const { addProp, joinProp } = useComponentProps(keep);

  return {
    addProp,
    addToComponent,
    components,
    detach,
    editing,
    expose,
    finishEdit,
    insert,
    joinProp,
    kitName: kit?.name ?? null,
    lookup,
    make,
    remove,
    resetProps,
    setProp,
    setProps,
    share,
    startEdit,
  };
};
