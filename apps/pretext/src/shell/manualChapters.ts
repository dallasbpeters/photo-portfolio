import draft from "./manual/draft.json";
import evidence from "./manual/evidence.json";
import fullText from "./manual/full-text.json";
import ingestion from "./manual/ingestion.json";
import results from "./manual/results.json";
import reviewer from "./manual/reviewer.json";
import setup from "./manual/setup.json";

interface ManualEntry {
  body: string;
  roles?: string[];
  title: string;
}

interface ManualChapter {
  id: string;
  intro: string;
  sections: { title: string; entries: ManualEntry[] }[];
  title: string;
}

// Snapshot of the published manual at https://pretext.viask.ai/help.
export const chapters: ManualChapter[] = [
  setup,
  ingestion,
  results,
  evidence,
  fullText,
  draft,
  reviewer,
];

export function matchesSearch(chapter: ManualChapter, query: string) {
  const includesQuery = (text: string) => text.toLowerCase().includes(query);
  return (
    includesQuery(chapter.title) ||
    includesQuery(chapter.intro) ||
    chapter.sections.some(
      (section) =>
        includesQuery(section.title) ||
        section.entries.some(
          (entry) =>
            includesQuery(entry.title) ||
            includesQuery(entry.body) ||
            entry.roles?.some(includesQuery)
        )
    )
  );
}
