/**
 * What a resume says: the person, and the lists under the standard headings
 * (Professional Summary, Work Experience, Education, Skills, Certifications,
 * Projects). Words only. How it looks is the design (resumeLayout.ts,
 * resumeTheme.ts), so the same words can be laid out again without retyping.
 *
 * Dates are "YYYY-MM" (a month input's value), or "" for none.
 */

export interface ResumeLink {
  label: string;
  url: string;
}

export interface ResumeJob {
  bullets: string[];
  company: string;
  current: boolean;
  end: string;
  location: string;
  start: string;
  title: string;
}

export interface ResumeSchool {
  degree: string;
  details: string;
  end: string;
  location: string;
  school: string;
  start: string;
}

export interface ResumeSkillGroup {
  items: string[];
  name: string;
}

export interface ResumeCertification {
  date: string;
  issuer: string;
  name: string;
}

export interface ResumeProject {
  bullets: string[];
  link: string;
  name: string;
  role: string;
  summary: string;
}

export interface ResumeContent {
  certifications: ResumeCertification[];
  education: ResumeSchool[];
  email: string;
  experience: ResumeJob[];
  links: ResumeLink[];
  location: string;
  name: string;
  phone: string;
  /** A picture's address, or "" for none. */
  photo: string;
  projects: ResumeProject[];
  skills: ResumeSkillGroup[];
  summary: string;
  /** The line under the name: a role, or a few words. */
  title: string;
  website: string;
}

export const MAX_RESUME_LINE = 200;
export const MAX_RESUME_TEXT = 2000;
export const MAX_RESUME_ROWS = 40;
export const MAX_RESUME_BULLETS = 12;

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const WEB_ADDRESS = /^https?:\/\//i;

const TAB_CODE = 9;
const LINE_FEED_CODE = 10;
const CARRIAGE_RETURN_CODE = 13;
const SPACE_CODE = 32;
const DELETE_CODE = 127;

/** A control character other than tab, line feed and carriage return. */
const isControlCode = (code: number): boolean => {
  if (code === DELETE_CODE) {
    return true;
  }
  if (code >= SPACE_CODE) {
    return false;
  }
  return (
    code !== TAB_CODE &&
    code !== LINE_FEED_CODE &&
    code !== CARRIAGE_RETURN_CODE
  );
};

const withoutControls = (text: string): string => {
  let kept = "";
  for (const char of text) {
    if (!isControlCode(char.charCodeAt(0))) {
      kept += char;
    }
  }
  return kept;
};

const line = (value: unknown, max = MAX_RESUME_LINE): string =>
  typeof value === "string" ? withoutControls(value).trim().slice(0, max) : "";

const month = (value: unknown): string =>
  typeof value === "string" && MONTH.test(value) ? value : "";

/** A web address a page may link to or load a picture from; else "". */
export const resumeUrl = (value: unknown): string => {
  const url = line(value, 600);
  return WEB_ADDRESS.test(url) ? url : "";
};

const rows = <T>(
  value: unknown,
  clean: (row: Record<string, unknown>) => T,
  max = MAX_RESUME_ROWS
): T[] =>
  Array.isArray(value)
    ? value
        .filter(
          (row): row is Record<string, unknown> =>
            Boolean(row) && typeof row === "object" && !Array.isArray(row)
        )
        .slice(0, max)
        .map(clean)
    : [];

const lines = (value: unknown, max = MAX_RESUME_BULLETS): string[] =>
  Array.isArray(value)
    ? value
        .map((entry) => line(entry, 400))
        .filter(Boolean)
        .slice(0, max)
    : [];

const job = (row: Record<string, unknown>): ResumeJob => ({
  bullets: lines(row.bullets),
  company: line(row.company),
  current: row.current === true,
  end: month(row.end),
  location: line(row.location),
  start: month(row.start),
  title: line(row.title),
});

const school = (row: Record<string, unknown>): ResumeSchool => ({
  degree: line(row.degree),
  details: line(row.details, MAX_RESUME_TEXT),
  end: month(row.end),
  location: line(row.location),
  school: line(row.school),
  start: month(row.start),
});

const skillGroup = (row: Record<string, unknown>): ResumeSkillGroup => ({
  items: lines(row.items, 40),
  name: line(row.name),
});

const certification = (row: Record<string, unknown>): ResumeCertification => ({
  date: month(row.date),
  issuer: line(row.issuer),
  name: line(row.name),
});

const project = (row: Record<string, unknown>): ResumeProject => ({
  bullets: lines(row.bullets),
  link: resumeUrl(row.link),
  name: line(row.name),
  role: line(row.role),
  summary: line(row.summary, MAX_RESUME_TEXT),
});

const link = (row: Record<string, unknown>): ResumeLink => ({
  label: line(row.label),
  url: resumeUrl(row.url),
});

export const EMPTY_RESUME_CONTENT: ResumeContent = {
  certifications: [],
  education: [],
  email: "",
  experience: [],
  links: [],
  location: "",
  name: "",
  phone: "",
  photo: "",
  projects: [],
  skills: [],
  summary: "",
  title: "",
  website: "",
};

/** Stored or posted content, keeping only what is well formed. */
export const cleanResumeContent = (value: unknown): ResumeContent => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return EMPTY_RESUME_CONTENT;
  }
  const raw = value as Record<string, unknown>;
  return {
    certifications: rows(raw.certifications, certification),
    education: rows(raw.education, school),
    email: line(raw.email),
    experience: rows(raw.experience, job),
    links: rows(raw.links, link, 8),
    location: line(raw.location),
    name: line(raw.name),
    phone: line(raw.phone),
    photo: resumeUrl(raw.photo),
    projects: rows(raw.projects, project),
    skills: rows(raw.skills, skillGroup),
    summary: line(raw.summary, MAX_RESUME_TEXT),
    title: line(raw.title),
    website: line(raw.website),
  };
};

/** Words to start from, so a new resume shows a whole page and not a blank. */
export const SAMPLE_RESUME_CONTENT: ResumeContent = {
  certifications: [
    { date: "2023-05", issuer: "Example Institute", name: "Certificate name" },
  ],
  education: [
    {
      degree: "Degree, Field of study",
      details: "",
      end: "2018-05",
      location: "City, State",
      school: "School name",
      start: "2014-09",
    },
  ],
  email: "you@example.com",
  experience: [
    {
      bullets: [
        "Start with a verb, and end with a result that has a number",
        "Name the tools and methods a job post asks for",
      ],
      company: "Company name",
      current: true,
      end: "",
      location: "City, State",
      start: "2021-03",
      title: "Your job title",
    },
    {
      bullets: ["One line for each thing you are proud of in this job"],
      company: "Earlier company",
      current: false,
      end: "2021-02",
      location: "City, State",
      start: "2018-06",
      title: "Earlier job title",
    },
  ],
  links: [],
  location: "City, State",
  name: "Your Name",
  phone: "555 010 0100",
  photo: "",
  projects: [],
  skills: [
    { items: ["Skill one", "Skill two", "Skill three"], name: "Skills" },
    { items: ["Tool one", "Tool two"], name: "Tools" },
  ],
  summary:
    "Two to four sentences. Say your role and your years of work first. Then name two or three strengths, in the words a job post uses.",
  title: "Your role",
  website: "example.com",
};
