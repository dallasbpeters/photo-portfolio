import FileValidationIcon from "@hugeicons-pro/core-stroke-sharp/FileValidationIcon";
import Link01Icon from "@hugeicons-pro/core-stroke-sharp/Link01Icon";
import StarIcon from "@hugeicons-pro/core-stroke-sharp/StarIcon";
import { useEffect, useState } from "react";
import { Button } from "../kit/Button";
import { ButtonGroup, ButtonGroupItem } from "../kit/ButtonGroup";
import { ListItem } from "../kit/ListItem";
import { Panel } from "../kit/Panel";
import { Tabs } from "../kit/Tabs";
import { Tag } from "../kit/Tag";
import { Text } from "../kit/Text";
import { AddReviewPaper } from "./AddReviewPaper";
import { Glyph } from "./Glyph";
import { PaperFavourite } from "./PaperFavourite";
import { PaperListSkeleton, usePapersLoading } from "./PaperSkeleton";
import { hasArticleText, paperOrigin } from "./paperReview";
import {
  approvedFindings,
  fullTextReviewStatus,
  reviewPapers,
  type StudyState,
  type UpdateStudy,
} from "./useStudy";

export interface ReviewItem {
  id: string;
  tab: "papers" | "findings";
}

/** Status words for the filter line, after "Showing papers that are". */
const STATUS_WORDS: Record<string, string> = {
  "needs-attention": "flagged for attention",
  "needs-full-text": "still missing their full text",
  "ready-to-review": "ready to review",
  reviewed: "reviewed",
};

/** The Review Progress counts narrow this list when clicked. */
export const PAPER_STATUS_EVENT = "pretext:paper-status";

function usePaperStatusFilter() {
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => {
    const onStatus = (event: Event) =>
      setValue((event as CustomEvent<string>).detail);
    window.addEventListener(PAPER_STATUS_EVENT, onStatus);
    return () => window.removeEventListener(PAPER_STATUS_EVENT, onStatus);
  }, []);
  return { clear: () => setValue(null), value };
}

export function FullTextLibrary({
  state,
  update,
  item,
  onItem,
  open,
  onOpenChange,
}: {
  state: StudyState;
  update: UpdateStudy;
  item: ReviewItem;
  onItem: (item: ReviewItem) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [fullText, setFullText] = useState(false);
  const [linked, setLinked] = useState(false);
  const [favourites, setFavourites] = useState(false);
  const status = usePaperStatusFilter();
  const loading = usePapersLoading();
  const papers = reviewPapers(state);
  const findings = approvedFindings(state);
  const visible = papers.filter(
    (p) =>
      (!fullText || hasArticleText(p, state)) &&
      (!linked || state.links.some((link) => link.paperId === p.id)) &&
      (!favourites || state.favouritePapers.includes(p.id)) &&
      (!status.value || fullTextReviewStatus(state, p) === status.value)
  );
  const selectedPaper = papers.find((p) => p.id === item.id) ?? papers[0];
  const selectedFinding = findings.find((f) => f.id === item.id) ?? findings[0];
  const currentId =
    item.tab === "findings" ? selectedFinding?.id : selectedPaper?.id;
  // Keep the open item in view when the reader's arrows change it.
  useEffect(() => {
    if (currentId) {
      document
        .querySelector('.full-text__items li[aria-current="true"]')
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [currentId]);
  return (
    <Panel
      className="study-panel study-panel--left"
      onOpenChange={onOpenChange}
      open={open}
      title="Full Text Review"
      toggleSide="right"
    >
      <Tabs
        aria-label="Review library"
        onValueChange={(value) =>
          onItem({ id: "", tab: value === "findings" ? "findings" : "papers" })
        }
        tabs={[
          {
            label: `Papers (${papers.length})`,
            panel: (
              <div className="full-text__library">
                <AddReviewPaper
                  onAdded={(id) => {
                    setFullText(false);
                    setLinked(false);
                    setFavourites(false);
                    onItem({ id, tab: "papers" });
                  }}
                  state={state}
                  update={update}
                />
                {papers.length ? (
                  <ButtonGroup
                    className="full-text__filters"
                    label="Filter papers"
                  >
                    {[
                      {
                        icon: FileValidationIcon,
                        label: "Full text",
                        pressed: fullText,
                        setPressed: setFullText,
                      },
                      {
                        icon: Link01Icon,
                        label: "Linked",
                        pressed: linked,
                        setPressed: setLinked,
                      },
                      {
                        icon: StarIcon,
                        label: "Favourites",
                        pressed: favourites,
                        setPressed: setFavourites,
                      },
                    ].map(({ label, icon, pressed, setPressed }) => (
                      <ButtonGroupItem
                        aria-pressed={pressed}
                        icon={<Glyph icon={icon} />}
                        key={label}
                        onClick={() => setPressed((previous) => !previous)}
                      >
                        {label}
                      </ButtonGroupItem>
                    ))}
                  </ButtonGroup>
                ) : null}
                {status.value ? (
                  <Text className="full-text__status-filter" variant="small">
                    Showing papers that are {STATUS_WORDS[status.value]}.{" "}
                    <Button onClick={status.clear} variant="no-border-text">
                      Show all papers
                    </Button>
                  </Text>
                ) : null}
                {loading ? <PaperListSkeleton /> : null}
                {!loading && visible.length ? (
                  <ul className="full-text__items">
                    {visible.map((p) => (
                      <li
                        aria-current={selectedPaper?.id === p.id || undefined}
                        className="full-text__paper"
                        key={p.id}
                      >
                        <ListItem
                          icon={null}
                          label={p.title}
                          onSelect={() => onItem({ id: p.id, tab: "papers" })}
                        >
                          {[
                            p.manual
                              ? ""
                              : [p.authors, p.journal, p.year]
                                  .filter(Boolean)
                                  .join(" · "),
                            paperOrigin(p, state.paperSources[p.id]).label,
                          ]
                            .filter(Boolean)
                            .join(" — ")}
                        </ListItem>
                        <PaperFavourite
                          label={`Favourite ${p.title}`}
                          paperId={p.id}
                          pressed={state.favouritePapers.includes(p.id)}
                          update={update}
                        />
                        <Tag variant={fullTextReviewStatus(state, p)} />
                      </li>
                    ))}
                  </ul>
                ) : null}
                {loading || visible.length ? null : (
                  <Text className="full-text__library-empty" variant="small">
                    {papers.length
                      ? "No papers match these filters."
                      : "No papers yet. Find and shortlist papers in Evidence Screening and they appear here."}
                  </Text>
                )}
              </div>
            ),
            value: "papers",
          },
          {
            label: `Findings (${findings.length})`,
            panel: (
              <div className="full-text__library">
                {findings.length ? (
                  <ul className="full-text__items">
                    {findings.map((f) => (
                      <li
                        aria-current={selectedFinding?.id === f.id || undefined}
                        key={f.id}
                      >
                        <ListItem
                          icon={null}
                          label={f.label}
                          onSelect={() => onItem({ id: f.id, tab: "findings" })}
                        >
                          Linked passages:{" "}
                          {
                            state.links.filter(
                              (link) => link.findingId === f.id
                            ).length
                          }
                        </ListItem>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Text variant="small">No approved findings yet.</Text>
                )}
              </div>
            ),
            value: "findings",
          },
        ]}
        value={item.tab}
      />
    </Panel>
  );
}
