import { type ReactNode, useRef, useState } from "react";
import { toast } from "sonner";
import { usePhoneLayout } from "../../../hooks/usePhoneLayout";
import { CoverCard, type Keeping } from "./CoverCard";
import { CoverDetails } from "./CoverDetails";
import { BackToPrompt, CoverPrompt } from "./CoverPrompt";
import { CoverGround, OnPhone } from "./coverContexts";
import type { MadeCover } from "./madeCovers";
import { SendWindow } from "./posts/SendWindow";
import { StyleWindow } from "./styles/StyleWindow";
import { StylesContext, useCoverStyles } from "./styles/useCoverStyles";
import { ThemeBar } from "./themes/ThemeBar";
import { ThemeEditor } from "./themes/ThemeEditor";
import { ThemesContext, useThemes } from "./themes/useThemes";
import { useCoverStudio } from "./useCoverStudio";
import "./CoverMaker.css";

/**
 * Story covers: an idea in, a few pictures out, in one style and the brand's
 * colors. The prompt is at the top, and the covers have the rest of the page.
 * The same maker on the admin's Covers page and in the Studio; only where a
 * kept cover goes differs.
 */

export function CoverMaker({
  ground = "",
  keepLabel,
  onKeep,
  patterns = false,
  saveTo,
}: {
  /** The class that sets the maker's colors, for the popups it opens. */
  ground?: string;
  /** "Save to library", "Add to board". */
  keepLabel: string;
  /** Puts a cover where it's kept, and says so. Throws when it couldn't. */
  onKeep: (cover: MadeCover) => Promise<void> | void;
  /** Patterns too. The Studio has them as a tool of their own. */
  patterns?: boolean;
  /** Where Save puts a cover, to be picked. A phone has it beside Save. */
  saveTo?: ReactNode;
}) {
  const phone = usePhoneLayout();
  const studio = useCoverStudio(patterns, phone);
  const styles = useCoverStyles(studio);
  const themes = useThemes(studio);
  const { covers, size } = studio;
  const waiting = studio.waiting + themes.waiting;
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [openUrl, setOpenUrl] = useState<string | null>(null);
  const [sending, setSending] = useState<MadeCover | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLElement>(null);
  const none = covers.length === 0 && waiting === 0;

  /** Back up to where new covers land, for someone further down the page. */
  const toNewest = () => {
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) {
      top.current?.scrollIntoView({ block: "start" });
    }
  };

  const keeping: Keeping = {
    keep: async (cover) => {
      try {
        await onKeep(cover);
        setKept((was) => new Set([...was, cover.url]));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save it");
      }
    },
    kept,
    label: keepLabel,
  };

  return (
    <OnPhone.Provider value={phone}>
      <CoverGround.Provider value={ground}>
        <StylesContext.Provider value={styles}>
          <ThemesContext.Provider value={themes}>
            <div className="cover-maker-frame" data-phone={phone} ref={top}>
              <div className="cover-maker">
                <CoverPrompt
                  first={none}
                  onMade={toNewest}
                  place={prompt}
                  studio={studio}
                />
                <ThemeBar studio={studio} />
                <section aria-label="Covers made" className="cover-maker__made">
                  <ul className="cover-maker__list">
                    {Array.from({ length: waiting }, (_, i) => (
                      <li
                        className="cover-maker__waiting"
                        // biome-ignore lint/suspicious/noArrayIndexKey: identical empty tiles, told apart only by place
                        key={i}
                        style={{ aspectRatio: `${size.w} / ${size.h}` }}
                      >
                        {themes.waiting > 0
                          ? "Putting it together."
                          : "Drawing. It takes a minute or two."}
                      </li>
                    ))}
                    {covers.map((cover) => (
                      <CoverCard
                        cover={cover}
                        keeping={keeping}
                        key={cover.url}
                        onOpen={() => setOpenUrl(cover.url)}
                        onSend={() => setSending(cover)}
                        phone={phone}
                        studio={studio}
                      />
                    ))}
                  </ul>
                  {covers.length > 0 ? (
                    <p className="cover-maker__foot">
                      The last 24 stay in this browser, saved or not.
                    </p>
                  ) : null}
                </section>
                <BackToPrompt
                  onPress={() =>
                    top.current?.scrollIntoView({ block: "start" })
                  }
                  place={prompt}
                />
              </div>
            </div>
            <CoverDetails
              cover={covers.find((cover) => cover.url === openUrl) ?? null}
              keeping={keeping}
              onClose={() => setOpenUrl(null)}
              onSend={setSending}
              saveTo={phone ? saveTo : null}
              studio={studio}
            />
            <SendWindow
              cover={sending}
              onClose={() => setSending(null)}
              studio={studio}
            />
            <ThemeEditor />
          </ThemesContext.Provider>
          <StyleWindow studio={studio} />
        </StylesContext.Provider>
      </CoverGround.Provider>
    </OnPhone.Provider>
  );
}
