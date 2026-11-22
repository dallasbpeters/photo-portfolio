import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import Link01Icon from "@hugeicons-pro/core-stroke-sharp/Link01Icon";
import Link04Icon from "@hugeicons-pro/core-stroke-sharp/Link04Icon";
import Unlink01Icon from "@hugeicons-pro/core-stroke-sharp/Unlink01Icon";
import { useState } from "react";
import { Accordion } from "../kit/Accordion";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { ListItem } from "../kit/ListItem";
import { Select } from "../kit/Select";
import { Tag, TagToggle } from "../kit/Tag";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { Glyph } from "./Glyph";
import { SkeletonRows, StageLocked, useSimulatedLoad } from "./StageParts";
import { keyFindings, type Paper, papers, readerSections } from "./studyData";
import {
  type EvidenceLink,
  type StudyState,
  shortlisted,
  toggleIn,
  type UpdateStudy,
} from "./useStudy";
import "./FullTextStage.css";

const READER_MS = 400;
const EXCERPT = 140;

const findingLabel = (id: string) =>
  keyFindings.find((f) => f.id === id)?.label ?? id;

const passageOf = (link: EvidenceLink) => {
  const paper = papers.find((p) => p.id === link.paperId);
  const section = paper
    ? readerSections(paper).find((s) => s.id === link.passageId)
    : undefined;
  return { paper, section };
};

function Passage({
  heading,
  id,
  text,
  paper,
  links,
  onLink,
}: {
  heading: string;
  id: string;
  text: string;
  paper: Paper;
  links: EvidenceLink[];
  onLink: (findingId: string) => void;
}) {
  const [linking, setLinking] = useState(false);
  const [finding, setFinding] = useState<string>(keyFindings[0].id);
  const linked = links.filter((l) => l.passageId === id);
  return (
    <section aria-labelledby={`${id}-h`} className="full-text__passage">
      <Text as="h3" id={`${id}-h`} variant="h4">
        {heading}
      </Text>
      <Text variant="body-serif">{text}</Text>
      <div className="full-text__passage-meta">
        {linked.map((l) => (
          <Badge key={l.id} variant="info">
            Linked: {findingLabel(l.findingId)}
          </Badge>
        ))}
        {linking ? (
          <div className="full-text__link-form">
            <Select
              label={`Finding for ${heading} of ${paper.title}`}
              onValueChange={setFinding}
              options={keyFindings.map((f) => ({
                label: f.label,
                value: f.id,
              }))}
              value={finding}
            />
            <Button
              leadingIcon={<Glyph icon={Link01Icon} />}
              onClick={() => {
                onLink(finding);
                setLinking(false);
              }}
            >
              Link passage
            </Button>
            <Button
              leadingIcon={<Glyph icon={Cancel01Icon} />}
              onClick={() => setLinking(false)}
              variant="no-border-text"
            >
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            leadingIcon={<Glyph icon={Link04Icon} />}
            onClick={() => setLinking(true)}
            variant="no-border"
          >
            Link to a finding
          </Button>
        )}
      </div>
    </section>
  );
}

function Reader({
  paper,
  state,
  update,
}: {
  paper: Paper;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const loading = useSimulatedLoad(READER_MS, paper.id);
  const read = state.readPapers.includes(paper.id);
  const link = (passageId: string, findingId: string) => {
    const exists = state.links.some(
      (l) => l.passageId === passageId && l.findingId === findingId
    );
    if (exists) {
      toast("That passage is already linked to this finding.");
      return;
    }
    const id = crypto.randomUUID();
    update((s) => ({
      ...s,
      links: [...s.links, { findingId, id, paperId: paper.id, passageId }],
    }));
    toast(`Passage linked to “${findingLabel(findingId)}”.`, {
      actionLabel: "Undo",
      onAction: () =>
        update((s) => ({ ...s, links: s.links.filter((l) => l.id !== id) })),
    });
  };
  return (
    <article aria-label="Reader" className="full-text__reader">
      <header className="full-text__reader-head">
        <Text as="h2" variant="h3">
          {paper.title}
        </Text>
        <Text variant="small">
          {paper.authors} · {paper.journal} {paper.year}
        </Text>
        <TagToggle
          onPressedChange={(on) => {
            update((s) => ({
              ...s,
              readPapers: toggleIn(s.readPapers, paper.id, on),
            }));
            if (on) {
              toast("Full text marked reviewed.");
            }
          }}
          pressed={read}
        />
      </header>
      {loading ? (
        <SkeletonRows label="Opening full text" rows={5} />
      ) : (
        readerSections(paper).map((s) => (
          <Passage
            heading={s.heading}
            id={s.id}
            key={s.id}
            links={state.links}
            onLink={(findingId) => link(s.id, findingId)}
            paper={paper}
            text={s.text}
          />
        ))
      )}
    </article>
  );
}

function LinkedEvidence({
  state,
  update,
}: {
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const unlink = (link: EvidenceLink) => {
    update((s) => ({ ...s, links: s.links.filter((l) => l.id !== link.id) }));
    toast("Passage unlinked.", {
      actionLabel: "Undo",
      onAction: () => update((s) => ({ ...s, links: [...s.links, link] })),
    });
  };
  return (
    <section aria-labelledby="linked-evidence" className="full-text__evidence">
      <Text as="h2" id="linked-evidence" variant="h3">
        Linked evidence and interpretation
      </Text>
      <Accordion
        defaultValue={[keyFindings[0].id]}
        items={keyFindings.map((f) => {
          const links = state.links.filter((l) => l.findingId === f.id);
          return {
            details: (
              <div className="full-text__finding">
                {links.length ? (
                  <ul className="full-text__links">
                    {links.map((l) => {
                      const { paper, section } = passageOf(l);
                      const text = section?.text ?? "";
                      const excerpt =
                        text.length > EXCERPT
                          ? `${text.slice(0, EXCERPT)}…`
                          : text;
                      return (
                        <li className="full-text__link" key={l.id}>
                          <Text variant="label">
                            {paper?.authors.split(",")[0]} et al. ·{" "}
                            {section?.heading}
                          </Text>
                          <Text variant="body-serif">“{excerpt}”</Text>
                          <Button
                            leadingIcon={<Glyph icon={Unlink01Icon} />}
                            onClick={() => unlink(l)}
                            variant="no-border-danger"
                          >
                            Unlink
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <Text variant="small">
                    No passages linked yet. Use “Link to a finding” in the
                    reader.
                  </Text>
                )}
                <Textarea
                  description="How the linked literature supports, qualifies or contradicts this finding."
                  label={`Interpretation: ${f.label}`}
                  onValueChange={(value) =>
                    update((s) => ({
                      ...s,
                      interpretations: { ...s.interpretations, [f.id]: value },
                    }))
                  }
                  placeholder="Draft an interpretation"
                  rows={3}
                  showLabel
                  value={state.interpretations[f.id] ?? ""}
                />
              </div>
            ),
            summary: (
              <Badge variant={links.length ? "provided" : "optional"}>
                {links.length} linked
              </Badge>
            ),
            title: f.label,
            value: f.id,
          };
        })}
        multiple
      />
    </section>
  );
}

export function FullTextStage({
  project,
  state,
  update,
}: {
  project: string;
  state: StudyState;
  update: UpdateStudy;
}) {
  const list = shortlisted(state);
  const [current, setCurrent] = useState<string | null>(null);
  const paper = list.find((p) => p.id === current) ?? list[0];
  const head = (
    <header className="stage-head">
      <Text variant="h1">Full Text Review</Text>
      <Text variant="lead">
        Read each shortlisted paper, link passages to your key findings and
        draft how they bear on your results.
      </Text>
      <div className="stage-head__badges">
        <Badge variant="info">
          {list.filter((p) => state.readPapers.includes(p.id)).length} of{" "}
          {list.length} papers read
        </Badge>
        <Badge variant="info">{state.links.length} passages linked</Badge>
        {state.done[3] ? <Badge variant="current-stage-complete" /> : null}
      </div>
    </header>
  );
  if (!paper) {
    return (
      <div className="full-text">
        {head}
        <StageLocked needs={2} project={project}>
          No papers are shortlisted yet. Shortlist papers in Evidence Screening
          to read them here.
        </StageLocked>
      </div>
    );
  }
  return (
    <div className="full-text">
      {head}
      <div className="full-text__layout">
        <nav aria-label="Shortlisted papers" className="full-text__papers">
          <Text as="h2" variant="label">
            Shortlisted ({list.length})
          </Text>
          {list.map((p) => (
            <div
              aria-current={p.id === paper.id ? "true" : undefined}
              className="full-text__paper"
              key={p.id}
            >
              <ListItem
                icon={null}
                label={p.title}
                onSelect={() => setCurrent(p.id)}
              >
                {p.authors.split(",")[0]} et al., {p.year}
              </ListItem>
              <Tag
                variant={
                  state.readPapers.includes(p.id)
                    ? "reviewed"
                    : "ready-to-review"
                }
              />
            </div>
          ))}
        </nav>
        <Reader paper={paper} state={state} update={update} />
      </div>
      <LinkedEvidence state={state} update={update} />
    </div>
  );
}
