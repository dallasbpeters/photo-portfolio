import Add01Icon from "@hugeicons-pro/core-stroke-sharp/Add01Icon";
import FileSearchIcon from "@hugeicons-pro/core-stroke-sharp/FileSearchIcon";
import NoteEditIcon from "@hugeicons-pro/core-stroke-sharp/NoteEditIcon";
import Upload01Icon from "@hugeicons-pro/core-stroke-sharp/Upload01Icon";
import { useEffect, useRef, useState } from "react";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { Input } from "../kit/Input";
import { Link } from "../kit/Link";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { Upload } from "../kit/Upload";
import { Glyph } from "./Glyph";
import type { PaperSource } from "./paperReview";
import {
  type Citation,
  identifierQuery,
  lookupPaper,
  searchPubMed,
  sourceFor,
} from "./retrieveArticle";
import {
  knownPaper,
  paperCatalog,
  setTopicStatuses,
  topicStatuses,
} from "./topicEvidence";
import type { StudyState, UpdateStudy } from "./useStudy";

const pdfSuffix = /\.pdf$/i;
const methods = [
  {
    description:
      "Search open-access articles by keyword or enter a DOI, PMID or PMCID.",
    icon: FileSearchIcon,
    id: "identifier",
    title: "Search PubMed",
  },
  {
    description: "Add a paper using a PDF from your device.",
    icon: Upload01Icon,
    id: "pdf",
    title: "Upload PDF",
  },
  {
    description: "Add a paper by pasting the article text.",
    icon: NoteEditIcon,
    id: "paste",
    title: "Paste article text",
  },
] as const;
type Method = (typeof methods)[number]["id"];

export function AddReviewPaper({
  state,
  update,
  onAdded,
  primary = false,
}: {
  state: StudyState;
  update: UpdateStudy;
  onAdded: (id: string) => void;
  /** The screen's main action, as in an empty state. */
  primary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<Method | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [hits, setHits] = useState<Citation[] | null>(null);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const choose = (next: Method | null) => {
    pending.current?.abort();
    setBusy(false);
    setError("");
    setMethod(next);
    setTitle("");
    setText("");
    setFile(undefined);
    setIdentifier("");
    setHits(null);
  };
  const changeOpen = (next: boolean) => {
    choose(null);
    setOpen(next);
  };
  const finish = (name: string, source: PaperSource) => {
    const match = paperCatalog(state).find((p) => {
      const url = state.paperSources[p.id]?.url;
      if (url && source.url) {
        return url === source.url;
      }
      return p.title.toLowerCase() === name.toLowerCase();
    });
    const paper = match ?? knownPaper(name, "");
    update((s) => {
      const existing = s.paperSources[paper.id];
      const next = setTopicStatuses(s, s.originalEvidenceTopic, {
        ...topicStatuses(s, s.originalEvidenceTopic),
        [paper.id]: "shortlisted",
      });
      return {
        ...next,
        knownPapers: match ? s.knownPapers : [...s.knownPapers, paper],
        paperSources: {
          ...s.paperSources,
          [paper.id]: {
            ...existing,
            ...source,
            text: existing?.text || source.text,
          },
        },
        removedReviewPapers: s.removedReviewPapers.filter(
          (id) => id !== paper.id
        ),
      };
    });
    changeOpen(false);
    onAdded(paper.id);
  };
  async function readSource(signal: AbortSignal, hit?: Citation) {
    if (method === "identifier") {
      const request = AbortSignal.any([signal, AbortSignal.timeout(30_000)]);
      if (hit) {
        return { source: await sourceFor(hit, request), title: hit.title };
      }
      const query = identifierQuery(identifier);
      if (query) {
        return lookupPaper(query, request);
      }
      const results = await searchPubMed(identifier, request);
      if (!signal.aborted) {
        setHits(results);
      }
      return null;
    }
    const article =
      method === "pdf" && file
        ? await (await import("./readArticlePdf")).readArticlePdf(file)
        : text.trim();
    return {
      source: {
        origin: method === "pdf" ? ("pdf" as const) : ("text" as const),
        text: article,
      },
      title: title.trim(),
    };
  }
  async function submit(hit?: Citation) {
    if (pending.current && !pending.current.signal.aborted) {
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const result = await readSource(controller.signal, hit);
      if (result && !controller.signal.aborted) {
        finish(result.title, result.source);
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(
          cause instanceof Error ? cause.message : "Could not add this paper."
        );
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  const active = methods.find((option) => option.id === method);
  const valid =
    method === "identifier"
      ? Boolean(identifier.trim())
      : Boolean(title.trim() && (method === "pdf" ? file : text.trim()));
  const action = method === "identifier" ? "Search" : "Add paper";
  const submitLabel = busy ? "Please wait…" : action;
  return (
    <Dialog
      className="add-review-paper"
      description={
        active?.description ??
        "Choose how to add the article to Full Text Review."
      }
      onOpenChange={changeOpen}
      open={open}
      showActions={false}
      showCloseButton
      title={active?.title ?? "Add paper"}
      trigger={
        <Button
          leadingIcon={<Glyph icon={Add01Icon} />}
          variant={primary ? "primary" : "ghost"}
        >
          Add paper
        </Button>
      }
    >
      {method ? (
        <form
          className="add-review-paper__form"
          onSubmit={(event) => {
            event.preventDefault();
            if (valid) {
              submit();
            }
          }}
        >
          {method === "identifier" ? (
            <Input
              disabled={busy}
              label="Keywords, DOI, PMID or PMCID"
              onValueChange={(value) => {
                setIdentifier(value);
                setHits(null);
                setError("");
              }}
              placeholder="Search PubMed"
              showLabel
              value={identifier}
              variant="text-field"
            />
          ) : (
            <>
              {method === "pdf" && (
                <Upload
                  accept=".pdf,application/pdf"
                  disabled={busy}
                  hint="Choose a PDF with selectable text."
                  label="Upload PDF"
                  onFilesSelected={([selected]) => {
                    setFile(selected);
                    setTitle(selected.name.replace(pdfSuffix, ""));
                    setError("");
                  }}
                >
                  Choose PDF
                </Upload>
              )}
              <Input
                label="Paper title"
                onValueChange={setTitle}
                placeholder="Enter the paper title"
                showLabel
                value={title}
                variant="text-field"
              />
              {method === "paste" && (
                <Textarea
                  label="Article text"
                  onValueChange={setText}
                  placeholder="Paste the article text"
                  rows={6}
                  showLabel
                  value={text}
                />
              )}
            </>
          )}
          {Boolean(error) && (
            <Text role="alert" variant="small">
              {error}
            </Text>
          )}
          <div className="add-review-paper__actions">
            <Button onClick={() => choose(null)} variant="ghost">
              Back
            </Button>
            <Button disabled={busy || !valid} type="submit">
              {submitLabel}
            </Button>
          </div>
          {hits !== null && (
            <section
              aria-label="PubMed results"
              className="add-review-paper__results"
            >
              {hits.length === 0 && (
                <Text role="status">No open-access papers found.</Text>
              )}
              {hits.map((hit) => (
                <article key={hit.id}>
                  <Text as="h3" variant="section-heading">
                    {hit.title}
                  </Text>
                  <Text variant="small">
                    {[hit.authorString, hit.journalTitle, hit.pubYear]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                  <div className="add-review-paper__actions">
                    <Link
                      href={`https://pubmed.ncbi.nlm.nih.gov/${hit.id}/`}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      View on PubMed
                    </Link>
                    <Button
                      disabled={busy}
                      onClick={() => submit(hit)}
                      variant="ghost"
                    >
                      Add paper
                    </Button>
                  </div>
                </article>
              ))}
            </section>
          )}
        </form>
      ) : (
        <div className="add-review-paper__choices">
          {methods.map((option) => (
            <Button
              key={option.id}
              leadingIcon={<Glyph icon={option.icon} />}
              onClick={() => choose(option.id)}
              variant="ghost"
            >
              <Text as="span" variant="section-heading">
                {option.title}
              </Text>
              <Text as="span" variant="small">
                {option.description}
              </Text>
            </Button>
          ))}
        </div>
      )}
    </Dialog>
  );
}
