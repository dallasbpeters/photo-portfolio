import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import type {
  ResumeCertification,
  ResumeContent,
  ResumeJob,
  ResumeLink,
  ResumeProject,
  ResumeSchool,
  ResumeSkillGroup,
} from "../../../config/resumeContent";
import { Button } from "../ui/button";
import { AreaField, CheckField, LinesField, TextField } from "./ResumeFields";

/**
 * The words of a resume: the person, then one group for each standard
 * heading. A list's rows are added, taken away and put in order here; most
 * recent first is the rule for work and schools.
 */

type Change = (patch: Partial<ResumeContent>) => void;
type RowChange<T> = (patch: Partial<T>) => void;

function Group({
  children,
  count,
  open = false,
  title,
}: {
  children: ReactNode;
  count?: number;
  open?: boolean;
  title: string;
}) {
  return (
    <details className="resume-group" open={open}>
      <summary className="resume-group__title">
        {title}
        {count === undefined ? null : (
          <span className="resume-group__count">{count}</span>
        )}
      </summary>
      <div className="resume-group__body">{children}</div>
    </details>
  );
}

const moved = <T,>(list: T[], from: number, delta: number): T[] => {
  const to = from + delta;
  const item = list[from];
  if (item === undefined || to < 0 || to >= list.length) {
    return list;
  }
  const next = list.filter((_, index) => index !== from);
  next.splice(to, 0, item);
  return next;
};

/** A list's rows, each with its fields and its own up, down and delete. */
function Rows<T>({
  add,
  blank,
  children,
  label,
  onChange,
  rows,
}: {
  add: string;
  blank: T;
  children: (row: T, change: RowChange<T>) => ReactNode;
  label: (row: T) => string;
  onChange: (rows: T[]) => void;
  rows: T[];
}) {
  return (
    <div className="resume-rows">
      {rows.map((row, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows have no id, and a row keeps its place while it is typed in
        <div className="resume-rows__row" key={index}>
          <div className="resume-rows__head">
            <span className="resume-rows__name">
              {label(row) || `${index + 1}`}
            </span>
            <Button
              aria-label="Move up"
              disabled={index === 0}
              onClick={() => onChange(moved(rows, index, -1))}
              size="icon-xs"
              type="button"
              variant="ghost"
            >
              <ArrowUp aria-hidden />
            </Button>
            <Button
              aria-label="Move down"
              disabled={index === rows.length - 1}
              onClick={() => onChange(moved(rows, index, 1))}
              size="icon-xs"
              type="button"
              variant="ghost"
            >
              <ArrowDown aria-hidden />
            </Button>
            <Button
              aria-label="Delete"
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
              size="icon-xs"
              tone="danger"
              type="button"
              variant="ghost"
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
          {children(row, (patch) =>
            onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)))
          )}
        </div>
      ))}
      <div className="resume-rows__add">
        <Button
          onClick={() => onChange([...rows, blank])}
          size="xs"
          type="button"
          variant="outline"
        >
          <Plus aria-hidden />
          {add}
        </Button>
      </div>
    </div>
  );
}

function Dates<T extends { end: string; start: string }>({
  change,
  row,
}: {
  change: RowChange<{ end: string; start: string }>;
  row: T;
}) {
  return (
    <div className="resume-rows__pair">
      <TextField
        label="From"
        onChange={(start) => change({ start })}
        type="month"
        value={row.start}
      />
      <TextField
        label="To"
        onChange={(end) => change({ end })}
        type="month"
        value={row.end}
      />
    </div>
  );
}

const BLANK_JOB: ResumeJob = {
  bullets: [],
  company: "",
  current: false,
  end: "",
  location: "",
  start: "",
  title: "",
};
const BLANK_SCHOOL: ResumeSchool = {
  degree: "",
  details: "",
  end: "",
  location: "",
  school: "",
  start: "",
};
const BLANK_GROUP: ResumeSkillGroup = { items: [], name: "" };
const BLANK_CERT: ResumeCertification = { date: "", issuer: "", name: "" };
const BLANK_PROJECT: ResumeProject = {
  bullets: [],
  link: "",
  name: "",
  role: "",
  summary: "",
};
const BLANK_LINK: ResumeLink = { label: "", url: "" };

function Person({
  change,
  content,
}: {
  change: Change;
  content: ResumeContent;
}) {
  return (
    <Group open title="Person">
      <TextField
        label="Name"
        onChange={(name) => change({ name })}
        value={content.name}
      />
      <TextField
        label="Role (the line under the name)"
        onChange={(title) => change({ title })}
        value={content.title}
      />
      <div className="resume-rows__pair">
        <TextField
          label="Email"
          onChange={(email) => change({ email })}
          type="email"
          value={content.email}
        />
        <TextField
          label="Phone"
          onChange={(phone) => change({ phone })}
          value={content.phone}
        />
      </div>
      <div className="resume-rows__pair">
        <TextField
          label="Place"
          onChange={(location) => change({ location })}
          value={content.location}
        />
        <TextField
          label="Website"
          onChange={(website) => change({ website })}
          value={content.website}
        />
      </div>
      <TextField
        hint="The address of a picture on the web. Empty for none."
        label="Picture"
        onChange={(photo) => change({ photo })}
        placeholder="https://"
        type="url"
        value={content.photo}
      />
    </Group>
  );
}

function Work({ change, content }: { change: Change; content: ResumeContent }) {
  return (
    <Group count={content.experience.length} title="Work experience">
      <Rows
        add="Add a job"
        blank={BLANK_JOB}
        label={(job) => job.title || job.company}
        onChange={(experience) => change({ experience })}
        rows={content.experience}
      >
        {(job, set) => (
          <>
            <TextField
              label="Job title"
              onChange={(title) => set({ title })}
              value={job.title}
            />
            <div className="resume-rows__pair">
              <TextField
                label="Company"
                onChange={(company) => set({ company })}
                value={job.company}
              />
              <TextField
                label="Place"
                onChange={(location) => set({ location })}
                value={job.location}
              />
            </div>
            <Dates change={set} row={job} />
            <CheckField
              checked={job.current}
              label="I work here now"
              onChange={(current) => set({ current })}
            />
            <LinesField
              hint="One to a line. Start with a verb; end with a result."
              label="What you did"
              onChange={(bullets) => set({ bullets })}
              value={job.bullets}
            />
          </>
        )}
      </Rows>
    </Group>
  );
}

function Schools({
  change,
  content,
}: {
  change: Change;
  content: ResumeContent;
}) {
  return (
    <Group count={content.education.length} title="Education">
      <Rows
        add="Add a school"
        blank={BLANK_SCHOOL}
        label={(school) => school.degree || school.school}
        onChange={(education) => change({ education })}
        rows={content.education}
      >
        {(school, set) => (
          <>
            <TextField
              label="Degree"
              onChange={(degree) => set({ degree })}
              value={school.degree}
            />
            <div className="resume-rows__pair">
              <TextField
                label="School"
                onChange={(name) => set({ school: name })}
                value={school.school}
              />
              <TextField
                label="Place"
                onChange={(location) => set({ location })}
                value={school.location}
              />
            </div>
            <Dates change={set} row={school} />
            <AreaField
              label="Details"
              onChange={(details) => set({ details })}
              rows={2}
              value={school.details}
            />
          </>
        )}
      </Rows>
    </Group>
  );
}

function Projects({
  change,
  content,
}: {
  change: Change;
  content: ResumeContent;
}) {
  return (
    <Group count={content.projects.length} title="Projects">
      <Rows
        add="Add a project"
        blank={BLANK_PROJECT}
        label={(project) => project.name}
        onChange={(projects) => change({ projects })}
        rows={content.projects}
      >
        {(project, set) => (
          <>
            <div className="resume-rows__pair">
              <TextField
                label="Name"
                onChange={(name) => set({ name })}
                value={project.name}
              />
              <TextField
                label="Your role"
                onChange={(role) => set({ role })}
                value={project.role}
              />
            </div>
            <AreaField
              label="Summary"
              onChange={(summary) => set({ summary })}
              rows={2}
              value={project.summary}
            />
            <LinesField
              label="Highlights"
              onChange={(bullets) => set({ bullets })}
              value={project.bullets}
            />
            <TextField
              label="Link"
              onChange={(link) => set({ link })}
              placeholder="https://"
              type="url"
              value={project.link}
            />
          </>
        )}
      </Rows>
    </Group>
  );
}

function Lists({
  change,
  content,
}: {
  change: Change;
  content: ResumeContent;
}) {
  return (
    <>
      <Group count={content.skills.length} title="Skills">
        <Rows
          add="Add a group"
          blank={BLANK_GROUP}
          label={(group) => group.name}
          onChange={(skills) => change({ skills })}
          rows={content.skills}
        >
          {(group, set) => (
            <>
              <TextField
                label="Group name"
                onChange={(name) => set({ name })}
                value={group.name}
              />
              <LinesField
                label="Skills"
                onChange={(items) => set({ items })}
                value={group.items}
              />
            </>
          )}
        </Rows>
      </Group>
      <Group count={content.certifications.length} title="Certifications">
        <Rows
          add="Add a certification"
          blank={BLANK_CERT}
          label={(cert) => cert.name}
          onChange={(certifications) => change({ certifications })}
          rows={content.certifications}
        >
          {(cert, set) => (
            <>
              <TextField
                label="Name"
                onChange={(name) => set({ name })}
                value={cert.name}
              />
              <div className="resume-rows__pair">
                <TextField
                  label="From whom"
                  onChange={(issuer) => set({ issuer })}
                  value={cert.issuer}
                />
                <TextField
                  label="When"
                  onChange={(date) => set({ date })}
                  type="month"
                  value={cert.date}
                />
              </div>
            </>
          )}
        </Rows>
      </Group>
      <Group count={content.links.length} title="Links">
        <Rows
          add="Add a link"
          blank={BLANK_LINK}
          label={(link) => link.label || link.url}
          onChange={(links) => change({ links })}
          rows={content.links}
        >
          {(link, set) => (
            <div className="resume-rows__pair">
              <TextField
                label="Words"
                onChange={(label) => set({ label })}
                placeholder="LinkedIn"
                value={link.label}
              />
              <TextField
                label="Address"
                onChange={(url) => set({ url })}
                placeholder="https://"
                type="url"
                value={link.url}
              />
            </div>
          )}
        </Rows>
      </Group>
    </>
  );
}

export function ResumeContentForm({
  content,
  onChange,
}: {
  content: ResumeContent;
  onChange: (content: ResumeContent) => void;
}) {
  const change: Change = (patch) => onChange({ ...content, ...patch });
  return (
    <div className="resume-content">
      <Person change={change} content={content} />
      <Group title="Professional summary">
        <AreaField
          hint="Two to four sentences. Your role and years first."
          label="Summary"
          onChange={(summary) => change({ summary })}
          rows={5}
          value={content.summary}
        />
      </Group>
      <Work change={change} content={content} />
      <Schools change={change} content={content} />
      <Lists change={change} content={content} />
      <Projects change={change} content={content} />
    </div>
  );
}
