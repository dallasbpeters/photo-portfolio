import { raEvidence } from "./raEvidence";
/** Example data for the Pretext demo study. No backend: everything is seeded here. */

export const assets = [
  "Dose–Response Curves for LMX-318 by Cell Line (72-Hour Viability)",
  "Single-Agent Potency of LMX-318 by Cell Line and PIK3CA Status",
  "Bliss Synergy Maps for LMX-318 Plus Fulvestrant in ER-Positive Cell Lines",
  "Induction of Apoptosis After 48-Hour Treatment",
  "Inhibition of AKT and S6 Phosphorylation 2 Hours After LMX-318",
  "Representative Western Blots of AKT Pathway Inhibition",
  "Time Course of LMX-318 Target Engagement",
  "Cell Line Panel and Molecular Characteristics All cell lines (N = 8)",
  "Single-Agent Potency of LMX-318 (72-Hour Cell Viability) All cell lines (N = 8); n = 3 independent experiments per line",
  "Combination of LMX-318 With Fulvestrant in ER-Positive Cell Lines ER-positive cell lines (N = 4); n = 3 independent experiments per line",
  "Apoptosis After 48-Hour Treatment (Annexin V–Positive Cells) Selected cell lines (N = 4); n = 3 independent experiments per condition",
  "Pathway Inhibition 2 Hours After LMX-318 (Target Engagement) All cell lines (N = 8); n = 3 independent experiments per condition",
];

export const assetLabel = (i: number) =>
  i < 7 ? `Figure ${i + 1}` : `Table ${i - 6}`;

/* ---------- Stage 1 · Data Ingestion ---------- */

export type FileCategory = "results" | "context" | "sap" | "supplemental";

export interface FileSection {
  copy: string;
  id: FileCategory;
  required: boolean;
  title: string;
}

export const fileSections: FileSection[] = [
  {
    copy: "Analysed tables and figures in Word or RTF, or figure images on their own.",
    id: "results",
    required: true,
    title: "Study Results",
  },
  {
    copy: "The study protocol or a synopsis of objectives and design.",
    id: "context",
    required: true,
    title: "Study Context",
  },
  {
    copy: "The statistical analysis plan, if there is one.",
    id: "sap",
    required: false,
    title: "Statistical Analysis Plan (SAP)",
  },
  {
    copy: "Supporting material: lab notebooks, assay protocols, appendices.",
    id: "supplemental",
    required: false,
    title: "Supplemental Documentation",
  },
];

export type FileStatus = "uploading" | "parsed" | "error";

export interface StudyFile {
  category: FileCategory;
  detail: string;
  id: string;
  name: string;
  /** 0-100 while uploading. */
  progress: number;
  size: number;
  status: FileStatus;
}

const prefix = (project: string) => project.replace(/[^A-Za-z0-9]/g, "");

export const seedFiles = (project: string): StudyFile[] => [
  {
    category: "results",
    detail: "Parsed 5 tables, 7 figures",
    id: "seed-results",
    name: `${prefix(project)}-IV-001_Mock_Results_Tables.docx`,
    progress: 100,
    size: 35_942,
    status: "parsed",
  },
  {
    category: "context",
    detail: "Protocol synopsis recognised",
    id: "seed-protocol",
    name: `${prefix(project)}-IV-001_Protocol_Synopsis.docx`,
    progress: 100,
    size: 31_027,
    status: "parsed",
  },
];

export const formatSize = (bytes: number) =>
  bytes > 1_048_576
    ? `${(bytes / 1_048_576).toFixed(1)} MB`
    : `${(bytes / 1024).toFixed(1)} KB`;

/* ---------- Stage 2 · Results & Findings ---------- */

export interface ResultRow {
  category: ResultCategory;
  finding: string;
  id: string;
  /** A parsing problem the reviewer has to settle. */
  issue?: string;
  kind: "figure" | "table";
  label: string;
  title: string;
}

export type ResultCategory =
  | "cell-lines"
  | "viability"
  | "pharmacodynamics"
  | (typeof raEvidence)[number]["category"];

export const resultCategoryLabels: Record<ResultCategory, string> = {
  adverse: "Adverse Effects",
  baseline: "Baseline Patient and Disease Characteristics",
  "cell-lines": "Cell Line Characteristics",
  cost: "Cost Analysis",
  efficacy: "Treatment Efficacy and Outcomes",
  pharmacodynamics: "Pharmacodynamics and Mechanism",
  viability: "In Vitro Viability and Efficacy",
};

const findings = [
  "LMX-318 reduced viability in all eight lines, steepest in PIK3CA-mutant lines.",
  "PIK3CA-mutant lines were 6–9× more sensitive (median IC50 41 nM vs 310 nM).",
  "Combination with fulvestrant was synergistic in 3 of 4 ER-positive lines.",
  "Annexin V–positive cells rose 2.8× after 48 h at 100 nM.",
  "pAKT and pS6 fell by more than 80% within 2 h at 100 nM.",
  "Western blots confirmed rapid suppression of AKT pathway signalling.",
  "Target engagement was sustained from 2 to 24 hours after treatment.",
  "Eight lines: four ER-positive, four PIK3CA-mutant, four wild-type.",
  "IC50 ranged from 28 nM (MCF-7) to 455 nM (MDA-MB-231).",
  "Bliss excess above 10 in MCF-7, T47D and CAMA-1; additive in ZR-75-1.",
  "Apoptosis induction was absent in wild-type MDA-MB-231.",
  "Target engagement was dose-dependent from 10 nM.",
];

const issues: Record<number, string> = {
  1: "Axis units are missing from the parsed figure. Confirm IC50 is reported in nM.",
  9: "N = 4 here, but the protocol synopsis lists 5 ER-positive lines.",
  11: "Two cells were merged during parsing. Check the 30 nM column against the source.",
};

const resultCategories: ResultCategory[] = [
  "viability",
  "viability",
  "viability",
  "pharmacodynamics",
  "pharmacodynamics",
  "pharmacodynamics",
  "pharmacodynamics",
  "cell-lines",
  "viability",
  "viability",
  "pharmacodynamics",
  "pharmacodynamics",
];

export const resultRows: ResultRow[] = assets.map((title, i) => ({
  category: resultCategories[i],
  finding: findings[i],
  id: `result-${i}`,
  issue: issues[i],
  kind: i < 7 ? "figure" : "table",
  label: assetLabel(i),
  title,
}));

export const raResults: ResultRow[] = raEvidence.map((item) => ({
  category: item.category,
  finding: item.text,
  id: `ra-${item.table}`,
  kind: "table",
  label: `Table ${item.table}`,
  title: item.title,
}));
export const resultById = new Map(
  [...resultRows, ...raResults].map((row) => [row.id, row])
);
/* ---------- Stage 3 · Evidence Screening ---------- */

export type PaperStatus =
  | "needs-full-text"
  | "ready-to-review"
  | "not-reviewed"
  | "reviewed"
  | "shortlisted"
  | "excluded"
  | "needs-attention";

export interface Paper {
  abstract: string;
  aiSuggested: boolean;
  authors: string;
  id: string;
  journal: string;
  manual?: boolean;
  /** Relevance to the key findings, 0-1. */
  score: number;
  status: PaperStatus;
  title: string;
  year: number | null;
}

export const papers: Paper[] = [
  {
    abstract:
      "Alpelisib plus fulvestrant prolonged progression-free survival in PIK3CA-mutated, HR-positive, HER2-negative advanced breast cancer.",
    aiSuggested: true,
    authors: "André F, Ciruelos E, Rubovszky G, et al.",
    id: "p-andre",
    journal: "N Engl J Med",
    score: 0.94,
    status: "ready-to-review",
    title:
      "Alpelisib for PIK3CA-Mutated, Hormone Receptor–Positive Advanced Breast Cancer",
    year: 2019,
  },
  {
    abstract:
      "Cell lines with activating PIK3CA mutations were selectively sensitive to PI3Kα inhibition, with reduced AKT and S6 phosphorylation.",
    aiSuggested: true,
    authors: "Fritsch C, Huang A, Chatenay-Rivauday C, et al.",
    id: "p-fritsch",
    journal: "Mol Cancer Ther",
    score: 0.91,
    status: "not-reviewed",
    title:
      "Characterization of the Novel and Specific PI3Kα Inhibitor NVP-BYL719 and Development of the Patient Stratification Strategy",
    year: 2014,
  },
  {
    abstract:
      "Combined PI3K and estrogen receptor blockade overcame adaptive ER-dependent transcription in ER-positive models.",
    aiSuggested: true,
    authors: "Bosch A, Li Z, Bergamaschi A, et al.",
    id: "p-bosch",
    journal: "Sci Transl Med",
    score: 0.88,
    status: "needs-full-text",
    title:
      "PI3K Inhibition Results in Enhanced Estrogen Receptor Function and Dependence in Hormone Receptor–Positive Breast Cancer",
    year: 2015,
  },
  {
    abstract:
      "A pooled analysis of Bliss independence and Loewe additivity for drug-combination screens in breast cancer cell panels.",
    aiSuggested: false,
    authors: "Ianevski A, Giri AK, Aittokallio T.",
    id: "p-ianevski",
    journal: "Nucleic Acids Res",
    score: 0.71,
    status: "not-reviewed",
    title:
      "SynergyFinder 2.0: Visual Analytics of Multi-Drug Combination Synergies",
    year: 2020,
  },
  {
    abstract:
      "Apoptotic response to PI3K pathway inhibitors depended on BIM induction and was blunted in PTEN-null models.",
    aiSuggested: true,
    authors: "Faber AC, Corcoran RB, Ebi H, et al.",
    id: "p-faber",
    journal: "Cancer Discov",
    score: 0.83,
    status: "reviewed",
    title:
      "BIM Expression in Treatment-Naïve Cancers Predicts Responsiveness to Kinase Inhibitors",
    year: 2011,
  },
  {
    abstract:
      "Survey of 1,000 cancer cell lines linking genomic features to drug sensitivity across 138 compounds.",
    aiSuggested: false,
    authors: "Garnett MJ, Edelman EJ, Heidorn SJ, et al.",
    id: "p-garnett",
    journal: "Nature",
    score: 0.64,
    status: "not-reviewed",
    title:
      "Systematic Identification of Genomic Markers of Drug Sensitivity in Cancer Cells",
    year: 2012,
  },
  {
    abstract:
      "Retrospective review of hyperglycaemia management in patients receiving PI3Kα inhibitors.",
    aiSuggested: false,
    authors: "Rugo HS, André F, Yamashita T, et al.",
    id: "p-rugo",
    journal: "Ann Oncol",
    score: 0.42,
    status: "needs-attention",
    title:
      "Time Course and Management of Key Adverse Events During the Randomized Phase III SOLAR-1 Study",
    year: 2020,
  },
  {
    abstract:
      "Pharmacoeconomic model of indirect costs in rheumatoid arthritis by treatment class.",
    aiSuggested: false,
    authors: "Kobelt G, Jönsson B.",
    id: "p-kobelt",
    journal: "Rheumatology",
    score: 0.12,
    status: "excluded",
    title:
      "Indirect Costs of Rheumatoid Arthritis Depending on Type of Treatment",
    year: 2008,
  },
];

/** Passages shown in the reader for any shortlisted paper. */
export const readerSections = (paper: Paper) =>
  paper.manual
    ? [
        {
          heading: "Article text",
          id: `${paper.id}-article`,
          text: paper.abstract || "No article text provided.",
        },
      ]
    : [
        {
          heading: "Abstract",
          id: `${paper.id}-abstract`,
          text: paper.abstract,
        },
        {
          heading: "1. Introduction",
          id: `${paper.id}-intro`,
          text: "Activating mutations in PIK3CA occur in roughly 40% of hormone receptor–positive breast cancers and are associated with resistance to endocrine therapy. Selective inhibition of the p110α isoform offers a way to target the mutant pathway while limiting the toxicity of pan-PI3K agents.",
        },
        {
          heading: "2. Materials and Methods",
          id: `${paper.id}-methods`,
          text: "Cell lines were profiled for PIK3CA, PTEN and ESR1 status. Viability was measured after 72 hours of continuous exposure, and phosphorylation of AKT (S473) and S6 (S235/236) was quantified by immunoblot two hours after treatment.",
        },
        {
          heading: "3. Results",
          id: `${paper.id}-results`,
          text: "Lines carrying helical or kinase-domain PIK3CA mutations were markedly more sensitive than wild-type lines. In ER-positive models, adding fulvestrant produced synergy that exceeded the Bliss independence model at clinically achievable concentrations.",
        },
        {
          heading: "4. Discussion",
          id: `${paper.id}-discussion`,
          text: "These data support stratifying patients by PIK3CA status and combining PI3Kα inhibition with endocrine therapy, while noting that adaptive ER signalling may limit single-agent activity.",
        },
      ];

/** Key findings that evidence can be linked to (from Results & Findings). */
export const keyFindings = [
  { id: "kf-sensitivity", label: "PIK3CA-mutant lines are more sensitive" },
  { id: "kf-synergy", label: "Synergy with fulvestrant in ER-positive lines" },
  { id: "kf-engagement", label: "Rapid target engagement (pAKT, pS6)" },
];

/* ---------- Stage 5 · Manuscript Drafting ---------- */

/** A manuscript drafted from the project. Versions share a `group`. */
export interface Manuscript {
  group?: string;
  id: string;
  name: string;
  note?: string;
  type: string;
}

const manuscriptSeeds: Record<string, Manuscript[]> = {
  "RA DMARD Vin Thesis": [
    { id: "md-thesis", name: "MD thesis", type: "Thesis Chapter" },
    { id: "eular-26", name: "EULAR 26", type: "Conference Deliverable" },
    {
      group: "BT trial",
      id: "bt-trial-1",
      name: "Version 1",
      type: "Journal Article",
    },
    {
      group: "BT trial",
      id: "bt-trial-2",
      name: "Version 2",
      note: "Revised after peer review",
      type: "Journal Article",
    },
  ],
};

export const manuscriptsFor = (project: string): Manuscript[] =>
  manuscriptSeeds[project] ?? [
    { id: "main", name: `${project} manuscript`, type: "Thesis Chapter" },
  ];

/** The sections of a study thesis chapter, in reading order. */
export const manuscriptSections = [
  { id: "introduction", title: "Chapter Introduction" },
  { id: "methods", title: "Methods" },
  { id: "results", title: "Results" },
  { id: "discussion", title: "Discussion" },
  { id: "summary", title: "Chapter Summary" },
] as const;

export type SectionId = (typeof manuscriptSections)[number]["id"];

/** Choices made in Drafting Setup before any section is drafted. */
export interface DraftingSetup {
  chapterNumber: string;
  chapterType: string;
  citationStyle: string;
  /** Free text that goes into the Statement of Contribution. */
  contributionNote: string;
  /** The roles ticked under Your contribution in Thesis Context. */
  contributionRoles: string[];
  /** Approved findings this manuscript leaves out. */
  excludedFindings: string[];
  /** Accepted background topics this manuscript leaves out. */
  excludedTopics: string[];
  institution: string;
  /** Starts from the Study Context objectives; checked and edited here. */
  researchQuestions: string;
  spelling: string;
  voice: string;
}

export const chapterTypes = [
  {
    description:
      "A thesis chapter with a Chapter Introduction, Methods, Results, Discussion and Chapter Summary.",
    label: "Study chapter (Introduction, Methods, Results, Discussion)",
    value: "study",
  },
  {
    description:
      "A thesis chapter that reviews the literature, with a Chapter Introduction, Discussion and Chapter Summary.",
    label: "Review chapter (Introduction, Discussion, Summary)",
    value: "review",
  },
] as const;

export const voices = [
  { label: 'Passive / "this study" (default)', value: "passive" },
  { label: 'First person / "I"', value: "first-person" },
  { label: 'First person plural / "we"', value: "first-plural" },
] as const;

export const spellings = [
  { label: "UK English", value: "uk" },
  { label: "US English", value: "us" },
] as const;

/**
 * The roles under Your contribution in Thesis Context. Nothing is ticked to
 * begin with: Pretext never assumes a contribution.
 */
export const contributionRoleOptions = [
  { label: "Conceived and designed the study", value: "design" },
  { label: "Collected the data", value: "collection" },
  { label: "Analysed the data", value: "analysis" },
  { label: "Interpreted the results", value: "interpretation" },
  { label: "Wrote this chapter", value: "writing" },
] as const;

export const citationStyles = [
  { label: "Vancouver", value: "vancouver" },
  { label: "APA 7th", value: "apa" },
  { label: "Harvard", value: "harvard" },
] as const;

export const defaultSetup: DraftingSetup = {
  chapterNumber: "1",
  chapterType: "study",
  citationStyle: "vancouver",
  contributionNote: "",
  contributionRoles: [],
  excludedFindings: [],
  excludedTopics: [],
  institution: "",
  researchQuestions: "",
  spelling: "uk",
  voice: "passive",
};

export const aiDrafts: Record<SectionId, string> = {
  discussion:
    "The selectivity for PIK3CA-mutant lines mirrors that reported for alpelisib, and the synergy with fulvestrant is consistent with relief of adaptive ER signalling after PI3K blockade.",
  introduction:
    "PIK3CA mutations are common in hormone receptor–positive breast cancer and drive resistance to endocrine therapy. Isoform-selective PI3Kα inhibitors aim to improve the therapeutic window over pan-PI3K agents.",
  methods:
    "Eight cell lines were treated for 72 hours to measure viability (n = 3 independent experiments per line). Synergy with fulvestrant was assessed by Bliss independence; apoptosis by Annexin V at 48 hours; target engagement by immunoblot at 2 hours.",
  results:
    "Median IC50 was 41 nM in PIK3CA-mutant lines and 310 nM in wild-type lines. Combination with fulvestrant was synergistic in three of four ER-positive lines. pAKT and pS6 fell by more than 80% within two hours at 100 nM.",
  summary:
    "This chapter showed that LMX-318 has mutation-selective activity and synergy with endocrine therapy, supporting further evaluation in PIK3CA-mutant, ER-positive disease. The next chapter tests these findings in vivo.",
};

const WHITESPACE = /\s+/;

const BLOCK_END = /<\/(p|h[1-6]|li|blockquote)>|<br\s*\/?>/gi;
const TAG = /<[^>]+>/g;
const BLANK_RUNS = /\n{3,}/g;
const ENTITIES: Record<string, string> = {
  "&#39;": "'",
  "&amp;": "&",
  "&gt;": ">",
  "&lt;": "<",
  "&nbsp;": " ",
  "&quot;": '"',
};
const ENTITY = /&(amp|lt|gt|quot|nbsp|#39);/g;

/**
 * A section's text without its formatting. Sections are written in the
 * rich-text editor and saved as HTML; text written before that is plain and
 * passes through unchanged.
 */
export const plainText = (text: string | undefined): string =>
  (text ?? "")
    .replace(BLOCK_END, "\n\n")
    .replace(TAG, "")
    .replace(ENTITY, (entity) => ENTITIES[entity] ?? entity)
    .replace(BLANK_RUNS, "\n\n")
    .trim();

export const wordCount = (text: string | undefined) => {
  const plain = plainText(text);
  return plain ? plain.split(WHITESPACE).length : 0;
};

/** A section counts as drafted once it has this many words. */
export const DRAFTED_WORDS = 20;
