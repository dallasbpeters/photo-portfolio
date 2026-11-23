import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import File01Icon from "@hugeicons-pro/core-stroke-sharp/File01Icon";
import FolderCloudIcon from "@hugeicons-pro/core-stroke-sharp/FolderCloudIcon";
import { type ReactNode, useState } from "react";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Label } from "../kit/Label";
import { Select } from "../kit/Select";
import { Upload } from "../kit/Upload";
import { Glyph } from "./Glyph";
import { type FileCategory, fileSections, formatSize } from "./studyData";
import "./IntakeDrop.css";

/**
 * One place to drop every study document. Each file is asked what it is
 * before it goes in: Pretext suggests a type from the file's name, and the
 * suggestion can be changed. Then they're added to their sections together.
 */

export const ACCEPT = ".docx,.doc,.rtf,.pdf,.txt,.png,.jpg,.jpeg";

const PROTOCOL = /protocol|synopsis|objective/i;
const SAP = /(^|[^a-z])sap([^a-z]|$)|statistic|analysis[\s_-]*plan/i;
const RESULTS = /result|table|figure|fig[\s_-]*\d|tlf|listing|\.(png|jpe?g)$/i;

/** What a file probably is, from its name. */
export const guessCategory = (name: string): FileCategory => {
  if (PROTOCOL.test(name)) {
    return "context";
  }
  if (SAP.test(name)) {
    return "sap";
  }
  if (RESULTS.test(name)) {
    return "results";
  }
  return "supplemental";
};

export interface Sorted {
  category: FileCategory;
  file: File;
}

interface Pending extends Sorted {
  id: string;
}

const TYPES = fileSections.map(({ id, title }) => ({
  label: title,
  value: id,
}));

export function IntakeDrop({
  actions,
  framed = true,
  onAdd,
  prompt = "Click to upload or drag and drop",
}: {
  /** More actions for the same row, before Clear and Add (Skip, Done). */
  actions?: ReactNode;
  /** In its own card; off when it sits inside a guided step. */
  framed?: boolean;
  onAdd: (files: Sorted[]) => void;
  /** What the drop zone says. */
  prompt?: string;
}) {
  const [pending, setPending] = useState<Pending[]>([]);
  const queue = (files: File[]) =>
    setPending((was) => [
      ...was,
      ...files.map((file) => ({
        category: guessCategory(file.name),
        file,
        id: crypto.randomUUID(),
      })),
    ]);
  const add = () => {
    onAdd(pending.map(({ category, file }) => ({ category, file })));
    setPending([]);
  };
  const count = pending.length;
  const body = (
    <div className="intake__body">
      <Upload
        accept={ACCEPT}
        label="Upload study documents"
        multiple
        onFilesSelected={queue}
        showFileNames={false}
      >
        {prompt}
      </Upload>
      <Label>DOCX, RTF, text-only PDF or images · up to 50 MB each</Label>
      {count ? (
        <section
          aria-label="What are these documents?"
          className="intake__sort"
        >
          <h3 className="intake__question">
            What {count === 1 ? "is this document" : "are these documents"}?
          </h3>
          <ul className="intake__files">
            {pending.map((p) => (
              <li className="intake__file" key={p.id}>
                <span aria-hidden="true" className="intake__file-icon">
                  <Glyph icon={File01Icon} />
                </span>
                <span className="intake__file-text">
                  <strong className="intake__file-name">{p.file.name}</strong>
                  <small className="intake__file-detail">
                    {formatSize(p.file.size)}
                  </small>
                </span>
                <Select
                  label={`Type of ${p.file.name}`}
                  onValueChange={(category) =>
                    setPending((was) =>
                      was.map((x) =>
                        x.id === p.id
                          ? { ...x, category: category as FileCategory }
                          : x
                      )
                    )
                  }
                  options={TYPES}
                  value={p.category}
                />
                <Button
                  aria-label={`Don't add ${p.file.name}`}
                  leadingIcon={<Glyph icon={Cancel01Icon} />}
                  onClick={() =>
                    setPending((was) => was.filter((x) => x.id !== p.id))
                  }
                  variant="no-border"
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="intake__actions">
        <Button
          leadingIcon={<Glyph icon={FolderCloudIcon} />}
          onClick={() =>
            queue([new File(["sample"], "SharePoint_Protocol_Synopsis.docx")])
          }
          variant="no-border"
        >
          Import from SharePoint
        </Button>
        {actions}
        {count ? (
          <>
            <Button onClick={() => setPending([])} variant="no-border-text">
              Clear
            </Button>
            <Button onClick={add} variant="ghost">
              Add {count} {count === 1 ? "document" : "documents"}
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
  if (!framed) {
    return body;
  }
  return (
    <Card className="intake" title="Add documents">
      Drop every study document here, all at once. Pretext asks what each one
      is, with a guess from its name, and files it in the right section.
      {body}
    </Card>
  );
}
