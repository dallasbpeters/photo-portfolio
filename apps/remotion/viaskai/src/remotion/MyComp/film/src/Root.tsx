import { Composition } from "remotion";
import {
  CompositionProps,
  defaultMyCompProps,
  MainFilmProps,
} from "../../../../../types/constants";
import { DEFAULT_AUDIO } from "../../../../../types/tracks";
import { APPROACH_TOTAL, Approach } from "./Approach";
import { AUDIENCE_TOTAL, AUDIENCE_VIDEOS } from "./Audience";
import { FILM_TOTAL, Film } from "./Film";
import { LANDING_TOTAL, Landing } from "./Landing";
import { MainFilm } from "./MainFilm";
import { MAIN_FILM_TOTAL } from "./mainFilmTiming";
import { Reel, TOTAL } from "./Reel";

const SIZES = [
  { height: 1080, name: "16x9", width: 1920 },
  { height: 1920, name: "9x16", width: 1080 },
];

export const Root = () => (
  <>
    {SIZES.map(({ height, name, width }) => (
      <Composition
        component={MainFilm}
        defaultProps={{ audio: DEFAULT_AUDIO }}
        durationInFrames={MAIN_FILM_TOTAL}
        fps={30}
        height={height}
        id={`MainFilm${name}`}
        key={name}
        schema={MainFilmProps}
        width={width}
      />
    ))}
    <Composition
      component={Film}
      defaultProps={{
        audio: { file: "", sounds: [], track: "Video default", volume: 1 },
        logo: { id: "default", svg: "" },
        text: {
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
              claimSub:
                "In the life sciences, a number that’s nearly right is wrong.",
              decide: "Decide with confidence.",
              expert: "The expert makes the call.",
              expertSub:
                "The people we build for know their field better than any model does.",
              fit: "Fit the way teams already work.",
              fitSub:
                "No big switch-over, just a lot less copying things by hand.",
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
            gapLine:
              "Between the lab and the boardroom sits a translation layer.",
            logoCaption: "Two worlds, one bracket.",
            logoChapter: "01 — Logo",
            mosaicColorValue: "#00AB8C",
            mosaicConfidence: "Quiet confidence",
            mosaicPrinciple: "PRINCIPLE 04",
            mosaicSlogan: "Close the gap between evidence and action.",
            mosaicTeam:
              "Your team knows the science. We help you act on it faster.",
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
        },
      }}
      durationInFrames={FILM_TOTAL}
      fps={30}
      height={1080}
      id="Film16x9"
      schema={CompositionProps}
      width={1920}
    />
    <Composition
      component={Film}
      defaultProps={{
        audio: { file: "", sounds: [], track: "Video default", volume: 1 },
        logo: { id: "default", svg: "" },
        text: {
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
              claimSub:
                "In the life sciences, a number that’s nearly right is wrong.",
              decide: "Decide with confidence.",
              expert: "The expert makes the call.",
              expertSub:
                "The people we build for know their field better than any model does.",
              fit: "Fit the way teams already work.",
              fitSub:
                "No big switch-over, just a lot less copying things by hand.",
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
            gapLine:
              "Between the lab and the boardroom sits a translation layer.",
            logoCaption: "Two worlds, one bracket.",
            logoChapter: "01 — Logo",
            mosaicColorValue: "#00AB8C",
            mosaicConfidence: "Quiet confidence",
            mosaicPrinciple: "PRINCIPLE 04",
            mosaicSlogan: "Close the gap between evidence and action.",
            mosaicTeam:
              "Your team knows the science. We help you act on it faster.",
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
        },
      }}
      durationInFrames={FILM_TOTAL}
      fps={30}
      height={1920}
      id="Film9x16"
      schema={CompositionProps}
      width={1080}
    />
    <Composition
      component={Landing}
      defaultProps={{
        audio: { file: "", sounds: [], track: "Video default", volume: 1 },
        logo: { id: "default", svg: "" },
        text: {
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
              claimSub:
                "In the life sciences, a number that’s nearly right is wrong.",
              decide: "Decide with confidence.",
              expert: "The expert makes the call.",
              expertSub:
                "The people we build for know their field better than any model does.",
              fit: "Fit the way teams already work.",
              fitSub:
                "No big switch-over, just a lot less copying things by hand.",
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
            gapLine:
              "Between the lab and the boardroom sits a translation layer.",
            logoCaption: "Two worlds, one bracket.",
            logoChapter: "01 — Logo",
            mosaicColorValue: "#00AB8C",
            mosaicConfidence: "Quiet confidence",
            mosaicPrinciple: "PRINCIPLE 04",
            mosaicSlogan: "Close the gap between evidence and action.",
            mosaicTeam:
              "Your team knows the science. We help you act on it faster.",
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
        },
      }}
      durationInFrames={LANDING_TOTAL}
      fps={30}
      height={1080}
      id="Landing16x9"
      schema={CompositionProps}
      width={1920}
    />
    <Composition
      component={Landing}
      defaultProps={{
        audio: { file: "", sounds: [], track: "Video default", volume: 1 },
        logo: { id: "default", svg: "" },
        text: {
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
              claimSub:
                "In the life sciences, a number that’s nearly right is wrong.",
              decide: "Decide with confidence.",
              expert: "The expert makes the call.",
              expertSub:
                "The people we build for know their field better than any model does.",
              fit: "Fit the way teams already work.",
              fitSub:
                "No big switch-over, just a lot less copying things by hand.",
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
            gapLine:
              "Between the lab and the boardroom sits a translation layer.",
            logoCaption: "Two worlds, one bracket.",
            logoChapter: "01 — Logo",
            mosaicColorValue: "#00AB8C",
            mosaicConfidence: "Quiet confidence",
            mosaicPrinciple: "PRINCIPLE 04",
            mosaicSlogan: "Close the gap between evidence and action.",
            mosaicTeam:
              "Your team knows the science. We help you act on it faster.",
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
        },
      }}
      durationInFrames={LANDING_TOTAL}
      fps={30}
      height={1920}
      id="Landing9x16"
      schema={CompositionProps}
      width={1080}
    />
    <Composition
      component={Approach}
      defaultProps={{
        audio: { file: "", sounds: [], track: "Video default", volume: 1 },
        logo: { id: "default", svg: "" },
        text: {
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
              claimSub:
                "In the life sciences, a number that’s nearly right is wrong.",
              decide: "Decide with confidence.",
              expert: "The expert makes the call.",
              expertSub:
                "The people we build for know their field better than any model does.",
              fit: "Fit the way teams already work.",
              fitSub:
                "No big switch-over, just a lot less copying things by hand.",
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
            gapLine:
              "Between the lab and the boardroom sits a translation layer.",
            logoCaption: "Two worlds, one bracket.",
            logoChapter: "01 — Logo",
            mosaicColorValue: "#00AB8C",
            mosaicConfidence: "Quiet confidence",
            mosaicPrinciple: "PRINCIPLE 04",
            mosaicSlogan: "Close the gap between evidence and action.",
            mosaicTeam:
              "Your team knows the science. We help you act on it faster.",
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
        },
      }}
      durationInFrames={APPROACH_TOTAL}
      fps={30}
      height={1080}
      id="Approach16x9"
      schema={CompositionProps}
      width={1920}
    />
    <Composition
      component={Approach}
      defaultProps={{
        audio: { file: "", sounds: [], track: "Video default", volume: 1 },
        logo: { id: "default", svg: "" },
        text: {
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
              claimSub:
                "In the life sciences, a number that’s nearly right is wrong.",
              decide: "Decide with confidence.",
              expert: "The expert makes the call.",
              expertSub:
                "The people we build for know their field better than any model does.",
              fit: "Fit the way teams already work.",
              fitSub:
                "No big switch-over, just a lot less copying things by hand.",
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
            gapLine:
              "Between the lab and the boardroom sits a translation layer.",
            logoCaption: "Two worlds, one bracket.",
            logoChapter: "01 — Logo",
            mosaicColorValue: "#00AB8C",
            mosaicConfidence: "Quiet confidence",
            mosaicPrinciple: "PRINCIPLE 04",
            mosaicSlogan: "Close the gap between evidence and action.",
            mosaicTeam:
              "Your team knows the science. We help you act on it faster.",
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
        },
      }}
      durationInFrames={APPROACH_TOTAL}
      fps={30}
      height={1920}
      id="Approach9x16"
      schema={CompositionProps}
      width={1080}
    />
    <Composition
      component={Reel}
      defaultProps={{
        audio: { file: "", sounds: [], track: "Video default", volume: 1 },
        logo: { id: "default", svg: "" },
        text: {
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
              claimSub:
                "In the life sciences, a number that’s nearly right is wrong.",
              decide: "Decide with confidence.",
              expert: "The expert makes the call.",
              expertSub:
                "The people we build for know their field better than any model does.",
              fit: "Fit the way teams already work.",
              fitSub:
                "No big switch-over, just a lot less copying things by hand.",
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
            gapLine:
              "Between the lab and the boardroom sits a translation layer.",
            logoCaption: "Two worlds, one bracket.",
            logoChapter: "01 — Logo",
            mosaicColorValue: "#00AB8C",
            mosaicConfidence: "Quiet confidence",
            mosaicPrinciple: "PRINCIPLE 04",
            mosaicSlogan: "Close the gap between evidence and action.",
            mosaicTeam:
              "Your team knows the science. We help you act on it faster.",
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
        },
      }}
      durationInFrames={TOTAL}
      fps={30}
      height={1080}
      id="Reel16x9"
      schema={CompositionProps}
      width={1920}
    />
    <Composition
      component={Reel}
      defaultProps={{
        audio: { file: "", sounds: [], track: "Video default", volume: 1 },
        logo: { id: "default", svg: "" },
        text: {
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
              claimSub:
                "In the life sciences, a number that’s nearly right is wrong.",
              decide: "Decide with confidence.",
              expert: "The expert makes the call.",
              expertSub:
                "The people we build for know their field better than any model does.",
              fit: "Fit the way teams already work.",
              fitSub:
                "No big switch-over, just a lot less copying things by hand.",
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
            gapLine:
              "Between the lab and the boardroom sits a translation layer.",
            logoCaption: "Two worlds, one bracket.",
            logoChapter: "01 — Logo",
            mosaicColorValue: "#00AB8C",
            mosaicConfidence: "Quiet confidence",
            mosaicPrinciple: "PRINCIPLE 04",
            mosaicSlogan: "Close the gap between evidence and action.",
            mosaicTeam:
              "Your team knows the science. We help you act on it faster.",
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
        },
      }}
      durationInFrames={TOTAL}
      fps={30}
      height={1920}
      id="Reel9x16"
      schema={CompositionProps}
      width={1080}
    />
    {/* Their words are in types/audiences.ts, their tracks in types/tracks.ts. */}
    {Object.entries(AUDIENCE_VIDEOS).flatMap(([audience, video]) =>
      SIZES.map(({ height, name, width }) => (
        <Composition
          component={video}
          defaultProps={defaultMyCompProps}
          durationInFrames={AUDIENCE_TOTAL}
          fps={30}
          height={height}
          id={`${audience}${name}`}
          key={`${audience}${name}`}
          schema={CompositionProps}
          width={width}
        />
      ))
    )}
  </>
);
