/** Opens the page builder from the frame editor's top bar. */
export function PageBuilderButton({
  empty,
  onOpen,
}: {
  empty: boolean;
  onOpen?: () => void;
}) {
  if (!onOpen) {
    return null;
  }
  // A designed frame keeps its design: the page starts in a new frame beside
  // it (useFrameDesign), since a page frame opens only in the page builder.
  return (
    <button
      className="creative__button"
      onClick={onOpen}
      title={
        empty
          ? "Design this frame as a live web page"
          : "Start a web page in a new frame beside this one, at its size"
      }
      type="button"
    >
      Page builder
    </button>
  );
}
