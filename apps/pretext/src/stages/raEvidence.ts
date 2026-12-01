/** Reviewed example findings from the RA DMARD workspace. */
export const raEvidence = [
  {
    category: "baseline",
    rationale:
      "The source table groups patients by socioeconomic class at baseline.",
    score: 4.4,
    table: "4.4",
    text: "In phase 2, 76% of participants were classified as upper lower class and 18% as lower middle class using the modified Kuppuswamy classification.",
    title:
      "Socioeconomic status of patients in phase 2 on the basis of modified Kuppuswamy classification",
  },
  {
    category: "adverse",
    rationale:
      "The summary identifies the most frequent events in the adverse effects table.",
    score: 4.4,
    search: { results: 27, shortlisted: 3 },
    table: "4.17",
    text: "The most frequently reported adverse effects were heartburn, acidity or gastric irritation (8 patients), diarrhea (5 patients), and fatigue or weakness (4 patients).",
    title: "Details of adverse effects",
  },
  {
    category: "efficacy",
    generatedAt: "2026-08-06T15:12:00Z",
    rationale:
      "Table 4.15 compares three outcomes across treatment groups at the same six-month endpoint. The summary reports group means and the direction of the quality of life scale. The descriptive differences alone do not establish a treatment effect.",
    score: 4.4,
    search: { results: 27, shortlisted: 3 },
    table: "4.15",
    text: "At six months of treatment, all three DMARD regimens demonstrated favorable disease control in newly diagnosed RA patients, with mean DAS28 scores ranging from 2.97 to 3.46.\n\nHydroxychloroquine monotherapy (HCQ) had the lowest mean DAS28 (2.97 ± 0.54), followed by methotrexate monotherapy (MTX) at 3.26 ± 0.81 and the combination regimen (MTX+HCQ) at 3.46 ± 0.73.\n\nMean quality of life scores were 6.63 ± 5.37 for HCQ, 7.44 ± 5.94 for MTX+HCQ, and 9.57 ± 8.14 for MTX. Lower scores indicate better quality of life. Mean disability index scores were 0.47 for both HCQ and MTX+HCQ, and 0.65 for MTX.",
    title:
      "Comparison of mean DAS28, QoL and DI scores of different treatment groups at 6 months of treatment",
  },
  {
    category: "cost",
    rationale:
      "The cost analysis describes the patient group and reporting period used in the source table.",
    score: 4.2,
    search: { results: null, shortlisted: null },
    table: "4.20",
    text: "Table 4.20 summarizes the monthly costs reported by 45 patients with rheumatoid arthritis.",
    title: "Average monthly costs borne by RA patients (n=45)",
  },
] as const;

/** A finding still in the words Pretext generated: its seed text, unedited. */
export const isGeneratedFinding = (finding: { id: string; text: string }) =>
  raEvidence.some(
    (item) =>
      finding.id === `seed-finding-ra-${item.table}` &&
      item.text === finding.text
  );
