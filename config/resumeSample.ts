import {
  blankItem,
  newId,
  type ResumeColumn,
  type ResumeDoc,
  type ResumeItem,
  type ResumeSection,
  type ResumeSectionKind,
} from "./resumePage.js";

/**
 * The sections a resume can add, each with the kind of fields it needs and
 * the column it sits in when the layout has a side column.
 */
export interface SectionTemplate {
  column: ResumeColumn;
  id: string;
  kind: ResumeSectionKind;
  label: string;
}

export const SECTION_TEMPLATES: SectionTemplate[] = [
  { column: "main", id: "profile", kind: "text", label: "Profile" },
  { column: "main", id: "experience", kind: "entries", label: "Experience" },
  { column: "main", id: "projects", kind: "entries", label: "Projects" },
  { column: "side", id: "education", kind: "entries", label: "Education" },
  { column: "side", id: "skills", kind: "skills", label: "Skills" },
  {
    column: "side",
    id: "certifications",
    kind: "list",
    label: "Certifications",
  },
  { column: "side", id: "awards", kind: "list", label: "Awards" },
  { column: "side", id: "languages", kind: "list", label: "Languages" },
  {
    column: "main",
    id: "volunteering",
    kind: "entries",
    label: "Volunteering",
  },
  { column: "side", id: "interests", kind: "text", label: "Interests" },
  { column: "main", id: "custom", kind: "text", label: "Custom text" },
  { column: "main", id: "custom-list", kind: "list", label: "Custom list" },
];

export const sectionFrom = (
  template: SectionTemplate,
  items: Partial<ResumeItem>[] = [],
  body = ""
): ResumeSection => ({
  column: template.column,
  hidden: false,
  id: newId(),
  items: items.map((item) => blankItem(item)),
  kind: template.kind,
  text: body,
  title: template.id.startsWith("custom") ? "New section" : template.label,
});

const templateOf = (id: string): SectionTemplate =>
  SECTION_TEMPLATES.find((t) => t.id === id) as SectionTemplate;

/**
 * A full, believable resume, so a new one shows how dense the real page will
 * be before any of it is replaced.
 */
export const sampleResume = (theme = "classic"): ResumeDoc => ({
  data: {
    email: "alex@morgan.design",
    headline: "Senior Product Designer",
    links: [
      { id: newId(), label: "LinkedIn", url: "linkedin.com/in/alexmorgan" },
      { id: newId(), label: "Dribbble", url: "dribbble.com/alexmorgan" },
    ],
    location: "Austin, TX",
    name: "Alex Morgan",
    phone: "(512) 555-0142",
    photoUrl: "",
    sections: [
      sectionFrom(
        templateOf("profile"),
        [],
        "Product designer with ten years of shipping web and mobile software for small teams. I work from research to production code, build design systems that engineers actually use, and like problems where the data is messy and the stakes are real."
      ),
      sectionFrom(templateOf("experience"), [
        {
          detail:
            "Lead design for the scheduling product, used by 4,000 clinics\nBuilt the component library and tokens now shared by three apps\nCut onboarding from nine steps to four; activation rose 22%",
          end: "Now",
          org: "Northwind Health",
          place: "Remote",
          start: "2022",
          title: "Senior Product Designer",
        },
        {
          detail:
            "Designed client portals, dashboards and marketing sites for 30+ clients\nRan discovery workshops and usability tests with real users\nPaired with developers to ship in Rails and React",
          end: "2022",
          org: "Fieldstone Studio",
          place: "Austin, TX",
          start: "2017",
          title: "Product Designer",
        },
        {
          detail:
            "Designed landing pages, email and print for regional brands\nIntroduced a shared style guide for the design team",
          end: "2017",
          org: "Copper & Pine",
          place: "Dallas, TX",
          start: "2015",
          title: "Visual Designer",
        },
      ]),
      sectionFrom(templateOf("projects"), [
        {
          detail:
            "An open source set of 400 icons on a 24px grid, used in 2,000+ projects",
          end: "",
          org: "Side project",
          start: "2023",
          title: "Outline icon set",
        },
      ]),
      sectionFrom(templateOf("education"), [
        {
          detail: "",
          end: "2015",
          org: "University of Texas at Austin",
          place: "",
          start: "2011",
          title: "BFA, Design",
        },
      ]),
      sectionFrom(templateOf("skills"), [
        {
          detail:
            "Interaction design, Design systems, Prototyping, User research",
          title: "Design",
        },
        { detail: "Figma, Framer, HTML and CSS, React", title: "Tools" },
      ]),
      sectionFrom(templateOf("certifications"), [
        { end: "2021", org: "Nielsen Norman Group", title: "UX Certification" },
      ]),
      sectionFrom(templateOf("languages"), [
        { org: "Native", title: "English" },
        { org: "Conversational", title: "Spanish" },
      ]),
    ],
    website: "morgan.design",
  },
  page: "letter",
  style: {},
  theme,
  version: 1,
});
