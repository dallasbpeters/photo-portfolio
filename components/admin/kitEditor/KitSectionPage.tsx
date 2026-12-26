"use client";

import { EditorBlock, useCollapsedBlocks } from "../EditorBlock";
import { useKitEditor } from "./KitEditorContext";
import { kitSectionBySlug } from "./kitSections";

/** One page of a kit: its parts, each in a block that folds. */
export function KitSectionPage({ slug }: { slug: string }) {
  const editor = useKitEditor();
  const collapse = useCollapsedBlocks(`brand-kit-folded:${editor.kit.id}`);
  const section = kitSectionBySlug(slug);
  if (!section) {
    return null;
  }
  return (
    <div className="brand-kit stack stack--mid">
      <h1 className="kit-editor__title">{section.title}</h1>
      {section.blocks.map((one) => (
        <EditorBlock
          collapsed={collapse.isCollapsed(one.id)}
          key={one.id}
          onToggle={() => collapse.toggle(one.id)}
          title={one.title}
        >
          {one.render(editor)}
        </EditorBlock>
      ))}
    </div>
  );
}
