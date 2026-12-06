/**
 * The window's right-click menu.
 *
 * Electron draws none of its own, so a misspelled word had no suggestions
 * and no "Learn Spelling". This gives the menu a browser gives: spelling
 * fixes for the word under the pointer, learn it, then cut, copy and paste.
 *
 * On macOS the spell check is the system's, so "Learn Spelling" here adds
 * the word to the same dictionary every other Mac app reads.
 *
 * A page that draws its own menu (the board canvas does) cancels the
 * browser's, and then this never runs.
 */
import { Menu } from "electron";

/** The spelling part: suggestions, learn, then a line. Empty when spelled right. */
const spellingItems = (contents, params) => {
  const word = params.misspelledWord;
  if (!word) {
    return [];
  }
  const fixes = params.dictionarySuggestions.slice(0, 6).map((fix) => ({
    click: () => contents.replaceMisspelling(fix),
    label: fix,
  }));
  return [
    ...(fixes.length > 0
      ? fixes
      : [{ enabled: false, label: "No suggestions" }]),
    { type: "separator" },
    {
      click: () => contents.session.addWordToSpellCheckerDictionary(word),
      label: "Learn Spelling",
    },
    { type: "separator" },
  ];
};

/** Cut, copy and paste, offered only where they can do something. */
const editItems = (params) => {
  const { editFlags, isEditable, selectionText } = params;
  const items = [];
  if (isEditable) {
    items.push({ enabled: editFlags.canCut, role: "cut" });
  }
  if (selectionText || isEditable) {
    items.push({ enabled: editFlags.canCopy, role: "copy" });
  }
  if (isEditable) {
    items.push(
      { enabled: editFlags.canPaste, role: "paste" },
      { type: "separator" },
      { enabled: editFlags.canSelectAll, role: "selectAll" }
    );
  }
  return items;
};

/** Gives the window's page the right-click menu above. */
export const registerContextMenu = (win) => {
  win.webContents.on("context-menu", (_event, params) => {
    const items = [
      ...spellingItems(win.webContents, params),
      ...editItems(params),
    ];
    if (items.length === 0) {
      return;
    }
    Menu.buildFromTemplate(items).popup({ window: win });
  });
};
