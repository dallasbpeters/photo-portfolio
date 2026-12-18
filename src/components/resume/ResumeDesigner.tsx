import "./ResumeDesigner.css";
import { HugeiconsIcon } from "@hugeicons/react";
import Download04Icon from "@hugeicons-pro/core-stroke-standard/Download04Icon";
import { useMemo, useState } from "react";
import { cleanResume, type ResumeDoc } from "../../../config/resumePage";
import { RESUME_THEME_IDS, themeOf } from "../../../config/resumeThemes";
import { Button } from "../ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { ResumeContentFields } from "./ResumeContentFields";
import { ResumeDesignFields } from "./ResumeDesignFields";
import { ResumePreview } from "./ResumePreview";
import { useResumePrint } from "./ResumePrint";

/**
 * The resume designer: the words on one tab, the look on the other, and the
 * page beside them, updated as either changes.
 */
export function ResumeDesigner({
  onChange,
  value,
}: {
  onChange: (doc: ResumeDoc) => void;
  value: unknown;
}) {
  const doc = useMemo(() => cleanResume(value, RESUME_THEME_IDS), [value]);
  const [pages, setPages] = useState(1);
  const { copy, print, printing } = useResumePrint(doc);
  const changed = Object.keys(doc.style).length;

  return (
    <div className="resume-designer">
      <div className="resume-designer__panel">
        <Tabs defaultValue="content">
          <TabsList>
            <TabsTrigger value="content">Content</TabsTrigger>
            <TabsTrigger value="design">Design</TabsTrigger>
          </TabsList>
          <TabsContent value="content">
            <ResumeContentFields doc={doc} onChange={onChange} />
          </TabsContent>
          <TabsContent value="design">
            <ResumeDesignFields doc={doc} onChange={onChange} />
          </TabsContent>
        </Tabs>
      </div>

      <div className="resume-designer__stage">
        <div className="resume-designer__bar">
          <p className="resume-designer__status">
            {themeOf(doc.theme).label}
            {changed > 0 ? `, ${changed} changed` : ""} ·{" "}
            {pages === 1 ? "1 page" : `${pages} pages`}
          </p>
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
        <ResumePreview doc={doc} onPages={setPages} />
      </div>
      {copy}
    </div>
  );
}
