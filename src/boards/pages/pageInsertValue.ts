import {
  framerModuleUrl,
  framerName,
} from "../../../config/framerComponent.js";
import {
  ALL_SHADERS,
  newLayerId,
  newShaderConfig,
} from "../shaders/shaderConfig";
import { FRAMER_INSERT } from "./PageFramerFields";
import { KIT_SHADER, STOCK_SHADER } from "./PageInsertPanel";
import type { LibraryPlacement } from "./pageLibraryDrag";
import { insertSection } from "./sectionInsert";
import type { usePageCanvas } from "./usePageCanvas";

/** Adds a tile's layer: a kit or stock shader, or a plain kind. */
export const insertValue = (
  editor: ReturnType<typeof usePageCanvas>,
  value: string,
  placement?: LibraryPlacement,
  onSection?: (id: string) => void
) => {
  if (insertSection(editor, value, onSection)) {
    return;
  }
  const { add, doc } = editor;
  if (value.startsWith(KIT_SHADER)) {
    const saved = doc?.shaders.find(
      (shader) => shader.id === value.slice(KIT_SHADER.length)
    );
    if (saved) {
      add("shader", saved, placement);
    }
    return;
  }
  if (value.startsWith(STOCK_SHADER)) {
    const name = value.slice(STOCK_SHADER.length);
    if (ALL_SHADERS.some((shader) => shader.name === name)) {
      add(
        "shader",
        { id: newLayerId(), name, ...newShaderConfig(name) },
        placement
      );
    }
    return;
  }
  if (value.startsWith(FRAMER_INSERT)) {
    const url = framerModuleUrl(value.slice(FRAMER_INSERT.length));
    if (url) {
      const name = framerName(url);
      add("framer", undefined, placement, {
        canvasSize: { height: 240, width: 360 },
        framer: { name, props: {}, url },
        text: name,
      });
    }
    return;
  }
  add(value, undefined, placement);
};
