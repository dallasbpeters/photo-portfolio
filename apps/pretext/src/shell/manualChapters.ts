export const topics = [
  ["ideas", "Key Ideas"],
  ["how", "How to"],
  ["tips", "Tips"],
  ["watch", "Watch Out"],
] as const;

export interface ManualChapter {
  how: string[];
  id: string;
  ideas: string;
  intro: string;
  tips: string;
  title: string;
  watch: string;
}

export const chapters: ManualChapter[] = [
  {
    how: [
      "Choose New project in Your Projects.",
      "Enter a project name, choose a study type, and add a short description.",
      "Choose Create project to open the study workspace.",
    ],
    id: "setup",
    ideas:
      "A project keeps one study’s documents, findings, papers, and manuscript together.",
    intro:
      "Create a project for the study you’re writing about. Give it a name, choose the study type, and add a description so you can recognise it in Your Projects.",
    tips: "Use the study identifier as the project name. You can rename it later from the More menu in Your Projects.",
    title: "Project Setup",
    watch:
      "Archiving hides a project from the All tab. Deleting it removes it from your projects.",
  },
  {
    how: [
      "Provide Study Results and Study Context.",
      "Add a statistical analysis plan or supplemental files if available.",
      "Check the extracted tables and figures before continuing to Results & Findings.",
    ],
    id: "ingestion",
    ideas:
      "The results contain the measurements. The study context describes the objectives those measurements address.",
    intro:
      "Start with the study results and the context needed to interpret them.",
    tips: "When a figure plots values from a table, include the table so you can check the exact numbers.",
    title: "Data Ingestion",
    watch:
      "Check the primary objective in the study digest. If it is missing, add it before proceeding.",
  },
  {
    how: [
      "Open a result and compare it with the source.",
      "Mark it reviewed or exclude it.",
      "Select reviewed results to generate findings. Edit and approve the findings to carry forward.",
    ],
    id: "results",
    ideas:
      "A result is a table or figure from the study. A finding is a statement about what that result shows.",
    intro:
      "Check each extracted result against its source, then decide which findings belong in the manuscript.",
    tips: "Use the workspace counts to find results and findings still awaiting review.",
    title: "Results & Findings",
    watch:
      "Reviewing a result and approving its finding are separate decisions.",
  },
  {
    how: [
      "Choose a finding or background topic in the left panel.",
      "Filter the papers by keyword and inspect the recommendations.",
      "Shortlist or exclude each paper. Use Add a known paper to include one directly.",
    ],
    id: "evidence",
    ideas:
      "A shortlist holds the papers you want to read in full for the selected topic.",
    intro: "Screen the literature for each key finding or background topic.",
    tips: "Use the screening panel to check your decisions for the selected topic and export the search log.",
    title: "Evidence Screening",
    watch: "An AI suggestion still needs a screening decision.",
  },
  {
    how: [
      "Select a paper in the library, or choose Add paper to search PubMed, upload a PDF, or paste article text.",
      "Read the article and use Add excerpt or Scan for relevant passages in the toolbar.",
      "Link a passage to a finding, record your interpretation, and mark the paper reviewed.",
    ],
    id: "full-text",
    ideas:
      "A paper can contribute evidence to several findings. Each link points back to a specific passage.",
    intro:
      "Read the shortlisted papers and link the passages that support or challenge your findings.",
    tips: "Use the star beside a paper title to save it. The Favourites filter brings those papers back into view.",
    title: "Full Text Review",
    watch:
      "A PubMed citation can be available without full text. Upload a searchable PDF or paste the article text to continue.",
  },
  {
    how: [
      "Choose a manuscript section.",
      "Draft or edit its text and check it against the evidence.",
      "Export the manuscript or submit it for co-author review when it is ready.",
    ],
    id: "draft",
    ideas:
      "Each section has its own editor. Use the underlying findings and passages to check the claims you make.",
    intro:
      "Bring the study results and linked evidence together in a section-by-section draft.",
    tips: "Use the section word counts to see which parts of the manuscript still need attention.",
    title: "Manuscript Drafting",
    watch: "Check generated text against the source before submitting it.",
  },
  {
    how: [
      "Open the submitted manuscript and choose Reopen draft.",
      "Find the section the reviewer refers to and check the linked evidence.",
      "Revise the paragraph and submit the updated draft.",
    ],
    id: "reviewer",
    ideas:
      "A response is easiest to follow when it names the paragraph, the evidence, and the change you made.",
    intro:
      "Use reviewer feedback to revisit the manuscript and the evidence behind it.",
    tips: "Keep the original comment alongside your response so a co-author can follow the revision.",
    title: "Reviewer Response",
    watch: "Check that revised wording still reflects the result it cites.",
  },
];
