import { createContext, useContext } from "react";
import { z } from "zod";

const strings = (values: string[]) => z.array(z.string()).default(values);

export const StudioTextSchema = z.object({
  approach: z.object({
    labels: z.object({
      problem: z.string().default("The problem"),
      think: z.string().default("How we think"),
      who: z.string().default("Who it’s for"),
      work: z.string().default("How we work"),
    }),
    lines: z.object({
      approve: z
        .string()
        .default("You check every line and approve every step."),
      claim: z.string().default("Every claim earns its place."),
      claimSub: z
        .string()
        .default(
          "In the life sciences, a number that’s nearly right is wrong."
        ),
      decide: z.string().default("Decide with confidence."),
      expert: z.string().default("The expert makes the call."),
      expertSub: z
        .string()
        .default(
          "The people we build for know their field better than any model does."
        ),
      fit: z.string().default("Fit the way teams already work."),
      fitSub: z
        .string()
        .default("No big switch-over, just a lot less copying things by hand."),
      open: z.string().default("Decisions shouldn’t wait on paperwork."),
      pile: z
        .string()
        .default(
          "Between a study’s results and the decisions that depend on them sits a pile of copying, checking and re-checking."
        ),
      pretext: z
        .string()
        .default(
          "Our first product, Pretext, takes a study from its results tables to a submission-ready manuscript."
        ),
      show: z.string().default("Show the work, skip the hype."),
      showSub: z
        .string()
        .default("If we can’t back a claim, we don’t make it."),
      slip: z
        .string()
        .default("It’s slow, it’s manual, and one slip is expensive."),
      source: z.string().default("Every sentence is tied to its source."),
      who: z
        .string()
        .default(
          "We work for the people who stand between evidence and action."
        ),
    }),
    roles: strings([
      "Medical writing teams",
      "Communications agencies",
      "Academic researchers",
      "Biostatisticians and data leads",
      "Clinical trial sponsors",
      "Regulatory and publication teams",
    ]),
  }),
  film: z.object({
    alphabetLower: z.string().default("abcdefghijklmnopqrstuvwxyz 0123456789"),
    alphabetSample: z.string().default("Aa"),
    alphabetUpper: z.string().default("ABCDEFGHIJKLMNOPQRSTUVWXYZ"),
    briefChip: z.string().default("Brief"),
    closeLine: z.string().default("Close the gap between evidence and action."),
    colorChapter: z.string().default("02 — Color"),
    colorHeadline: z.string().default("Clarity"),
    domain: z.string().default("viask.ai"),
    gapLabel: z.string().default("The gap"),
    gapLine: z
      .string()
      .default("Between the lab and the boardroom sits a translation layer."),
    logoCaption: z.string().default("Two worlds, one bracket."),
    logoChapter: z.string().default("01 — Logo"),
    mosaicColorValue: z.string().default("#00AB8C"),
    mosaicConfidence: z.string().default("Quiet confidence"),
    mosaicPrinciple: z.string().default("PRINCIPLE 04"),
    mosaicSlogan: z
      .string()
      .default("Close the gap between evidence and action."),
    mosaicTeam: z
      .string()
      .default("Your team knows the science. We help you act on it faster."),
    openFast: z.string().default("Research moves fast."),
    openPace: z
      .string()
      .default("The decisions that depend on it should keep pace."),
    principleLabel: z.string().default("Principle"),
    principles: strings([
      "Precision",
      "Respect for expertise",
      "Speed without shortcuts",
      "Quiet confidence",
    ]),
    prompt: z
      .string()
      .default("Summarize the trial evidence for Thursday's board review."),
    readingSources: z.string().default("Reading 8 sources"),
    swatchNames: strings([
      "Surface",
      "Background",
      "Purple",
      "Light Yellow",
      "Primary",
      "Info",
      "Mint",
      "Green",
      "Yellow",
      "Warning",
      "Ink",
      "Muted Ink",
      "Border",
      "Error",
    ]),
    typeChapter: z.string().default("03 — Type"),
    typeDescriptions: strings([
      "Headlines carry the evidence.",
      "Interfaces stay out of the way.",
      "DATA SPEAKS ONLY WHEN IT MUST.",
    ]),
    typeFaceNames: strings(["Literata", "Geist", "Space Mono"]),
    typeWeights: strings([
      "Light",
      "Regular",
      "Medium",
      "Semibold",
      "Bold",
      "Extrabold",
      "Black",
    ]),
    voiceChapter: z.string().default("04 — Voice"),
    weightRange: z.string().default("LITERATA 200–900"),
  }),
  landing: z.object({
    closeLine: z.string().default("AI tools for life science workers."),
    companyLine: z
      .string()
      .default(
        "We build the intelligent infrastructure for that gap: AI that fits the way scientists and business teams already work."
      ),
    decisionsBody: z.string().default("Products, papers, approvals"),
    decisionsLabel: z.string().default("Decisions"),
    email: z.string().default("founder@viask.ai"),
    gapLine: z
      .string()
      .default(
        "Between them sits a translation layer: too slow, too manual, too costly to get wrong."
      ),
    productLine: z
      .string()
      .default(
        "After the experiment comes the hard part: reading the literature, defending the results, writing a paper that survives review."
      ),
    productTagline: z
      .string()
      .default("Scientific writing, AI-assisted, fully traceable"),
    promise: z
      .string()
      .default("Where scientific knowledge becomes decisive action."),
    researchBody: z.string().default("Results, papers, evidence"),
    researchLabel: z.string().default("Research"),
  }),
  reel: z.object({
    boardroom: z.string().default("Boardroom"),
    brandName: z.string().default("viaskai"),
    briefBody: z.string().default("What the evidence says, in one place."),
    briefLabel: z.string().default("Brief"),
    briefTitle: z.string().default("Decision brief"),
    domain: z.string().default("viask.ai"),
    dropBetween: z.string().default("between evidence and action."),
    dropClose: z.string().default("Close the gap."),
    endLine: z.string().default("Close the gap between evidence and action."),
    hits: strings(["Slow.", "Manual.", "Costly to get wrong."]),
    hookDecisions: z.string().default("Your decisions should too."),
    hookResearch: z.string().default("Research moves fast."),
    lab: z.string().default("Lab"),
    newBrief: z.string().default("viaskai · new brief"),
    readyBrief: z.string().default("Ready for Thursday's decision."),
    shareAction: z.string().default("Share with the board"),
    skyFooters: strings([
      "research → decision",
      "for the people between evidence and action",
    ]),
    skyLines: strings(["From lab to boardroom.", "No translation lost."]),
    sourceCount: z.string().default("8 sources"),
    sourceMarker: z.string().default("source"),
    sourceQueued: z.string().default("queued"),
    sourceRead: z.string().default("read"),
    sources: strings([
      "Assay readout",
      "Trial summary",
      "Literature review",
      "Regulatory notes",
      "Market model",
      "Lab notebook",
      "Board deck",
      "Safety signals",
    ]),
    sourcesLabel: z.string().default("Sources"),
    translationLayer: z.string().default("translation layer"),
    values: strings([
      "Precision.",
      "Respect for expertise.",
      "Speed without shortcuts.",
      "Quiet confidence.",
    ]),
    viewSources: z.string().default("View sources"),
  }),
});

export type StudioText = z.infer<typeof StudioTextSchema>;

export const DEFAULT_STUDIO_TEXT: StudioText = {
  approach: {
    labels: {
      problem: "The problem",
      think: "How we think",
      who: "Who it’s for",
      work: "How we work",
    },
    lines: {
      approve: "You check every line and approve every step.",
      claim: "Every claim earns its place.",
      claimSub: "In the life sciences, a number that’s nearly right is wrong.",
      decide: "Decide with confidence.",
      expert: "The expert makes the call.",
      expertSub:
        "The people we build for know their field better than any model does.",
      fit: "Fit the way teams already work.",
      fitSub: "No big switch-over, just a lot less copying things by hand.",
      open: "Decisions shouldn’t wait on paperwork.",
      pile: "Between a study’s results and the decisions that depend on them sits a pile of copying, checking and re-checking.",
      pretext:
        "Our first product, Pretext, takes a study from its results tables to a submission-ready manuscript.",
      show: "Show the work, skip the hype.",
      showSub: "If we can’t back a claim, we don’t make it.",
      slip: "It’s slow, it’s manual, and one slip is expensive.",
      source: "Every sentence is tied to its source.",
      who: "We work for the people who stand between evidence and action.",
    },
    roles: [
      "Medical writing teams",
      "Communications agencies",
      "Academic researchers",
      "Biostatisticians and data leads",
      "Clinical trial sponsors",
      "Regulatory and publication teams",
    ],
  },
  film: {
    alphabetLower: "abcdefghijklmnopqrstuvwxyz 0123456789",
    alphabetSample: "Aa",
    alphabetUpper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    briefChip: "Brief",
    closeLine: "Close the gap between evidence and action.",
    colorChapter: "02 — Color",
    colorHeadline: "Clarity",
    domain: "viask.ai",
    gapLabel: "The gap",
    gapLine: "Between the lab and the boardroom sits a translation layer.",
    logoCaption: "Two worlds, one bracket.",
    logoChapter: "01 — Logo",
    mosaicColorValue: "#00AB8C",
    mosaicConfidence: "Quiet confidence",
    mosaicPrinciple: "PRINCIPLE 04",
    mosaicSlogan: "Close the gap between evidence and action.",
    mosaicTeam: "Your team knows the science. We help you act on it faster.",
    openFast: "Research moves fast.",
    openPace: "The decisions that depend on it should keep pace.",
    principleLabel: "Principle",
    principles: [
      "Precision",
      "Respect for expertise",
      "Speed without shortcuts",
      "Quiet confidence",
    ],
    prompt: "Summarize the trial evidence for Thursday's board review.",
    readingSources: "Reading 8 sources",
    swatchNames: [
      "Surface",
      "Background",
      "Purple",
      "Light Yellow",
      "Primary",
      "Info",
      "Mint",
      "Green",
      "Yellow",
      "Warning",
      "Ink",
      "Muted Ink",
      "Border",
      "Error",
    ],
    typeChapter: "03 — Type",
    typeDescriptions: [
      "Headlines carry the evidence.",
      "Interfaces stay out of the way.",
      "DATA SPEAKS ONLY WHEN IT MUST.",
    ],
    typeFaceNames: ["Literata", "Geist", "Space Mono"],
    typeWeights: [
      "Light",
      "Regular",
      "Medium",
      "Semibold",
      "Bold",
      "Extrabold",
      "Black",
    ],
    voiceChapter: "04 — Voice",
    weightRange: "LITERATA 200–900",
  },
  landing: {
    closeLine: "AI tools for life science workers.",
    companyLine:
      "We build the intelligent infrastructure for that gap: AI that fits the way scientists and business teams already work.",
    decisionsBody: "Products, papers, approvals",
    decisionsLabel: "Decisions",
    email: "founder@viask.ai",
    gapLine:
      "Between them sits a translation layer: too slow, too manual, too costly to get wrong.",
    productLine:
      "After the experiment comes the hard part: reading the literature, defending the results, writing a paper that survives review.",
    productTagline: "Scientific writing, AI-assisted, fully traceable",
    promise: "Where scientific knowledge becomes decisive action.",
    researchBody: "Results, papers, evidence",
    researchLabel: "Research",
  },
  reel: {
    boardroom: "Boardroom",
    brandName: "viaskai",
    briefBody: "What the evidence says, in one place.",
    briefLabel: "Brief",
    briefTitle: "Decision brief",
    domain: "viask.ai",
    dropBetween: "between evidence and action.",
    dropClose: "Close the gap.",
    endLine: "Close the gap between evidence and action.",
    hits: ["Slow.", "Manual.", "Costly to get wrong."],
    hookDecisions: "Your decisions should too.",
    hookResearch: "Research moves fast.",
    lab: "Lab",
    newBrief: "viaskai · new brief",
    readyBrief: "Ready for Thursday's decision.",
    shareAction: "Share with the board",
    skyFooters: [
      "research → decision",
      "for the people between evidence and action",
    ],
    skyLines: ["From lab to boardroom.", "No translation lost."],
    sourceCount: "8 sources",
    sourceMarker: "source",
    sourceQueued: "queued",
    sourceRead: "read",
    sources: [
      "Assay readout",
      "Trial summary",
      "Literature review",
      "Regulatory notes",
      "Market model",
      "Lab notebook",
      "Board deck",
      "Safety signals",
    ],
    sourcesLabel: "Sources",
    translationLayer: "translation layer",
    values: [
      "Precision.",
      "Respect for expertise.",
      "Speed without shortcuts.",
      "Quiet confidence.",
    ],
    viewSources: "View sources",
  },
};

export const StudioTextContext = createContext<StudioText>(DEFAULT_STUDIO_TEXT);

export const useStudioText = () => useContext(StudioTextContext);
