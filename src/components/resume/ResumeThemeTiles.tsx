import { type CSSProperties, memo } from "react";
import {
  PAGE_SIZES,
  type ResumeData,
  type ResumePageSize,
} from "../../../config/resumePage";
import type { ResumeTheme } from "../../../config/resumeThemes";
import { ResumeSheet } from "./ResumeSheet";

/**
 * Each theme drawn with the resume's own words, so choosing one shows the
 * page it will be, not a stock sample.
 */
export const ResumeThemeTiles = memo(
  function ThemeTiles({
    current,
    data,
    onPick,
    pageSize,
    themes,
  }: {
    current: string;
    data: ResumeData;
    onPick: (theme: string) => void;
    pageSize: ResumePageSize;
    themes: ResumeTheme[];
  }) {
    const page = PAGE_SIZES[pageSize];
    const frame = {
      "--tile-height": `${page.height}in`,
      "--tile-width": `${page.width}in`,
    } as CSSProperties;
    return (
      <ul className="resume-themes">
        {themes.map((theme) => (
          <li key={theme.id}>
            <button
              aria-pressed={theme.id === current}
              className="resume-themes__tile"
              onClick={() => onPick(theme.id)}
              title={theme.blurb}
              type="button"
            >
              <span aria-hidden className="resume-themes__frame" style={frame}>
                <span className="resume-themes__page">
                  <ResumeSheet
                    doc={{
                      data,
                      page: pageSize,
                      style: {},
                      theme: theme.id,
                      version: 1,
                    }}
                  />
                </span>
              </span>
              <span className="resume-themes__name">{theme.label}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  },
  // Redrawn only when the words, the paper or the pick change: every slider
  // move in the panel would otherwise redraw six pages.
  (a, b) =>
    a.current === b.current &&
    a.data === b.data &&
    a.pageSize === b.pageSize &&
    a.themes === b.themes
);
