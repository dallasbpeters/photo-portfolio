import { z } from "zod";

/**
 * The words of the audience videos, one video for each row of "Who It's For"
 * in Airtable. The colors, drawings and icons that go with them are in
 * src/remotion/MyComp/film/src/audienceCards.ts.
 *
 * Only sections of a draft link back to tables. No line here may say that
 * every sentence, line or number does.
 */

const PointSchema = z.object({
  body: z.string(),
  label: z.string(),
  title: z.string(),
});

const AudienceSchema = z.object({
  closing: z.string(),
  headline: z.string(),
  name: z.string(),
  pointOne: PointSchema,
  pointThree: PointSchema,
  pointTwo: PointSchema,
});

export type AudienceText = z.infer<typeof AudienceSchema>;

export const AudiencesSchema = z.object({
  academicResearchers: AudienceSchema,
  biostatisticians: AudienceSchema,
  clinicalSponsors: AudienceSchema,
  communicationsAgencies: AudienceSchema,
  medicalWriting: AudienceSchema,
  regulatoryTeams: AudienceSchema,
});

export type AudiencesText = z.infer<typeof AudiencesSchema>;
export type AudienceKey = keyof AudiencesText;

const LINKED = "Sections of the draft link back to the tables they came from.";

export const DEFAULT_AUDIENCES: AudiencesText = {
  academicResearchers: {
    closing: "Bring your next study to Pretext.",
    headline: "Get your study written up, even if you’ve never done it before",
    name: "Academic researchers",
    pointOne: {
      body: "Upload your results tables as Word or PDF.",
      label: "Your Files",
      title: "Start with what you have",
    },
    pointThree: {
      body: LINKED,
      label: "Source Links",
      title: "Nothing you can’t check",
    },
    pointTwo: {
      body: "Pretext searches PubMed for each key finding and fetches open-access full text where it can.",
      label: "Literature",
      title: "The literature comes to you",
    },
  },
  biostatisticians: {
    closing: "Bring your next set of tables to Pretext.",
    headline: "Stop proofreading your own numbers in someone else’s draft",
    name: "Biostatisticians and data leads",
    pointOne: {
      body: "Pretext never reformats a table, and the numbering stays as it is in your file.",
      label: "Your Tables",
      title: "Your tables, untouched",
    },
    pointThree: {
      body: "Generated text keeps a Generated label until someone edits it.",
      label: "AI Labels",
      title: "You can see what a person wrote",
    },
    pointTwo: {
      body: LINKED,
      label: "Source Tables",
      title: "Back to the source",
    },
  },
  clinicalSponsors: {
    closing: "Bring your next trial manuscript to Pretext.",
    headline: "Every manuscript tied to the data your team approved",
    name: "Clinical trial sponsors",
    pointOne: {
      body: "Upload the protocol and analysis plan with the results tables, and the draft starts from them.",
      label: "Study Files",
      title: "Built on your analysis plan",
    },
    pointThree: {
      body: "Study data is stored on viask.ai servers and is never used to train AI models.",
      label: "Privacy",
      title: "Your data stays private",
    },
    pointTwo: {
      body: "With approval review on, nothing exports until the whole manuscript is approved.",
      label: "Approval",
      title: "Nothing goes out unapproved",
    },
  },
  communicationsAgencies: {
    closing: "Bring your next client study to Pretext.",
    headline:
      "When the client asks where a claim came from, you have the answer",
    name: "Communications agencies",
    pointOne: {
      body: "The dashboard shows each manuscript, where it stands and what’s next.",
      label: "Projects",
      title: "Every study in one view",
    },
    pointThree: {
      body: "Each PubMed search is kept, so you can show the client exactly what was searched.",
      label: "Search Log",
      title: "A record of every search",
    },
    pointTwo: {
      body: "Give each person an Owner, Editor, Approver or Viewer role, project by project.",
      label: "Roles",
      title: "The right people on each project",
    },
  },
  medicalWriting: {
    closing: "Bring your next manuscript to Pretext.",
    headline: "Spend your time on the story, not the copying",
    name: "Medical writing teams",
    pointOne: {
      body: LINKED,
      label: "Source Links",
      title: "Drafts that cite themselves",
    },
    pointThree: {
      body: "Ask for a rework in your own words, or keep your own text.",
      label: "Proposals",
      title: "Your call on every line",
    },
    pointTwo: {
      body: "Numbers come straight from the tables you upload.",
      label: "Table Checks",
      title: "Checks that don’t take days",
    },
  },
  regulatoryTeams: {
    closing: "Bring your next submission to Pretext.",
    headline: "The audit trail builds itself while your team writes",
    name: "Regulatory and publication teams",
    pointOne: {
      body: "Owners and Approvers approve the work, and the project keeps who approved what.",
      label: "Approvals",
      title: "Approvals on record",
    },
    pointThree: {
      body: "Each change links back to the reviewer comment it answers.",
      label: "Reviewer Comments",
      title: "Changes tied to comments",
    },
    pointTwo: {
      body: "Every paper shows which text was pulled in automatically and which was added by hand.",
      label: "Full Text",
      title: "Sources you can check",
    },
  },
};
