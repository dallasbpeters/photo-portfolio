import AlertCircleIcon from "@hugeicons-pro/core-stroke-sharp/AlertCircleIcon";
import CheckmarkCircle02Icon from "@hugeicons-pro/core-stroke-sharp/CheckmarkCircle02Icon";
import { useState } from "react";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { Input } from "../kit/Input";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { projects } from "../navigation";
import { Glyph } from "./Glyph";
import type { StudyState } from "./useStudy";
import "./StudyDigest.css";

interface Digest {
  design: string;
  endpoint: string;
  objective: string;
  population: string;
}

const FIELDS: [keyof Digest, string][] = [
  ["objective", "Primary objective"],
  ["design", "Study design"],
  ["population", "Population"],
  ["endpoint", "Primary endpoint"],
];

/** What the demo's protocol synopses yield, before anyone edits them. */
function seededDigest(project: string): Digest {
  const row = projects.find((p) => p.id === project);
  if (project === "RA DMARD Vin Thesis") {
    return {
      design: row?.detail ?? "Observational study",
      endpoint: "Disease activity (DAS28) at 6 months of treatment.",
      objective:
        "Compare disease control, quality of life and costs across DMARD regimens in newly diagnosed rheumatoid arthritis.",
      population: "Adults newly diagnosed with rheumatoid arthritis.",
    };
  }
  // The other seeded projects share the LMX-318 study materials.
  if (row) {
    return {
      design:
        "In vitro study across a panel of eight breast cancer cell lines, alone and with fulvestrant.",
      endpoint: "Cell viability after 72 hours of continuous exposure.",
      objective:
        "Measure how LMX-318 affects viability in PIK3CA-mutant and wild-type breast cancer cell lines.",
      population:
        "Breast cancer cell lines profiled for PIK3CA, PTEN and ESR1 status.",
    };
  }
  // A new project: nothing is known until its protocol is read.
  return {
    design: "",
    endpoint: "",
    objective: "",
    population: "",
  };
}

const key = (project: string) => `pretext-digest-${project}`;

function readDigest(project: string): Digest {
  try {
    const saved = localStorage.getItem(key(project));
    return saved ? JSON.parse(saved) : seededDigest(project);
  } catch {
    return seededDigest(project);
  }
}

/**
 * The stage's high point: once the protocol is read, the study digest is
 * ready. Said near the page title, with what it is used for and a clear
 * way to open and edit it.
 */
export function StudyDigest({
  project,
  state,
}: {
  project: string;
  state: StudyState;
}) {
  const { toast } = useToast();
  const [digest, setDigest] = useState(() => readDigest(project));
  const [draft, setDraft] = useState(digest);
  const [open, setOpen] = useState(false);
  const source = state.files.find(
    (f) => f.category === "context" && f.status === "parsed"
  );
  if (!source) {
    return null;
  }
  const missing = !digest.objective.trim();
  const save = () => {
    setDigest(draft);
    try {
      localStorage.setItem(key(project), JSON.stringify(draft));
    } catch {
      // Kept for this visit without storage.
    }
    toast("Study digest saved. Later stages use your version.");
  };
  return (
    <section
      aria-label="Study digest"
      className="study-digest"
      data-tone={missing ? "attention" : "done"}
    >
      <Glyph
        className="study-digest__icon"
        icon={missing ? AlertCircleIcon : CheckmarkCircle02Icon}
      />
      <div className="study-digest__text">
        <Text as="h2" variant="section-heading">
          {missing
            ? "Study digest needs a primary objective"
            : "Study digest ready"}
        </Text>
        <Text variant="small">
          {missing
            ? `Pretext read ${source.name} but couldn't find a primary objective. Add one to finish Project setup.`
            : `Pretext condensed ${source.name} into the digest that writes your findings, sets up literature searches and drafts the manuscript.`}
        </Text>
      </div>
      <Button
        onClick={() => {
          setDraft(digest);
          setOpen(true);
        }}
        variant={missing ? "primary" : "ghost"}
      >
        {missing ? "Add objective" : "View digest"}
      </Button>
      <Dialog
        cancelLabel="Cancel"
        confirmLabel="Save digest"
        description="Later stages work from this, not from re-reading your protocol. Check the objective and endpoint, and fix anything wrong."
        onConfirm={save}
        onOpenChange={setOpen}
        open={open}
        title="Study digest"
      >
        <div className="study-digest__fields">
          {FIELDS.map(([field, label]) => (
            <Input
              key={field}
              label={label}
              onValueChange={(value) =>
                setDraft((d) => ({ ...d, [field]: value }))
              }
              placeholder={`Not found in the protocol. Add the ${label.toLowerCase()}.`}
              showLabel
              value={draft[field]}
              variant="text-field"
            />
          ))}
        </div>
      </Dialog>
    </section>
  );
}
