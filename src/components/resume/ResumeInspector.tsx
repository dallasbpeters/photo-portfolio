import { type ReactNode, useState } from "react";
import type { ResumeContent } from "../../../config/resumeContent";
import {
  childrenAt,
  NODE_TYPE_LABELS,
  type NodePath,
  nodeAt,
  patchNode,
  unusedRules,
} from "../../../config/resumeEdit";
import {
  collectFields,
  type FieldEntry,
  scopeAtPath,
} from "../../../config/resumeFields";
import {
  RESUME_TAGS,
  type ResumeNode,
  RULE_NAME,
} from "../../../config/resumeLayout";
import type { ResumeDesign } from "../../../config/resumeTemplates";
import {
  PAGE_RULE,
  type ResumeRule,
  type ResumeTheme,
} from "../../../config/resumeTheme";
import { Button } from "../ui/button";
import { ResumeExprEditor } from "./ResumeExprEditor";
import { CheckField, ChoiceField, TextField } from "./ResumeFields";
import { ResumeRuleEditor } from "./ResumeRuleEditor";

/**
 * The settings of what is picked: a node's name, its words, when it shows,
 * what it repeats over, and the rule that styles it. With nothing picked, it
 * is the sheet itself: the page rule.
 */

const ID = /^[a-z][a-zA-Z0-9-]{0,39}$/;
const AS = /^[a-z][a-zA-Z0-9]{0,23}$/;
const NONE = "";

const TAG_OPTIONS = [
  { label: "A paragraph", value: NONE },
  ...RESUME_TAGS.map((tag) => ({
    label: `Heading ${tag.slice(1)}`,
    value: tag,
  })),
];

interface Props {
  content: ResumeContent;
  design: ResumeDesign;
  onDesign: (design: ResumeDesign) => void;
  /** A rename: the same node under a new path. Not a new pick. */
  onRename: (path: NodePath) => void;
  selected: NodePath;
}

const pathOptions = (fields: FieldEntry[], lists: boolean) => [
  { label: "None", value: NONE },
  ...fields
    .filter((f) => !lists || f.kind === "list")
    .map((f) => ({
      label: f.sample ? `${f.path} — ${f.sample}` : f.path,
      value: f.path,
    })),
];

function Section({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section className="resume-inspector__section">
      <h3 className="resume-inspector__heading">{title}</h3>
      {children}
    </section>
  );
}

function PageSettings({
  design,
  onDesign,
}: Pick<Props, "design" | "onDesign">) {
  const unused = unusedRules(design.layout, design.theme, PAGE_RULE);
  const prune = () => {
    const theme: ResumeTheme = {};
    for (const [name, rule] of Object.entries(design.theme)) {
      if (!unused.includes(name)) {
        theme[name] = rule;
      }
    }
    onDesign({ ...design, theme });
  };
  // A theme need not hold a page rule, though its type says every name does.
  const pageRule: ResumeRule | undefined = design.theme[PAGE_RULE];
  return (
    <>
      <Section title="The sheet">
        <p className="resume-field__hint">
          Nothing is picked, so this is the page itself: its ground, its
          margins, and the typeface and size everything starts from. Pick a part
          on the sheet or in the layout to change that part.
        </p>
        <ResumeRuleEditor
          name={PAGE_RULE}
          onChange={(rule) =>
            onDesign({
              ...design,
              theme: { ...design.theme, [PAGE_RULE]: rule },
            })
          }
          rule={pageRule ?? {}}
        />
      </Section>
      {unused.length > 0 ? (
        <Section title="Rules not in use">
          <p className="resume-field__hint">{unused.join(", ")}</p>
          <div className="resume-rows__add">
            <Button onClick={prune} size="xs" type="button" variant="outline">
              Remove them
            </Button>
          </div>
        </Section>
      ) : null}
    </>
  );
}

function RuleSettings({
  design,
  node,
  onDesign,
  patch,
  selected,
}: {
  design: ResumeDesign;
  node: ResumeNode;
  onDesign: (design: ResumeDesign) => void;
  patch: (change: Partial<ResumeNode>) => void;
  selected: NodePath;
}) {
  const [fresh, setFresh] = useState("");
  const names = Object.keys(design.theme).sort();
  const canMake = RULE_NAME.test(fresh) && !(fresh in design.theme);
  const make = () => {
    // A new rule starts as a copy of the one it replaces, so nothing jumps.
    const copy: ResumeRule = { ...design.theme[node.style ?? ""] };
    onDesign({
      layout: patchNode(design.layout, selected, { style: fresh }),
      theme: { ...design.theme, [fresh]: copy },
    });
    setFresh("");
  };
  return (
    <Section title="Style">
      <ChoiceField
        hint="A rule is shared. Every part that names it changes with it."
        label="Rule"
        onChange={(style) => patch({ style: style || undefined })}
        options={[
          { label: "None", value: NONE },
          ...names.map((name) => ({ label: name, value: name })),
        ]}
        value={node.style ?? NONE}
      />
      <div className="resume-inspector__make">
        <TextField
          face="mono"
          label="A new rule, only for this part"
          onChange={setFresh}
          placeholder="ruleName"
          value={fresh}
        />
        <Button
          disabled={!canMake}
          onClick={make}
          size="xs"
          type="button"
          variant="outline"
        >
          Make
        </Button>
      </div>
      {node.style ? (
        <ResumeRuleEditor
          name={node.style}
          onChange={(rule) =>
            onDesign({
              ...design,
              theme: { ...design.theme, [node.style ?? ""]: rule },
            })
          }
          rule={design.theme[node.style] ?? {}}
        />
      ) : null}
    </Section>
  );
}

function NameField({
  node,
  onRename,
  siblings,
}: {
  node: ResumeNode;
  onRename: (id: string) => void;
  siblings: ResumeNode[];
}) {
  const [draft, setDraft] = useState(node.id);
  const taken = siblings.some((s) => s.id === draft && s !== node);
  const ok = ID.test(draft) && !taken;
  const hint = ok
    ? `${NODE_TYPE_LABELS[node.type]}. The name is how the layout lists it.`
    : "Start with a small letter; letters, numbers and hyphens; not a name beside it.";
  return (
    <TextField
      face="mono"
      hint={hint}
      label="Name"
      onChange={(id) => {
        setDraft(id);
        const free = !siblings.some((s) => s.id === id && s !== node);
        if (ID.test(id) && free) {
          onRename(id);
        }
      }}
      value={draft}
    />
  );
}

function ShowAndRepeat({
  fields,
  node,
  patch,
}: {
  fields: FieldEntry[];
  node: ResumeNode;
  patch: (change: Partial<ResumeNode>) => void;
}) {
  const shownWhen = node.when?.kind === "present" ? node.when.path : NONE;
  return (
    <Section title="When and how often">
      <ChoiceField
        hint="The part is left out while this field is empty."
        label="Show only when this is filled"
        onChange={(path) =>
          patch({ when: path ? { kind: "present", path } : undefined })
        }
        options={pathOptions(fields, false)}
        value={shownWhen}
      />
      <ChoiceField
        hint="Drawn once for each entry of the list."
        label="Repeat for each entry of"
        onChange={(source) =>
          patch({
            repeat: source
              ? { as: node.repeat?.as ?? "item", source }
              : undefined,
          })
        }
        options={pathOptions(fields, true)}
        value={node.repeat?.source ?? NONE}
      />
      {node.repeat ? (
        <TextField
          face="mono"
          hint={`Inside, the entry's fields are ${node.repeat.as}.title and so on.`}
          label="Name of one entry"
          onChange={(as) => {
            if (AS.test(as) && node.repeat) {
              patch({ repeat: { ...node.repeat, as } });
            }
          }}
          value={node.repeat.as}
        />
      ) : null}
      {node.type === "view" ? (
        <CheckField
          checked={node.keepTogether === true}
          label="Keep on one sheet when printed"
          onChange={(on) => patch({ keepTogether: on ? true : undefined })}
        />
      ) : null}
    </Section>
  );
}

function Words({
  fields,
  node,
  patch,
  scope,
}: {
  fields: FieldEntry[];
  node: ResumeNode;
  patch: (change: Partial<ResumeNode>) => void;
  scope: Record<string, unknown>;
}) {
  const hasRuns = (node.children?.length ?? 0) > 0;
  return (
    <Section title="Words">
      {node.type === "text" ? (
        <ChoiceField
          label="Reads as"
          onChange={(tag) =>
            patch({ tag: RESUME_TAGS.find((t) => t === tag) ?? undefined })
          }
          options={TAG_OPTIONS}
          value={node.tag ?? NONE}
        />
      ) : null}
      {hasRuns ? (
        <p className="resume-field__hint">
          This text is made of runs of words. Pick a run under it in the layout
          to change its words.
        </p>
      ) : (
        <ResumeExprEditor
          expr={node.content}
          fields={fields}
          onChange={(content) => patch({ content })}
          scope={scope}
        />
      )}
      <CheckField
        checked={node.href !== undefined}
        label="It is a link"
        onChange={(on) =>
          patch({ href: on ? { kind: "field", path: "" } : undefined })
        }
      />
      {node.href ? (
        <ResumeExprEditor
          expr={node.href}
          fields={fields}
          onChange={(href) => patch({ href })}
          scope={scope}
        />
      ) : null}
    </Section>
  );
}

export function ResumeInspector({
  content,
  design,
  onDesign,
  onRename,
  selected,
}: Props) {
  const node = nodeAt(design.layout, selected);
  if (!node) {
    return (
      <div className="resume-inspector">
        <PageSettings design={design} onDesign={onDesign} />
      </div>
    );
  }
  const scope = scopeAtPath(design.layout, { resume: content }, selected);
  const fields = collectFields(scope);
  const patch = (change: Partial<ResumeNode>) =>
    onDesign({ ...design, layout: patchNode(design.layout, selected, change) });
  const parent = selected.slice(0, -1);
  return (
    <div className="resume-inspector">
      <Section title={NODE_TYPE_LABELS[node.type]}>
        <NameField
          node={node}
          onRename={(id) => {
            patch({ id });
            onRename([...parent, id]);
          }}
          siblings={childrenAt(design.layout, parent)}
        />
        {node.type === "image" ? (
          <ChoiceField
            hint="The field that holds the picture's address."
            label="Picture"
            onChange={(src) => patch({ src: src || undefined })}
            options={pathOptions(fields, false)}
            value={node.src ?? NONE}
          />
        ) : null}
      </Section>
      {node.type === "text" || node.type === "span" ? (
        <Words fields={fields} node={node} patch={patch} scope={scope} />
      ) : null}
      <ShowAndRepeat fields={fields} node={node} patch={patch} />
      <RuleSettings
        design={design}
        node={node}
        onDesign={onDesign}
        patch={patch}
        selected={selected}
      />
    </div>
  );
}
