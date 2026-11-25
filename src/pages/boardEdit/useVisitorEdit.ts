import { useEffect, useState } from "react";
import { boardHistoryApi } from "../../services/boardHistory";

/** Whether this published board takes visitor edits, and the panel's state. */
export const useVisitorEdit = (slug: string | undefined) => {
  const [editable, setEditable] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!slug) {
      return;
    }
    let alive = true;
    void boardHistoryApi.editable(slug).then((yes) => {
      if (alive) {
        setEditable(yes);
      }
    });
    return () => {
      alive = false;
    };
  }, [slug]);
  return {
    close: () => setOpen(false),
    editable,
    open: editable && open,
    toggle: () => setOpen((was) => !was),
  };
};
