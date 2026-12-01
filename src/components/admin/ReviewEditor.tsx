import { ChevronsDownUp, ChevronsUpDown, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ReviewDoc, ReviewScreen } from "../../../config/review.js";
import { MAX_REVIEW_CONCEPTS } from "../../../config/reviewConcept.js";
import { hasAudit } from "../../../config/reviewRedo.js";
import { mergeScreens, reviewScreens } from "../../boards/review/publishReview";
import { useBrandKits } from "../../hooks/useBrandKits";
import { downloadReviewPdf } from "../../pages/pagePdf";
import { boardsApi } from "../../services/portfolioService";
import { type ReviewRecord, reviewsApi } from "../../services/reviewService";
import { useSiteSettings } from "../../theme/SiteSettingsProvider";
import { reviewAccentStyle } from "../review/ReviewMarkup";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { blankScreen, CopyScreensDialog } from "./CopyScreensDialog";
import { EditorBlock, useCollapsedBlocks } from "./EditorBlock";
import { EditorShell } from "./EditorShell";
import { KitStyleSyncProvider } from "./kitStyleSync";
import { ReviewAppEditor } from "./ReviewAppEditor";
import { ReviewBriefEditor } from "./ReviewBriefEditor";
import { ReviewClientPanel } from "./ReviewClientPanel";
import { ReviewEditorActions, type SaveState } from "./ReviewEditorActions";
import { ReviewEditorPanel } from "./ReviewEditorPanel";
import { ReviewEditorScreen } from "./ReviewEditorScreen";
import { ReviewFeedbackPanel, useFeedbackJump } from "./ReviewFeedbackPanel";
import { ReviewFindReplace, useReviewReplace } from "./ReviewFindReplace";
import { ReviewMergeEditor } from "./ReviewMergeEditor";
import type { DesignedPageSelection } from "./ReviewPageDesignPicker";
import { ReviewPriorityFixesEditor } from "./ReviewPriorityFixesEditor";
import { ReviewRichText } from "./ReviewRichText";
import { ReviewSectionsEditor } from "./ReviewSectionsEditor";
import { ReviewSendPanel } from "./ReviewSendPanel";
import {
  AUTOSAVE_MS,
  autosaveFields,
  sameReviewContent,
  screenStats,
} from "./reviewPerformance";
import { SortableList } from "./SortableList";
import { AUDIT_LABELS, useReviewAudit } from "./useReviewAudit";
import { useWritesInOrder } from "./useWritesInOrder";

const fieldsetTitleClass =
  "text-micro-sm uppercase tracking-micro-widest text-white/70";

/**
 * The review editor: a side panel on the left with everything that is not
 * content (saving, settings, the audit, client access, sending), and beside
 * it the content in the order the page shows it — the opening, the sections,
 * the screens, the closing — each folding away, sections and screens dragged
 * into a new order by their handles.
 */
export function ReviewEditor({
  review,
  onClose,
  onSaved,
}: {
  review: ReviewRecord;
  onClose: () => void;
  onSaved: (saved: ReviewRecord) => Promise<void>;
}) {
  const [draft, setDraft] = useState<ReviewRecord>(review);
  const { kits } = useBrandKits();
  const brandDoc: BrandKitDoc | null =
    kits.find((kit) => kit.id === draft.brandKitId)?.resolvedDoc ?? null;
  // Markup and pins are drawn in the site accent, as the client will see them.
  const { settings } = useSiteSettings();
  const [isSaving, setIsSaving] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isSyncingPages, setIsSyncingPages] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  // What the server last confirmed, and the draft as it is right now, for
  // the timers and the unmount flush, which outlive the render they start in.
  const savedSnapshot = useRef(review);
  const latest = useRef(draft);
  latest.current = draft;
  const {
    agentStatus,
    auditKey,
    captureGaps,
    phase,
    redoAudit,
    runAudit,
    runFlowReview,
    runLoginAudit,
    stopCapture,
  } = useReviewAudit({ latest, setDraft });
  const { replaceText, textKey } = useReviewReplace(latest, setDraft);

  const setDoc = useCallback(
    (patch: Partial<ReviewDoc>) =>
      setDraft((d) => ({ ...d, doc: { ...d.doc, ...patch } })),
    []
  );

  // Saves go one at a time, so an older draft never lands on a newer one.
  const inOrder = useWritesInOrder();

  /*
   * The draft saves itself a moment after each change, so a capture, a pin
   * or a mark is never only in this tab — and Preview, which opens the saved
   * review, shows what is on screen here.
   */
  const autosave = useCallback(
    () =>
      inOrder(async () => {
        // Read when its turn comes, not when it was asked for: a save that
        // waited behind another sends the draft as it stands by then.
        const { current } = latest;
        if (sameReviewContent(current, savedSnapshot.current)) {
          return;
        }
        setSaveState("saving");
        try {
          await reviewsApi.update(review.slug, autosaveFields(current));
          savedSnapshot.current = current;
          setSaveState(
            sameReviewContent(latest.current, current) ? "saved" : "unsaved"
          );
        } catch {
          setSaveState("failed");
        }
      }),
    [inOrder, review.slug]
  );

  useEffect(() => {
    if (sameReviewContent(draft, savedSnapshot.current)) {
      return;
    }
    setSaveState("unsaved");
    const timer = window.setTimeout(() => void autosave(), AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [autosave, draft]);

  // Closing the editor mid-pause still keeps the last change.
  useEffect(
    () => () => {
      inOrder(async () => {
        if (!sameReviewContent(latest.current, savedSnapshot.current)) {
          await reviewsApi.update(review.slug, autosaveFields(latest.current));
        }
      }).catch(() => undefined);
    },
    [inOrder, review.slug]
  );

  const save = (
    overrides: Partial<ReviewRecord> = {}
  ): Promise<ReviewRecord | null> => {
    setIsSaving(true);
    // Behind any autosave still in flight, which would otherwise land after
    // this and put the older draft back.
    return inOrder(async () => {
      try {
        const next = { ...latest.current, ...overrides };
        const saved = await reviewsApi.update(review.slug, {
          brandKitId: next.brandKitId,
          clientEmail: next.clientEmail,
          clientName: next.clientName,
          doc: next.doc,
          slug: next.slug,
          status: next.status,
          title: next.title,
        });
        setDraft(saved);
        savedSnapshot.current = saved;
        setSaveState("saved");
        await onSaved(saved);
        toast.success(
          saved.status === "published" ? "Published" : "Saved as draft"
        );
        return saved;
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not save review"
        );
        return null;
      } finally {
        setIsSaving(false);
      }
    });
  };

  // The server prints the saved page, so save first: the PDF is then exactly
  // what is on screen here, draft or published.
  const printPdf = async () => {
    setIsPrinting(true);
    try {
      const saved = await save();
      if (saved) {
        await downloadReviewPdf(saved.slug);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not make the PDF"
      );
    } finally {
      setIsPrinting(false);
    }
  };

  // Applied to the screen as it is when the change lands, not as it was when
  // the change began: a capture returns long after it was asked for.
  const updateScreen = useCallback(
    (id: string, update: (prev: ReviewScreen) => ReviewScreen) =>
      setDraft((d) => ({
        ...d,
        doc: {
          ...d.doc,
          screens: d.doc.screens.map((s) => (s.id === id ? update(s) : s)),
        },
      })),
    []
  );

  const removeScreen = useCallback(
    (id: string) =>
      setDraft((d) => ({
        ...d,
        doc: { ...d.doc, screens: d.doc.screens.filter((s) => s.id !== id) },
      })),
    []
  );

  // Preview opens the saved review, so anything not yet saved goes first.
  const openPreview = async () => {
    const pending =
      !sameReviewContent(draft, savedSnapshot.current) ||
      draft.slug !== review.slug;
    const saved = pending ? await save() : draft;
    if (saved) {
      window.open(`/review/${saved.slug}`, "_blank", "noopener");
    }
  };

  // The number the first pin on each screen carries, so numbering runs on
  // across screens the way the page shows it.
  const sectionConceptCount = draft.doc.sections.reduce(
    (sum, section) =>
      sum +
      (section.recommendations ?? []).reduce(
        (recommendationSum, recommendation) =>
          recommendationSum + (recommendation.concepts?.length ?? 0),
        0
      ),
    0
  );
  const { stats, totalConcepts } = useMemo(
    () =>
      screenStats(
        draft.doc.screens,
        draft.doc.concepts.length + sectionConceptCount
      ),
    [draft.doc.screens, draft.doc.concepts.length, sectionConceptCount]
  );

  const collapse = useCollapsedBlocks(`review-editor-folded:${review.id}`);
  const { focus, jump } = useFeedbackJump(collapse.open);
  const blockIds = [
    "brief",
    "opening",
    "app",
    ...draft.doc.sections.map((x) => x.id),
    ...draft.doc.screens.map((x) => x.id),
    "closing",
  ];
  const allFolded = blockIds.every((id) => collapse.isCollapsed(id));
  // Where the screens were captured: offered as sites the review can embed.
  const appSourceUrls = useMemo(
    () => draft.doc.screens.map((s) => s.sourceUrl).filter(Boolean),
    [draft.doc.screens]
  );

  const addScreens = (screens: ReviewScreen[]) =>
    setDoc({ screens: [...draft.doc.screens, ...screens] });

  // Stable, so typing in one screen leaves every other (memoised) screen be.
  const addDesignedScreen = useCallback(
    ({ board, frame, page }: DesignedPageSelection) => {
      setDraft((current) => {
        const was = current.doc.screens.find((s) => s.id === frame.id);
        const pageScreen: ReviewScreen = {
          id: frame.id,
          image: null,
          marks: was?.marks ?? [],
          note: was?.note ?? "",
          pageDesign: page,
          pins: was?.pins ?? [],
          sourceUrl: "",
          title: frame.body || "Page",
          viewport: page.width <= 480 ? "mobile" : "desktop",
        };
        const screens = was
          ? current.doc.screens.map((s) => (s.id === frame.id ? pageScreen : s))
          : [...current.doc.screens, pageScreen];
        const boardId = current.doc.boardId ?? board.id;
        return { ...current, doc: { ...current.doc, boardId, screens } };
      });
      toast.success("Designed screen added to the review.");
    },
    []
  );

  const syncPageDesigns = async () => {
    const { boardId } = draft.doc;
    if (!boardId) {
      return;
    }
    setIsSyncingPages(true);
    try {
      const board = await boardsApi.get(boardId);
      const pages = reviewScreens(board.items ?? [], draft.doc.screens).filter(
        (screen) => screen.pageDesign
      );
      if (pages.length === 0) {
        toast.error("No designed pages found on the linked board.");
        return;
      }
      setDoc({ screens: mergeScreens(draft.doc.screens, pages) });
      toast.success(
        `${pages.length} ${pages.length === 1 ? "page" : "pages"} added to the review.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not sync page designs"
      );
    } finally {
      setIsSyncingPages(false);
    }
  };

  const reorderScreens = (ids: string[]) =>
    setDraft((d) => ({
      ...d,
      doc: {
        ...d.doc,
        screens: ids.flatMap(
          (id) => d.doc.screens.find((s) => s.id === id) ?? []
        ),
      },
    }));

  return (
    <KitStyleSyncProvider kitId={draft.brandKitId}>
      <EditorShell
        backLabel="Reviews"
        label="Review settings"
        onBack={onClose}
        panel={
          <ReviewEditorPanel
            actions={
              <ReviewEditorActions
                draft={draft}
                isPrinting={isPrinting}
                isSaving={isSaving}
                latest={latest}
                onLinkBoard={(boardId) => setDoc({ boardId })}
                onPreview={() => void openPreview()}
                onPrint={() => void printPdf()}
                onSave={(overrides) => void save(overrides)}
                saveState={saveState}
              />
            }
            audit={{
              label: AUDIT_LABELS[phase],
              loginLabel:
                phase === "exploring"
                  ? agentStatus || AUDIT_LABELS.exploring
                  : "Capture behind login",
              onAudit: () => void runAudit(),
              onFlow: () => void runFlowReview(),
              onLoginAudit: () => void runLoginAudit(),
              onRedo: hasAudit(draft.doc) ? () => void redoAudit() : undefined,
              onStop: phase === "exploring" ? stopCapture : undefined,
              running: phase !== "idle",
            }}
            clientAccess={
              <ReviewClientPanel
                onChange={(next) => setDraft((d) => ({ ...d, ...next }))}
                review={draft}
              />
            }
            draft={draft}
            findReplace={
              <ReviewFindReplace doc={draft.doc} onReplace={replaceText} />
            }
            send={
              <ReviewSendPanel
                busy={isSaving}
                onChange={(next) => {
                  setDraft((d) => ({ ...d, sent: next.sent }));
                  void onSaved(next);
                }}
                review={draft}
              />
            }
            setDraft={setDraft}
          />
        }
        storageKey="review-editor-panel-open"
        style={reviewAccentStyle(settings.theme)}
      >
        <div className="space-y-8" key={textKey}>
          <div className="flex items-center justify-end">
            <Button
              onClick={() => collapse.setAll(blockIds, !allFolded)}
              type="button"
              variant="ghost"
            >
              {allFolded ? (
                <ChevronsUpDown size={14} />
              ) : (
                <ChevronsDownUp size={14} />
              )}
              {allFolded ? "Expand all" : "Collapse all"}
            </Button>
          </div>

          <EditorBlock
            collapsed={collapse.isCollapsed("feedback")}
            onToggle={() => collapse.toggle("feedback")}
            title={`Client feedback (${draft.feedback.length} comments · ${Object.keys(draft.decisions).length} decisions)`}
          >
            <ReviewFeedbackPanel
              onChange={(next) => setDraft((d) => ({ ...d, ...next }))}
              onJump={jump}
              review={draft}
            />
          </EditorBlock>

          <ReviewBriefEditor
            brief={draft.doc.brief}
            collapsed={collapse.isCollapsed("brief")}
            coverage={draft.doc.briefCoverage}
            gapsLabel={
              phase === "exploring"
                ? agentStatus || AUDIT_LABELS.exploring
                : AUDIT_LABELS[phase]
            }
            onCaptureGaps={() => void captureGaps()}
            onChange={(brief) => setDoc({ brief })}
            onToggle={() => collapse.toggle("brief")}
            running={phase !== "idle"}
          />

          <EditorBlock
            collapsed={collapse.isCollapsed("opening")}
            onToggle={() => collapse.toggle("opening")}
            title="Opening"
          >
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Intro</Label>
                <ReviewRichText
                  field="intro"
                  onChange={setDoc}
                  value={draft.doc.intro}
                />
              </div>
              <div className="space-y-2">
                <Label>Findings</Label>
                <ReviewRichText
                  field="summary"
                  key={auditKey}
                  onChange={setDoc}
                  value={draft.doc.summary}
                />
              </div>
            </div>
          </EditorBlock>

          <ReviewPriorityFixesEditor
            collapse={collapse}
            doc={draft.doc}
            setDraft={setDraft}
          />

          <ReviewAppEditor
            app={draft.doc.app}
            collapsed={collapse.isCollapsed("app")}
            onChange={(app) => setDoc({ app })}
            onToggle={() => collapse.toggle("app")}
            sourceUrls={appSourceUrls}
          />

          <ReviewSectionsEditor
            brandDoc={brandDoc}
            collapse={collapse}
            onChange={(update) =>
              setDraft((d) => ({
                ...d,
                doc: { ...d.doc, sections: update(d.doc.sections) },
              }))
            }
            sections={draft.doc.sections}
            totalConcepts={totalConcepts}
          />

          <ReviewMergeEditor
            boardId={draft.doc.boardId}
            collapsed={collapse.isCollapsed("merge")}
            merge={draft.doc.merge}
            onChange={(update) =>
              setDraft((d) => ({
                ...d,
                doc: { ...d.doc, merge: update(d.doc.merge) },
              }))
            }
            onToggle={() => collapse.toggle("merge")}
            slug={draft.slug}
          />

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className={fieldsetTitleClass}>Screens</h3>
              <div className="flex items-center gap-2">
                {draft.doc.boardId ? (
                  <Button
                    disabled={isSyncingPages}
                    onClick={() => void syncPageDesigns()}
                    type="button"
                    variant="ghost"
                  >
                    {isSyncingPages ? "Syncing pages…" : "Sync page designs"}
                  </Button>
                ) : null}
                <CopyScreensDialog
                  currentSlug={draft.slug}
                  onAdd={addScreens}
                />
                <Button
                  onClick={() => addScreens([blankScreen()])}
                  type="button"
                  variant="ghost"
                >
                  <Plus size={14} /> Add screen
                </Button>
              </div>
            </div>
            <SortableList
              itemLabel={(s) => s.title || "screen"}
              items={draft.doc.screens}
              onReorder={reorderScreens}
            >
              {(screen, { compact, handle }) => (
                <EditorBlock
                  collapsed={compact || collapse.isCollapsed(screen.id)}
                  handle={handle}
                  onToggle={() => collapse.toggle(screen.id)}
                  title={screen.title || "Untitled screen"}
                >
                  <ReviewEditorScreen
                    boardId={draft.doc.boardId}
                    brandDoc={brandDoc}
                    conceptLimit={
                      MAX_REVIEW_CONCEPTS -
                      totalConcepts +
                      (stats.get(screen.id)?.concepts ?? 0)
                    }
                    firstNumber={stats.get(screen.id)?.firstNumber ?? 1}
                    focus={focus?.screenId === screen.id ? focus : null}
                    onAddDesignedScreen={addDesignedScreen}
                    onChange={updateScreen}
                    onRemove={removeScreen}
                    screen={screen}
                    slug={draft.slug}
                  />
                </EditorBlock>
              )}
            </SortableList>
          </section>

          <EditorBlock
            collapsed={collapse.isCollapsed("closing")}
            onToggle={() => collapse.toggle("closing")}
            title="Closing"
          >
            <ReviewRichText
              field="closing"
              onChange={setDoc}
              value={draft.doc.closing}
            />
          </EditorBlock>
        </div>
      </EditorShell>
    </KitStyleSyncProvider>
  );
}
