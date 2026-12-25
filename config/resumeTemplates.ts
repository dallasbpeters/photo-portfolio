import type {
  ResumeCondition,
  ResumeExpr,
  ResumeLayout,
  ResumeNode,
} from "./resumeLayout.ts";
import type { ResumeRule, ResumeTheme } from "./resumeTheme.ts";

/**
 * The designs a new resume can start from. Each is a layout tree and the
 * theme its nodes name. After that, both belong to the resume and the editor
 * changes them freely.
 *
 * Classic keeps to what an applicant tracking system reads well: one column,
 * the standard headings in the usual order, real text and plain bullets.
 */

export interface ResumeDesign {
  layout: ResumeLayout;
  theme: ResumeTheme;
}

export interface ResumeTemplate {
  design: ResumeDesign;
  id: string;
  label: string;
  note: string;
}

const field = (path: string): ResumeExpr => ({ kind: "field", path });
const fixed = (value: string): ResumeExpr => ({ kind: "static", value });
const joined = (separator: string, ...parts: ResumeExpr[]): ResumeExpr => ({
  kind: "join",
  parts,
  separator,
});
const present = (path: string): ResumeCondition => ({ kind: "present", path });

const text = (
  id: string,
  style: string,
  content: ResumeExpr,
  extra: Partial<ResumeNode> = {}
): ResumeNode => ({ content, id, style, type: "text", ...extra });

const view = (
  id: string,
  style: string,
  children: ResumeNode[],
  extra: Partial<ResumeNode> = {}
): ResumeNode => ({ children, id, style, type: "view", ...extra });

const section = (
  id: string,
  title: string,
  source: string,
  body: ResumeNode[]
): ResumeNode =>
  view(
    id,
    "section",
    [text("heading", "heading", fixed(title), { tag: "h2" }), ...body],
    { when: present(source) }
  );

const bullets = (source: string): ResumeNode =>
  view(
    "bullet",
    "bullet",
    [
      text("glyph", "bulletGlyph", fixed("•")),
      text("words", "bulletText", field("line")),
    ],
    { repeat: { as: "line", source } }
  );

const entryHead = (title: ResumeExpr, meta: ResumeExpr): ResumeNode =>
  view("head", "entryHead", [
    text("title", "entryTitle", title),
    text("dates", "entryMeta", meta),
  ]);

const SUMMARY = section("summary", "Professional Summary", "resume.summary", [
  text("words", "paragraph", field("resume.summary")),
]);

const EXPERIENCE = section(
  "experience",
  "Work Experience",
  "resume.experience",
  [
    view(
      "job",
      "entry",
      [
        entryHead(joined(", ", field("job.title"), field("job.company")), {
          current: "job.current",
          end: "job.end",
          kind: "dateRange",
          start: "job.start",
        }),
        text("place", "entryMeta", field("job.location"), {
          when: present("job.location"),
        }),
        bullets("job.bullets"),
      ],
      { repeat: { as: "job", source: "resume.experience" } }
    ),
  ]
);

const EDUCATION = section("education", "Education", "resume.education", [
  view(
    "school",
    "entry",
    [
      entryHead(joined(", ", field("school.degree"), field("school.school")), {
        end: "school.end",
        kind: "dateRange",
        start: "school.start",
      }),
      text("place", "entryMeta", field("school.location"), {
        when: present("school.location"),
      }),
      text("details", "paragraph", field("school.details"), {
        when: present("school.details"),
      }),
    ],
    { keepTogether: true, repeat: { as: "school", source: "resume.education" } }
  ),
]);

const SKILLS = section("skills", "Skills", "resume.skills", [
  {
    children: [
      {
        content: { kind: "template", value: "{group.name}: " },
        id: "label",
        style: "label",
        type: "span",
      },
      {
        content: { kind: "listJoin", separator: ", ", source: "group.items" },
        id: "items",
        type: "span",
      },
    ],
    id: "group",
    repeat: { as: "group", source: "resume.skills" },
    style: "paragraph",
    type: "text",
  },
]);

const CERTIFICATIONS = section(
  "certifications",
  "Certifications",
  "resume.certifications",
  [
    text(
      "cert",
      "paragraph",
      joined(" · ", field("cert.name"), field("cert.issuer"), {
        kind: "monthYear",
        path: "cert.date",
      }),
      { repeat: { as: "cert", source: "resume.certifications" } }
    ),
  ]
);

const PROJECTS = section("projects", "Projects", "resume.projects", [
  view(
    "project",
    "entry",
    [
      entryHead(
        joined(", ", field("project.name"), field("project.role")),
        field("project.link")
      ),
      text("summary", "paragraph", field("project.summary"), {
        when: present("project.summary"),
      }),
      bullets("project.bullets"),
    ],
    { repeat: { as: "project", source: "resume.projects" } }
  ),
]);

const LINKS: ResumeNode = view(
  "links",
  "links",
  [
    text(
      "link",
      "link",
      { kind: "fallback", parts: [field("link.label"), field("link.url")] },
      {
        href: field("link.url"),
        repeat: { as: "link", source: "resume.links" },
      }
    ),
  ],
  { when: present("resume.links") }
);

const IDENTITY = [
  text("name", "name", field("resume.name"), { tag: "h1" }),
  text("title", "tagline", field("resume.title"), {
    when: present("resume.title"),
  }),
];

const PHOTO: ResumeNode = {
  id: "photo",
  src: "resume.photo",
  style: "photo",
  type: "image",
};

const CONTACT_PATHS = [
  "resume.email",
  "resume.phone",
  "resume.location",
  "resume.website",
];

/** The rules both designs share: the text inside a section. */
const SHARED: ResumeTheme = {
  bullet: { columnGap: 6, display: "flex", flexDirection: "row", marginTop: 2 },
  bulletGlyph: { width: 8 },
  bulletText: { flexBasis: 0, flexGrow: 1 },
  entry: { marginBottom: 9 },
  entryHead: {
    alignItems: "baseline",
    columnGap: 12,
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  entryMeta: { color: "#5e5e5e" },
  entryTitle: { fontWeight: 700 },
  label: { fontWeight: 700 },
  link: { color: "#1d4ed8", textDecoration: "underline" },
  links: { columnGap: 12, display: "flex", flexDirection: "row" },
  paragraph: { marginTop: 2 },
  photo: { borderRadius: 40, height: 80, objectFit: "cover", width: 80 },
  section: { marginTop: 14 },
};

const CLASSIC_HEADING: ResumeRule = {
  borderBottomColor: "#bdbdbd",
  borderBottomStyle: "solid",
  borderBottomWidth: 1,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 0.6,
  marginBottom: 5,
  paddingBottom: 3,
  textTransform: "uppercase",
};

const CLASSIC: ResumeDesign = {
  layout: {
    children: [
      view("header", "header", [
        view("identity", "identity", [
          ...IDENTITY,
          text(
            "contact",
            "contact",
            joined(" · ", ...CONTACT_PATHS.map(field))
          ),
          LINKS,
        ]),
        PHOTO,
      ]),
      SUMMARY,
      EXPERIENCE,
      EDUCATION,
      SKILLS,
      CERTIFICATIONS,
      PROJECTS,
    ],
    version: 1,
  },
  theme: {
    ...SHARED,
    contact: { color: "#444444", marginTop: 4 },
    header: {
      alignItems: "center",
      columnGap: 16,
      display: "flex",
      flexDirection: "row",
    },
    heading: CLASSIC_HEADING,
    identity: { flexBasis: 0, flexGrow: 1 },
    name: { fontSize: 26, fontWeight: 700, lineHeight: 1.15 },
    page: {
      backgroundColor: "#ffffff",
      color: "#111111",
      fontFamily: "public-sans",
      fontSize: 9.5,
      lineHeight: 1.4,
      paddingBottom: 44,
      paddingLeft: 50,
      paddingRight: 50,
      paddingTop: 44,
    },
    tagline: { color: "#444444", fontSize: 12, marginTop: 2 },
  },
};

const SIDEBAR: ResumeDesign = {
  layout: {
    children: [
      view("columns", "columns", [
        view("side", "side", [
          PHOTO,
          ...IDENTITY,
          view("contact", "sideBlock", [
            text("heading", "sideHeading", fixed("Contact"), { tag: "h2" }),
            ...CONTACT_PATHS.map((path) =>
              text(path.replace("resume.", ""), "sideLine", field(path), {
                when: present(path),
              })
            ),
            LINKS,
          ]),
          view(
            "skills",
            "sideBlock",
            [
              text("heading", "sideHeading", fixed("Skills"), { tag: "h2" }),
              view(
                "group",
                "sideGroup",
                [
                  text("name", "label", field("group.name")),
                  text("items", "sideLine", {
                    kind: "listJoin",
                    separator: ", ",
                    source: "group.items",
                  }),
                ],
                { repeat: { as: "group", source: "resume.skills" } }
              ),
            ],
            { when: present("resume.skills") }
          ),
        ]),
        view("main", "main", [
          SUMMARY,
          EXPERIENCE,
          EDUCATION,
          CERTIFICATIONS,
          PROJECTS,
        ]),
      ]),
    ],
    version: 1,
  },
  theme: {
    ...SHARED,
    columns: {
      alignItems: "stretch",
      display: "flex",
      flexDirection: "row",
      flexGrow: 1,
    },
    heading: { ...CLASSIC_HEADING, borderBottomColor: "#1f2a44" },
    link: { color: "#9db4ff", textDecoration: "underline" },
    links: { display: "flex", flexDirection: "column", rowGap: 2 },
    main: {
      flexBasis: 0,
      flexGrow: 1,
      paddingBottom: 40,
      paddingLeft: 30,
      paddingRight: 40,
      paddingTop: 26,
    },
    name: { fontSize: 22, fontWeight: 700, lineHeight: 1.15, marginTop: 14 },
    page: {
      backgroundColor: "#ffffff",
      color: "#111111",
      fontFamily: "inter",
      fontSize: 9.5,
      lineHeight: 1.4,
    },
    side: {
      backgroundColor: "#1f2a44",
      color: "#ffffff",
      flexShrink: 0,
      paddingBottom: 40,
      paddingLeft: 26,
      paddingRight: 22,
      paddingTop: 40,
      width: 190,
    },
    sideBlock: { marginTop: 22 },
    sideGroup: { marginTop: 6 },
    sideHeading: {
      fontSize: 10,
      fontWeight: 700,
      letterSpacing: 0.8,
      marginBottom: 5,
      opacity: 0.7,
      textTransform: "uppercase",
    },
    sideLine: { marginTop: 2 },
    tagline: { fontSize: 11, marginTop: 3, opacity: 0.8 },
  },
};

export const RESUME_TEMPLATES: ResumeTemplate[] = [
  {
    design: CLASSIC,
    id: "classic",
    label: "Classic",
    note: "One column. The safest for job sites that read a resume by machine.",
  },
  {
    design: SIDEBAR,
    id: "sidebar",
    label: "Sidebar",
    note: "A dark column for the contact lines and skills, and the rest beside it.",
  },
];

/** A template's design, copied so the resume owns it; Classic by default. */
export const templateDesign = (id: unknown): ResumeDesign =>
  structuredClone(
    (RESUME_TEMPLATES.find((t) => t.id === id) ?? RESUME_TEMPLATES[0])
      ?.design ?? CLASSIC
  );
