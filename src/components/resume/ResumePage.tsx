import "./ResumePage.css";
import { HugeiconsIcon } from "@hugeicons/react";
import Download04Icon from "@hugeicons-pro/core-stroke-standard/Download04Icon";
import { useMemo } from "react";
import { cleanResume } from "../../../config/resumePage";
import { RESUME_THEME_IDS } from "../../../config/resumeThemes";
import { Button } from "../ui/button";
import { ResumePreview } from "./ResumePreview";
import { useResumePrint } from "./ResumePrint";

/** A published resume: the sheet, fitted to the window, and its PDF. */
export function ResumePage({ resume }: { resume: unknown }) {
  const doc = useMemo(() => cleanResume(resume, RESUME_THEME_IDS), [resume]);
  const { copy, print, printing } = useResumePrint(doc);
  return (
    <div className="resume-page">
      <div className="resume-page__bar">
        <Button
          disabled={printing}
          onClick={print}
          size="xs"
          type="button"
          variant="outline"
        >
          <HugeiconsIcon icon={Download04Icon} size={14} />
          Download PDF
        </Button>
      </div>
      <ResumePreview doc={doc} variant="public" />
      {copy}
    </div>
  );
}
