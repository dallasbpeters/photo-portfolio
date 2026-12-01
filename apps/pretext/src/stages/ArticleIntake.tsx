import Alert01Icon from "@hugeicons-pro/core-stroke-sharp/Alert01Icon";
import { useEffect, useRef, useState } from "react";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { Upload } from "../kit/Upload";
import { Glyph } from "./Glyph";
import type { PaperSource } from "./paperReview";
import { retrieveArticle } from "./retrieveArticle";
import type { Paper } from "./studyData";

export function ArticleIntake({
  paper,
  onSave,
}: {
  paper: Paper;
  onSave: (source: PaperSource) => void;
}) {
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function load(file?: File) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setError("");
    setBusy(file ? "Reading PDF…" : "Looking up full text…");
    try {
      const source = file
        ? {
            text: await (await import("./readArticlePdf")).readArticlePdf(file),
          }
        : await retrieveArticle(
            paper,
            AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)])
          );
      if (controller.signal.aborted) {
        return;
      }
      onSave(source);
      if (!source.text) {
        setError(
          "Pretext found the paper, but no free full text is available. Upload or paste it instead."
        );
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not load the article text."
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setBusy("");
      }
    }
  }
  return (
    <Card
      icon={<Glyph icon={Alert01Icon} />}
      title="Add this paper's full text"
    >
      <div className="full-text__intake">
        <Text variant="small">
          Pretext couldn't find a free copy to read. The paper is probably
          behind a journal paywall, so add the text from your own copy.
        </Text>
        <Upload
          accept=".pdf,application/pdf"
          disabled={Boolean(busy)}
          hint="Use a PDF with selectable text. Scanned pages can't be read yet."
          label="Upload PDF"
          onFilesSelected={(files) => load(files[0])}
          showFileNames={false}
        >
          Upload PDF
        </Upload>
        {pasting ? (
          <>
            <Textarea
              label="Article text"
              onValueChange={setText}
              rows={7}
              showLabel
              value={text}
            />
            <div className="full-text__actions">
              <Button
                disabled={!text.trim() || Boolean(busy)}
                onClick={() => onSave({ text: text.trim() })}
              >
                Save full text
              </Button>
              <Button onClick={() => setPasting(false)} variant="ghost">
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <Button
            disabled={Boolean(busy)}
            onClick={() => setPasting(true)}
            variant="ghost"
          >
            Paste article text
          </Button>
        )}
        {Boolean(busy) && (
          <Text role="status" variant="small">
            {busy}
          </Text>
        )}
        {Boolean(error) && (
          <Text role="alert" variant="small">
            {error}
          </Text>
        )}
        <div className="full-text__actions">
          <Button
            disabled={Boolean(busy)}
            onClick={() => load()}
            variant="no-border-text"
          >
            Try the automatic lookup again
          </Button>
          <Text variant="small">Worth it only if the connection dropped.</Text>
        </div>
      </div>
    </Card>
  );
}
