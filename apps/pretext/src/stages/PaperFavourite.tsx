import StarIcon from "@hugeicons-pro/core-stroke-sharp/StarIcon";
import { Button } from "../kit/Button";
import { Glyph } from "./Glyph";
import { toggleIn, type UpdateStudy } from "./useStudy";

export function PaperFavourite({
  paperId,
  label,
  pressed,
  update,
  variant = "no-border",
}: {
  paperId?: string;
  label: string;
  pressed: boolean;
  update: UpdateStudy;
  /** "ghost" where it sits among other bordered toolbar buttons. */
  variant?: "ghost" | "no-border";
}) {
  return (
    <Button
      aria-label={label}
      aria-pressed={pressed}
      className="full-text__favourite"
      disabled={!paperId}
      leadingIcon={<Glyph icon={StarIcon} />}
      onClick={() => {
        if (paperId) {
          update((s) => ({
            ...s,
            favouritePapers: toggleIn(
              s.favouritePapers,
              paperId,
              !s.favouritePapers.includes(paperId)
            ),
          }));
        }
      }}
      title={pressed ? "Remove from favourites" : "Add to favourites"}
      variant={variant}
    />
  );
}
