import { STAGE_FRONT_CARD } from "../../../config/cmsSections.js";
import type { FramerValue } from "../../../config/framerComponent.js";
import { editableControls } from "../../../config/framerComponent.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import { linksToContent } from "../../../config/stageHeader.js";
import { StageCardCmsContext } from "./cms/StageCardCms";
import { ControlField, FoldGroups } from "./FramerControlField";
import { FramerBrandContext } from "./FramerImageField";
import { PageSection } from "./PageSection";
import { CardWidth } from "./stageCardWidth";
import { stageControls } from "./stageControls";
import type { usePageCanvas } from "./usePageCanvas";
import {
  intoStageCard,
  stageCardWords,
  useWriteForPage,
} from "./useWriteForPage";
import { WriteForPage } from "./WriteForPage";

/**
 * The Stage header's settings (stageHeader.ts): every one the Stage Menu
 * declares (src/vendor/stageMenu/controls.js), as a field.
 */
export function StageHeaderFields({
  change,
  editor,
  section,
  sections,
}: {
  change: (patch: Partial<PageContentSection>) => void;
  editor: ReturnType<typeof usePageCanvas>;
  section: PageContentSection;
  /** The page's sections: the menu's links can point at its Content ones. */
  sections: PageContentSection[];
}) {
  const props = section.stage ?? {};
  const writer = useWriteForPage(editor);
  const fields = editableControls(stageControls());
  const set = (name: string, value: FramerValue) =>
    change({ stage: { ...props, [name]: value } });
  const content = sections.filter((s) => s.placement === "section");
  const linkButton =
    content.length > 0 ? (
      <button
        className="page-builder__button"
        onClick={() => change({ stage: linksToContent(props, sections) })}
        type="button"
      >
        Point the menu's links at the {content.length} Content sections
      </button>
    ) : null;
  const field = (name: string, control: (typeof fields)[number][1]) => (
    // The opening card's fields can each come from the CMS item the
    // header shows (StageCardCms.tsx).
    <StageCardCmsContext.Provider
      key={name}
      value={name === STAGE_FRONT_CARD ? { editor, section } : null}
    >
      <ControlField
        control={control}
        name={name}
        onChange={(value) => set(name, value)}
        value={props[name]}
      />
    </StageCardCmsContext.Provider>
  );
  return (
    <FramerBrandContext.Provider value={editor.doc ?? null}>
      {/* A card's font Align in Phone or Tablet view is that width's own. */}
      <CardWidth.Provider value={editor.breakpoint}>
        {/* Its opening card's words, written for the page around it. */}
        <WriteForPage
          busy={writer.busy}
          onWrite={(note) => {
            const at = sections.findIndex((s) => s.id === section.id);
            void writer.write(
              stageCardWords(section),
              {
                after: sections.slice(at + 1),
                before: sections.slice(0, at),
              },
              intoStageCard(section.id),
              "Stage header: the page's opening card (its title, words and button)",
              note
            );
          }}
        />
        <FoldGroups.Provider value>
          {fields
            .filter(([, control]) => control.type !== "cardslot")
            .map(([name, control]) => field(name, control))}
          {/* The menu's own four slots, together and folded: rarely used. */}
          <PageSection open={false} title="Menu slots">
            <p className="page-builder__hint">
              The panel slots show inside the open menu: open it with ☰ on the
              page, or in Preview, to see what they hold.
            </p>
            {fields
              .filter(([, control]) => control.type === "cardslot")
              .map(([name, control]) => field(name, control))}
          </PageSection>
        </FoldGroups.Provider>
        {/* Rarely needed, so last: the menu's links set from the page. */}
        {linkButton}
      </CardWidth.Provider>
    </FramerBrandContext.Provider>
  );
}
