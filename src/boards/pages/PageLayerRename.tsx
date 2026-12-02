import { type RefObject, useRef, useState } from "react";
import { LAYER_NAME_MAX } from "../../../config/conceptKinds.js";

/**
 * The field a layer's name becomes on a double-click in the Layers panel.
 * Enter or leaving it keeps the name, Escape drops the edit, and a blank
 * name goes back to the layer's text.
 */
export function PageLayerRename({
  name,
  onDone,
}: {
  name: string;
  onDone: (name: string | null) => void;
}) {
  const [value, setValue] = useState(name);
  // Escape has answered: a blur as the field goes away must not save.
  const done: RefObject<boolean> = useRef(false);
  const finish = (next: string | null) => {
    if (!done.current) {
      done.current = true;
      onDone(next);
    }
  };
  return (
    <input
      aria-label="Layer name"
      autoFocus
      className="page-builder__layer page-builder__layer-rename"
      maxLength={LAYER_NAME_MAX}
      onBlur={() => finish(value)}
      onChange={(event) => setValue(event.target.value)}
      onFocus={(event) => event.currentTarget.select()}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          // Kept from the builder, which would close on it.
          event.preventDefault();
          finish(null);
        }
      }}
      value={value}
    />
  );
}
