/**
 * Whether a press should pick something up, sweep a box or draw.
 *
 * The primary button only — and not with Control held. On a Mac, Control-click
 * is the right-click: the browser reports it as button 0 and then fires
 * `contextmenu`. Read as a left press it began a selection sweep, the menu then
 * swallowed the release, and the sweep never ended — it followed the pointer
 * and selected the whole board.
 *
 * Control means nothing else on the canvas (Command adds to a selection), so
 * refusing it here costs no gesture.
 */
export const isPrimaryPress = (e: {
  button: number;
  ctrlKey: boolean;
}): boolean => e.button === 0 && !e.ctrlKey;
