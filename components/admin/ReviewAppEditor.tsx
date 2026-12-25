import { Plus, X } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import {
  ReviewAppFrame,
  ReviewAppLink,
} from "../../app/spa-pages/ReviewAppPreview";
import {
  cleanAppUrl,
  REVIEW_APP_HEIGHTS,
  type ReviewApp,
  type ReviewAppChoice,
  reviewAppChoices,
} from "../../config/reviewApp";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { EditorBlock } from "./EditorBlock";
import "./ReviewAppEditor.css";

/** How long the address rests before the preview loads it. */
const PREVIEW_DELAY_MS = 600;

const AUTO_HEIGHT = "auto";
const HEIGHT_ITEMS = [
  { label: "Fit the window", value: AUTO_HEIGHT },
  ...REVIEW_APP_HEIGHTS.map((h) => ({ label: `${h} px`, value: String(h) })),
];

/** The address once typing has rested on one that can be framed. */
const useSettledUrl = (url: string): string | null => {
  const [settled, setSettled] = useState(() => cleanAppUrl(url));
  useEffect(() => {
    const timer = setTimeout(
      () => setSettled(cleanAppUrl(url)),
      PREVIEW_DELAY_MS
    );
    return () => clearTimeout(timer);
  }, [url]);
  return settled;
};

const OTHER_SITE = "other";

/** Pick a site the review already knows, or type any other address. */
function SiteSelect({
  app,
  choices,
  id,
  onChange,
}: {
  app: ReviewApp;
  choices: ReviewAppChoice[];
  id: string;
  onChange: (app: ReviewApp) => void;
}) {
  const current = cleanAppUrl(app.url);
  const picked = choices.find((choice) => choice.url === current);
  const items = [
    ...choices.map((choice) => ({ label: choice.label, value: choice.url })),
    { label: "Other address…", value: OTHER_SITE },
  ];
  return (
    <div className="review-app-editor__field review-app-editor__field--wide">
      <Label htmlFor={`${id}-site`}>Site</Label>
      <Select
        items={items}
        onValueChange={(value) => {
          const choice = choices.find((c) => c.url === value);
          if (choice) {
            onChange({
              ...app,
              title: app.title ?? choice.title,
              url: choice.url,
            });
          } else if (value === OTHER_SITE && picked) {
            onChange({ ...app, url: "" });
          }
        }}
        value={picked ? picked.url : OTHER_SITE}
      >
        <SelectTrigger id={`${id}-site`} size="lg">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function AppFields({
  app,
  choices,
  onChange,
}: {
  app: ReviewApp;
  choices: ReviewAppChoice[];
  onChange: (app: ReviewApp) => void;
}) {
  const id = useId();
  const settled = useSettledUrl(app.url);
  const invalid = app.url.trim() !== "" && cleanAppUrl(app.url) === null;
  return (
    <div className="review-app-editor">
      <div className="review-app-editor__fields">
        <SiteSelect app={app} choices={choices} id={id} onChange={onChange} />
        <div className="review-app-editor__field review-app-editor__field--wide">
          <Label htmlFor={`${id}-url`}>App address</Label>
          <Input
            aria-describedby={`${id}-url-hint`}
            aria-invalid={invalid || undefined}
            face="mono"
            id={`${id}-url`}
            inputMode="url"
            onChange={(e) => onChange({ ...app, url: e.target.value })}
            placeholder="https://your-demo.vercel.app"
            size="lg"
            type="url"
            value={app.url}
          />
          <p className="review-app-editor__hint" id={`${id}-url-hint`}>
            {invalid
              ? "Use an https address (or http://localhost while developing)."
              : "Shown live on the review page, under the opening."}
          </p>
        </div>
        <div className="review-app-editor__field">
          <Label htmlFor={`${id}-title`}>Title (optional)</Label>
          <Input
            id={`${id}-title`}
            onChange={(e) => {
              const title = e.target.value;
              onChange({ ...app, title: title || undefined });
            }}
            placeholder="Interactive app"
            size="lg"
            value={app.title ?? ""}
          />
        </div>
        <div className="review-app-editor__field">
          <Label htmlFor={`${id}-height`}>Height</Label>
          <Select
            items={HEIGHT_ITEMS}
            onValueChange={(value) => {
              if (value === null) {
                return;
              }
              const height = REVIEW_APP_HEIGHTS.find(
                (h) => String(h) === value
              );
              onChange({ ...app, height });
            }}
            value={app.height ? String(app.height) : AUTO_HEIGHT}
          >
            <SelectTrigger id={`${id}-height`} size="lg">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HEIGHT_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {settled ? (
        <div className="review-app-editor__preview">
          <div className="review-app-editor__preview-head">
            <span className="review-app-editor__preview-label">
              Live preview
            </span>
            <ReviewAppLink url={settled} />
          </div>
          <ReviewAppFrame app={{ ...app, url: settled }} />
        </div>
      ) : (
        <p className="review-app-editor__hint">
          The preview appears once the address is complete.
        </p>
      )}
    </div>
  );
}

/**
 * A live app framed on the review (config/reviewApp.ts): its address, a
 * title, a height, and the app itself running underneath while it is set.
 */
export function ReviewAppEditor({
  app,
  collapsed,
  onChange,
  onToggle,
  sourceUrls,
}: {
  app: ReviewApp | undefined;
  collapsed: boolean;
  onChange: (app: ReviewApp | undefined) => void;
  onToggle: () => void;
  /** Where the review's screens were captured: offered as sites to embed. */
  sourceUrls: readonly string[];
}) {
  const choices = useMemo(() => reviewAppChoices(sourceUrls), [sourceUrls]);
  return (
    <EditorBlock
      actions={
        app ? (
          <Button
            aria-label="Remove interactive app"
            onClick={() => onChange(undefined)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <X size={14} />
          </Button>
        ) : null
      }
      collapsed={collapsed}
      onToggle={onToggle}
      title="Interactive app"
    >
      {app ? (
        <AppFields app={app} choices={choices} onChange={onChange} />
      ) : (
        <Button
          onClick={() => {
            // Start on the first site the review knows, ready to preview.
            const [first] = choices;
            onChange(
              first ? { title: first.title, url: first.url } : { url: "" }
            );
          }}
          type="button"
          variant="ghost"
        >
          <Plus size={14} /> Add an interactive app
        </Button>
      )}
    </EditorBlock>
  );
}
