import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import FilterRemoveIcon from "@hugeicons-pro/core-stroke-sharp/FilterRemoveIcon";
import { useState } from "react";
import { Accordion } from "../kit/Accordion";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Input } from "../kit/Input";
import { Link } from "../kit/Link";
import { Text } from "../kit/Text";
import { go, stages } from "../navigation";
import { AppIcon } from "./AppIcon";
import "./Manual.css";

const STAGE_GUIDES: Record<string, string[]> = {
  draft: [
    "Pick the sections to compose; each paragraph cites the findings it came from.",
    "Edit freely. A paragraph you change is marked as yours and is never regenerated.",
    "Export when every section shows Current Stage Complete.",
  ],
  evidence: [
    "Pretext proposes search topics from your key findings.",
    "Shortlist or exclude each paper. Excluded papers keep the reason you gave.",
    "Move on once every topic has at least one shortlisted paper.",
  ],
  "full-text": [
    "Open each shortlisted paper and link passages to a finding.",
    "Papers without automatic full text are marked Needs Full Text; upload the PDF to continue.",
    "Draft an interpretation for each linked passage, then mark the paper reviewed.",
  ],
  ingestion: [
    "Upload the protocol, statistical analysis plan and results tables.",
    "Optional documents (CSR, prior publications) improve the background section.",
    "Pretext extracts tables and figures; check the summary on the right before continuing.",
  ],
  results: [
    "Review each parsed result against its source table.",
    "Mark the findings that belong in the manuscript as key findings.",
    "Approve the results summary to unlock evidence screening.",
  ],
};

const EXTRA = [
  {
    details: [
      "Choose New project on Your Projects and give the study a name.",
      "Use the More menu on a row to rename, archive or delete a project.",
      "Archived projects are hidden from the All tab but kept until you delete them.",
    ],
    title: "Project setup",
    value: "setup",
  },
  {
    details: [
      "Reviewers leave comments on the manuscript draft.",
      "Each comment links back to the paragraph and the evidence behind it.",
      "Resolve a comment by revising the paragraph or replying with a reason.",
    ],
    title: "Reviewer response",
    value: "reviewer",
  },
];

interface ManualSection {
  details: string[];
  step?: number;
  title: string;
  value: string;
}

const SECTIONS: ManualSection[] = [
  EXTRA[0],
  ...stages.map(([title, description, slug], index) => ({
    details: STAGE_GUIDES[slug] ?? [description],
    step: index + 1,
    title,
    value: slug,
  })),
  EXTRA[1],
];

export function Manual() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string[]>(["setup"]);
  const needle = query.trim().toLowerCase();
  const matches = SECTIONS.filter((section) =>
    [section.title, ...section.details].join(" ").toLowerCase().includes(needle)
  );
  return (
    <main className="manual">
      <div className="manual__head">
        <Text variant="h1">Pretext user manual</Text>
        <Text variant="lead">
          How a study moves from uploaded documents to a traceable manuscript.
        </Text>
      </div>
      <Input
        className="manual__search"
        label="Search the manual"
        onValueChange={(value) => {
          setQuery(value);
          if (value.trim()) {
            setOpen(
              SECTIONS.filter((section) =>
                [section.title, ...section.details]
                  .join(" ")
                  .toLowerCase()
                  .includes(value.trim().toLowerCase())
              ).map((section) => section.value)
            );
          }
        }}
        placeholder="Search the manual"
        value={query}
      />
      {matches.length ? (
        <Accordion
          items={matches.map((section) => ({
            details: (
              <ol className="manual__steps">
                {section.details.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
            ),
            summary: section.step ? (
              <Badge variant="info">Stage {section.step}</Badge>
            ) : undefined,
            title: section.title,
            value: section.value,
          }))}
          multiple
          onValueChange={setOpen}
          value={open}
        />
      ) : (
        <Card title="Nothing in the manual matches" variant="no-border">
          <Text variant="body">
            Try a stage name such as “screening” or “drafting”.
          </Text>
          <Button
            leadingIcon={<AppIcon icon={FilterRemoveIcon} />}
            onClick={() => setQuery("")}
            variant="no-border-text"
          >
            Clear search
          </Button>
        </Card>
      )}
      <Card title="Still stuck?" variant="border-left-primary">
        <Text variant="body">
          The component kit shows every control used in Pretext and what each
          state looks like. <Link href="#/kit">Open the component kit</Link>
        </Text>
        <div className="manual__actions">
          <Button
            leadingIcon={<AppIcon icon={ArrowLeft01Icon} />}
            onClick={() => go("/dashboard")}
            variant="secondary"
          >
            Back to Your Projects
          </Button>
        </div>
      </Card>
    </main>
  );
}
