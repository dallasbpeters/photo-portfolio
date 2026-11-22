export interface BackgroundTopic {
  accepted: boolean;
  description: string;
  id: string;
  title: string;
}

const lmxTopics = [
  [
    "PIK3CA mutations in hormone receptor–positive breast cancer",
    "Prevalence and molecular biology of activating PIK3CA mutations.",
  ],
  [
    "PI3K pathway activation and resistance to endocrine therapy",
    "Evidence on PI3K/AKT/mTOR signaling in estrogen receptor–positive disease.",
  ],
  [
    "Selective PI3Kα inhibition",
    "Mechanism, selectivity and pharmacology of ATP-competitive inhibitors.",
  ],
  [
    "PI3Kα inhibitors in breast cancer models and trials",
    "Preclinical and clinical studies of activity by PIK3CA genotype.",
  ],
  [
    "Fulvestrant combined with PI3K inhibition",
    "Literature on combining estrogen receptor degradation with PI3K inhibition.",
  ],
  [
    "In vitro pharmacology methods",
    "Methods for assessing inhibitor potency, synergy and target engagement.",
  ],
];

export function initialTopics(project: string): BackgroundTopic[] {
  if (project !== "LMX-318") {
    return [];
  }
  return lmxTopics.map(([title, description], index) => ({
    accepted: index === 0,
    description,
    id: `lmx-background-${index}`,
    title,
  }));
}
