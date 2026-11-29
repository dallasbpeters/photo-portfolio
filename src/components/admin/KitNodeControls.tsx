import { useId, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  isNodeRole,
  NODE_ROLE_LABELS,
  NODE_ROLES,
  type NodeRole,
  SLOT_LABELS,
  slotsForType,
} from "../../../config/componentNodes.js";
import type {
  BrandComponent,
  ComponentProp,
} from "../../boards/components/model";
import { nodeStarter } from "../../boards/components/nodeStarters";
import { componentsApi } from "../../boards/creative/components/componentsApi";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

/**
 * The kit editor's controls for whiteboard nodes (config/componentNodes.ts):
 * starting a Note, Image or Drawing node in the kit's look, choosing which
 * node a component is, and what each of its properties does on the board.
 */

const NONE = "none";

/** "New Note / Image / Drawing node": saved to the kit, ready to place. */
export function NewNodeButtons({
  brandDoc,
  kitId,
  label = "New whiteboard node",
  onSaved,
}: {
  brandDoc: BrandKitDoc;
  kitId: string;
  label?: string;
  onSaved: (component: BrandComponent) => void;
}) {
  const [busy, setBusy] = useState<NodeRole | null>(null);
  const make = async (role: NodeRole) => {
    setBusy(role);
    try {
      onSaved(
        await componentsApi.save({ ...nodeStarter(role, brandDoc), kitId })
      );
      toast.success(
        `${NODE_ROLE_LABELS[role]} node added. Restyle it on a board with Edit component.`
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the node");
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="kit-nodes__new">
      <span className="kit-nodes__new-label">{label}</span>
      {NODE_ROLES.map((role) => (
        <Button
          disabled={busy !== null}
          key={role}
          onClick={() => void make(role)}
          size="xs"
          title={`A ${NODE_ROLE_LABELS[role]} node in this brand's look`}
          type="button"
          variant="ghost"
        >
          {NODE_ROLE_LABELS[role]}
        </Button>
      ))}
    </div>
  );
}

/** Which whiteboard node a component is, or none. */
export function NodeRoleSelect({
  component,
  onChange,
}: {
  component: BrandComponent;
  onChange: (next: BrandComponent) => void;
}) {
  const role = component.placement.node ?? NONE;
  return (
    <div className="kit-nodes__role">
      <Select
        items={[
          { label: "Not a node", value: NONE },
          ...NODE_ROLES.map((r) => ({
            label: `${NODE_ROLE_LABELS[r]} node`,
            value: r,
          })),
        ]}
        onValueChange={(next) => {
          const { node: _old, ...rest } = component.placement;
          onChange({
            ...component,
            placement: isNodeRole(next) ? { ...rest, node: next } : rest,
          });
        }}
        value={role}
      >
        <SelectTrigger aria-label="Whiteboard node" size="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Not a node</SelectItem>
          {NODE_ROLES.map((r) => (
            <SelectItem key={r} value={r}>
              {NODE_ROLE_LABELS[r]} node
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * What one property does on the board, and whether it is a port. Shown only
 * on a node, and only for a property a behaviour can sit on.
 */
export function SlotFields({
  onChange,
  prop,
}: {
  onChange: (patch: Partial<ComponentProp>) => void;
  prop: ComponentProp;
}) {
  const portId = useId();
  const choices = slotsForType(prop.type);
  if (choices.length === 0) {
    return null;
  }
  return (
    <div className="kit-nodes__slot">
      <div className="kit-nodes__slot-choice">
        <Select
          items={[
            { label: "Fixed", value: NONE },
            ...choices.map((s) => ({ label: SLOT_LABELS[s], value: s })),
          ]}
          onValueChange={(next) => {
            const slot = choices.find((s) => s === next);
            // Fixed again: no behaviour, so no port either.
            onChange(slot ? { slot } : { port: undefined, slot: undefined });
          }}
          value={prop.slot ?? NONE}
        >
          <SelectTrigger aria-label={`What ${prop.name} does`} size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Fixed</SelectItem>
            {choices.map((s) => (
              <SelectItem key={s} value={s}>
                {SLOT_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {prop.slot ? (
        <label className="kit-canvas-components__override" htmlFor={portId}>
          <Checkbox
            aria-label={`Wire ${prop.name} out as a port`}
            checked={prop.port === true}
            id={portId}
            onChange={(event) =>
              onChange({ port: event.currentTarget.checked || undefined })
            }
          />
          Port
        </label>
      ) : null}
    </div>
  );
}
