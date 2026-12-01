import { manuscriptSections, type SectionId } from "./studyData";
import { approvedFindings, type StudyState } from "./useStudy";

/**
 * Source updates, as the manual's Manuscript Drafting chapter has them: when a
 * finding, Interpretation, background topic or the Study Context changes after
 * a section was written, the change shows in the Source updates tab against
 * each section it affects. Incorporate queues it for the section's next
 * Rework; Ignore keeps the text and records the decision. Nothing in the text
 * changes until the section is reworked and accepted, which takes a fresh
 * record of its sources and so clears its updates.
 *
 * A section's sources are recorded when it takes text (sectionSources), and
 * an update is any source whose text differs from that record.
 */

export type SourceKind =
  | "Background topic"
  | "Finding"
  | "Interpretation"
  | "Study Context";

interface SourceItem {
  key: string;
  kind: SourceKind;
  label: string;
  text: string;
}

export type SourceStatus = "ignored" | "pending" | "queued";

export interface SourceUpdate {
  after: string;
  before: string;
  change: "added" | "changed" | "removed";
  /** Section, source and the new text: a later edit is a new update. */
  id: string;
  kind: SourceKind;
  label: string;
  section: SectionId;
  sectionTitle: string;
  status: SourceStatus;
}

/** Which sources each section is written from (SECTION_SOURCES' wording). */
const SECTION_KINDS: Record<SectionId, SourceKind[]> = {
  discussion: ["Finding", "Interpretation", "Background topic"],
  introduction: ["Study Context", "Background topic"],
  methods: ["Study Context"],
  results: ["Finding"],
  summary: [],
};

const shorten = (text: string, max = 60) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

const allSources = (state: StudyState): SourceItem[] => {
  const findings = approvedFindings(state).filter(
    (f) => !state.setup.excludedFindings.includes(f.id)
  );
  const items: SourceItem[] = [];
  if (state.setup.researchQuestions.trim()) {
    items.push({
      key: "context",
      kind: "Study Context",
      label: "Study Context",
      text: state.setup.researchQuestions,
    });
  }
  for (const f of findings) {
    items.push({
      key: `finding:${f.id}`,
      kind: "Finding",
      label: shorten(f.label),
      text: f.label,
    });
    const reading = state.interpretations[f.id];
    if (reading?.trim()) {
      items.push({
        key: `interpretation:${f.id}`,
        kind: "Interpretation",
        label: shorten(f.label),
        text: reading,
      });
    }
  }
  for (const t of state.backgroundTopics) {
    if (t.accepted && !state.setup.excludedTopics.includes(t.id)) {
      items.push({
        key: `topic:${t.id}`,
        kind: "Background topic",
        label: t.title,
        text: t.description,
      });
    }
  }
  return items;
};

const sourcesFor = (state: StudyState, section: SectionId) => {
  const kinds = SECTION_KINDS[section];
  return allSources(state).filter((s) => kinds.includes(s.kind));
};

/** A section's sources as they stand, to record when it takes text. */
export const withSourceRecord = (
  state: StudyState,
  section: SectionId
): StudyState => ({
  ...state,
  sectionSources: {
    ...state.sectionSources,
    [section]: Object.fromEntries(
      sourcesFor(state, section).map((s) => [s.key, s.text])
    ),
  },
});

/** Drafted sections with no record yet (seeded text, older saves). */
export const unrecordedSections = (state: StudyState): SectionId[] =>
  manuscriptSections
    .map((m) => m.id)
    .filter((id) => state.sections[id]?.trim() && !state.sectionSources?.[id]);

const hash = (text: string) => {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) {
    h = (h * 33 + text.charCodeAt(i)) % 2_147_483_647;
  }
  return h.toString(36);
};

const STATUS_OF = { ignore: "ignored", incorporate: "queued" } as const;

const changeOf = (before: string, after: string): SourceUpdate["change"] => {
  if (!before) {
    return "added";
  }
  return after ? "changed" : "removed";
};

const KIND_OF: Record<string, SourceKind> = {
  context: "Study Context",
  finding: "Finding",
  interpretation: "Interpretation",
  topic: "Background topic",
};

/** Every source update across the drafted sections, in section order. */
export const sourceUpdates = (state: StudyState): SourceUpdate[] => {
  const updates: SourceUpdate[] = [];
  for (const m of manuscriptSections) {
    const record = state.sectionSources?.[m.id];
    if (!(record && state.sections[m.id]?.trim())) {
      continue;
    }
    const now = sourcesFor(state, m.id);
    const seen = new Set<string>();
    const add = (
      key: string,
      kind: SourceKind,
      label: string,
      before: string,
      after: string
    ) => {
      const id = `${m.id}|${key}|${hash(after)}`;
      const decision = state.sourceDecisions?.[id];
      updates.push({
        after,
        before,
        change: changeOf(before, after),
        id,
        kind,
        label,
        section: m.id,
        sectionTitle: m.title,
        status: decision ? STATUS_OF[decision] : "pending",
      });
    };
    for (const source of now) {
      seen.add(source.key);
      const before = record[source.key] ?? "";
      if (before !== source.text) {
        add(source.key, source.kind, source.label, before, source.text);
      }
    }
    for (const [key, before] of Object.entries(record)) {
      if (!seen.has(key)) {
        const kind = KIND_OF[key.split(":")[0]] ?? "Finding";
        add(key, kind, shorten(before), before, "");
      }
    }
  }
  return updates;
};

export const pendingUpdates = (state: StudyState) =>
  sourceUpdates(state).filter((u) => u.status === "pending");

/** Records Incorporate or Ignore for one update; null takes it back. */
export const decideUpdate = (
  state: StudyState,
  id: string,
  decision: "ignore" | "incorporate" | null
): StudyState => {
  const next = { ...state.sourceDecisions };
  if (decision) {
    next[id] = decision;
  } else {
    delete next[id];
  }
  return { ...state, sourceDecisions: next };
};

const EARLIER = " (earlier wording)";

/** A recorded source given an older wording, so it reads as changed since. */
const reword = (
  state: StudyState,
  section: SectionId,
  key: string
): StudyState => {
  const record = state.sectionSources?.[section];
  if (!record?.[key]) {
    return state;
  }
  return {
    ...state,
    sectionSources: {
      ...state.sectionSources,
      [section]: { ...record, [key]: `${record[key]}${EARLIER}` },
    },
  };
};

/**
 * The demo's sample source updates, once per project: a drafted project,
 * new or saved before this existed, gets its first finding reworded since
 * Results and Discussion were written, and its Interpretation since
 * Discussion, so Source updates has something to show. Sections with no
 * record take today's sources first. Runs once (sourceUpdatesSeeded).
 */
export const seedSourceUpdates = (state: StudyState): StudyState => {
  const drafted = manuscriptSections.some((m) => state.sections[m.id]?.trim());
  if (state.sourceUpdatesSeeded || !drafted) {
    return state;
  }
  let next = unrecordedSections(state).reduce(
    (s, id) => withSourceRecord(s, id),
    state
  );
  const [first] = approvedFindings(next).filter(
    (f) => !next.setup.excludedFindings.includes(f.id)
  );
  if (first) {
    next = reword(next, "results", `finding:${first.id}`);
    next = reword(next, "discussion", `finding:${first.id}`);
    next = reword(next, "discussion", `interpretation:${first.id}`);
  }
  return { ...next, sourceUpdatesSeeded: true };
};
