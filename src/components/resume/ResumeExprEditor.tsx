import { Plus, Trash2 } from "lucide-react";
import { evaluate, type ResumeScope } from "../../../config/resumeEval";
import type { FieldEntry } from "../../../config/resumeFields";
import type { ResumeExpr, ResumeExprKind } from "../../../config/resumeLayout";
import { Button } from "../ui/button";
import { ChoiceField, TextField } from "./ResumeFields";

/**
 * One expression: what a text prints. Its kind is picked first, and the kind
 * decides the fields under it. A kind that holds other expressions (joined
 * parts, a first-that-is-filled list, a prefix) shows this same editor again
 * for each of them.
 */

const KINDS: { label: string; value: ResumeExprKind }[] = [
  { label: "Fixed words", value: "static" },
  { label: "A field", value: "field" },
  { label: "Words with {fields}", value: "template" },
  { label: "Parts, joined", value: "join" },
  { label: "A list, joined", value: "listJoin" },
  { label: "A date range", value: "dateRange" },
  { label: "A month and year", value: "monthYear" },
  { label: "The first part that is filled", value: "fallback" },
  { label: "A prefix, then a value", value: "prefixed" },
];

const BLANK: ResumeExpr = { kind: "static", value: "" };

/** An expression of a kind, keeping what the old one had where it fits. */
const ofKind = (kind: ResumeExprKind, was: ResumeExpr): ResumeExpr => {
  const path = "path" in was && was.path ? was.path : "resume.name";
  switch (kind) {
    case "field":
    case "monthYear":
      return { kind, path };
    case "template":
      return { kind, value: "value" in was ? was.value : `{${path}}` };
    case "join":
      return { kind, parts: [was], separator: ", " };
    case "fallback":
      return { kind, parts: [was] };
    case "listJoin":
      return { kind, separator: ", ", source: "resume.skills" };
    case "dateRange":
      return { end: "job.end", kind, start: "job.start" };
    case "prefixed":
      return { expr: was, kind, prefix: "" };
    default:
      return { kind: "static", value: "value" in was ? was.value : "" };
  }
};

interface Shared {
  fields: FieldEntry[];
  scope: ResumeScope;
}

function PathField({
  fields,
  label,
  lists = false,
  onChange,
  optional = false,
  value,
}: {
  fields: FieldEntry[];
  label: string;
  lists?: boolean;
  onChange: (path: string) => void;
  optional?: boolean;
  value: string;
}) {
  const offered = fields.filter((f) => (f.kind === "list") === lists);
  const known = offered.some((f) => f.path === value);
  const options = [
    ...(optional ? [{ label: "None", value: "" }] : []),
    ...(known || !value ? [] : [{ label: `${value} (not found)`, value }]),
    ...offered.map((f) => ({
      label: f.sample ? `${f.path} — ${f.sample}` : f.path,
      value: f.path,
    })),
  ];
  return (
    <ChoiceField
      label={label}
      onChange={onChange}
      options={options}
      placeholder="Pick a field"
      value={value}
    />
  );
}

function Parts({
  onChange,
  parts,
  shared,
}: {
  onChange: (parts: ResumeExpr[]) => void;
  parts: ResumeExpr[];
  shared: Shared;
}) {
  return (
    <div className="resume-expr__parts">
      {parts.map((part, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: parts have no id and keep their place while edited
        <div className="resume-expr__part" key={index}>
          <ResumeExprEditor
            expr={part}
            onChange={(next) =>
              onChange(parts.map((p, i) => (i === index ? next : p)))
            }
            {...shared}
          />
          <Button
            aria-label="Remove this part"
            onClick={() => onChange(parts.filter((_, i) => i !== index))}
            size="icon-xs"
            tone="danger"
            type="button"
            variant="ghost"
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}
      <div className="resume-rows__add">
        <Button
          onClick={() => onChange([...parts, { kind: "field", path: "" }])}
          size="xs"
          type="button"
          variant="outline"
        >
          <Plus aria-hidden />
          Add a part
        </Button>
      </div>
    </div>
  );
}

function Details({
  expr,
  onChange,
  shared,
}: {
  expr: ResumeExpr;
  onChange: (expr: ResumeExpr) => void;
  shared: Shared;
}) {
  const { fields } = shared;
  switch (expr.kind) {
    case "static":
      return (
        <TextField
          label="Words"
          onChange={(value) => onChange({ ...expr, value })}
          value={expr.value}
        />
      );
    case "template":
      return (
        <TextField
          hint="Put a field's path in braces: {job.title} at {job.company}"
          label="Words"
          onChange={(value) => onChange({ ...expr, value })}
          value={expr.value}
        />
      );
    case "field":
    case "monthYear":
      return (
        <PathField
          fields={fields}
          label="Field"
          onChange={(path) => onChange({ ...expr, path })}
          value={expr.path}
        />
      );
    case "listJoin":
      return (
        <>
          <PathField
            fields={fields}
            label="List"
            lists
            onChange={(source) => onChange({ ...expr, source })}
            value={expr.source}
          />
          <TextField
            hint="Leave empty when the list holds plain words."
            label="Field of each entry"
            onChange={(path) => {
              const { path: _old, ...rest } = expr;
              onChange(path ? { ...rest, path } : rest);
            }}
            value={expr.path ?? ""}
          />
          <TextField
            label="Between entries"
            onChange={(separator) => onChange({ ...expr, separator })}
            value={expr.separator}
          />
        </>
      );
    case "dateRange":
      return (
        <>
          <PathField
            fields={fields}
            label="From"
            onChange={(start) => onChange({ ...expr, start })}
            value={expr.start}
          />
          <PathField
            fields={fields}
            label="To"
            onChange={(end) => onChange({ ...expr, end })}
            value={expr.end}
          />
          <PathField
            fields={fields}
            label="“Present” when this is yes"
            onChange={(current) => {
              const { current: _old, ...rest } = expr;
              onChange(current ? { ...rest, current } : rest);
            }}
            optional
            value={expr.current ?? ""}
          />
        </>
      );
    case "join":
      return (
        <>
          <TextField
            label="Between parts"
            onChange={(separator) => onChange({ ...expr, separator })}
            value={expr.separator}
          />
          <Parts
            onChange={(parts) => onChange({ ...expr, parts })}
            parts={expr.parts}
            shared={shared}
          />
        </>
      );
    case "fallback":
      return (
        <Parts
          onChange={(parts) => onChange({ ...expr, parts })}
          parts={expr.parts}
          shared={shared}
        />
      );
    default:
      return (
        <>
          <TextField
            label="Prefix"
            onChange={(prefix) => onChange({ ...expr, prefix })}
            value={expr.prefix}
          />
          <ResumeExprEditor
            expr={expr.expr}
            onChange={(inner) => onChange({ ...expr, expr: inner })}
            {...shared}
          />
        </>
      );
  }
}

export function ResumeExprEditor({
  expr = BLANK,
  fields,
  onChange,
  scope,
}: {
  expr?: ResumeExpr;
  fields: FieldEntry[];
  onChange: (expr: ResumeExpr) => void;
  scope: ResumeScope;
}) {
  const sample = evaluate(expr, scope);
  return (
    <div className="resume-expr">
      <ChoiceField
        label="Kind"
        onChange={(kind) => onChange(ofKind(kind as ResumeExprKind, expr))}
        options={KINDS}
        value={expr.kind}
      />
      <Details expr={expr} onChange={onChange} shared={{ fields, scope }} />
      <p className="resume-expr__sample">
        {sample ? `Prints: ${sample}` : "Prints nothing now."}
      </p>
    </div>
  );
}
