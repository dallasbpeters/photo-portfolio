import Image01Icon from "@hugeicons-pro/core-stroke-standard/Image01Icon";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ActiveBrandProvider } from "../../boards/brand/ActiveBrand";
import { CoverMaker } from "../../boards/studio/covers/CoverMaker";
import { coverBlob } from "../../boards/studio/covers/coverFiles";
import type { MadeCover } from "../../boards/studio/covers/madeCovers";
import { portfolioService } from "../../services/portfolioService";
import { AdminListPage } from "./AdminList";
import { useCoverCollection } from "./useCoverCollection";
import "../../boards/studio/Studio.css";
import "./CoversPanel.css";

/**
 * Covers: the pictures at the top of a story, and for sharing it. A scene is
 * one idea drawn by an image model, for a few cents; a pattern is drawn here,
 * free. Both use the brand's colors, and are saved to a library collection.
 */

const TITLE_LENGTH = 120;

/** The cover's address. A pattern has none until it is saved. */
const addressOf = async (cover: MadeCover): Promise<string> => {
  if (!cover.pattern) {
    return cover.url;
  }
  const file = new File([await coverBlob(cover)], "cover-pattern.svg", {
    type: "image/svg+xml",
  });
  const { url } = await portfolioService.uploadImageFile(
    file,
    undefined,
    "boards/uploads"
  );
  return url;
};

/** Which collection Save puts a cover in. */
function SaveTo({
  collection,
}: {
  collection: ReturnType<typeof useCoverCollection>;
}) {
  return (
    <div className="covers-page__save">
      <span>Save to</span>
      <Select
        items={collection.options}
        onValueChange={(next) => {
          if (next !== null) {
            collection.pick(next);
          }
        }}
        value={collection.id}
      >
        <SelectTrigger aria-label="Collection to save to" size="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {collection.options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function CoversPanel() {
  const collection = useCoverCollection();

  const keep = async (cover: MadeCover) => {
    const name = await collection.save({
      height: cover.height,
      title: cover.asked.slice(0, TITLE_LENGTH),
      url: await addressOf(cover),
      width: cover.width,
    });
    toast.success(`Saved to ${name}`);
  };

  return (
    <ActiveBrandProvider boardId="covers">
      <AdminListPage
        action={<SaveTo collection={collection} />}
        icon={Image01Icon}
        title="Covers"
      >
        <div className="board-fixed covers-ground covers-page">
          <CoverMaker
            ground="board-fixed covers-ground"
            keepLabel="Save"
            onKeep={keep}
            patterns
            saveTo={<SaveTo collection={collection} />}
          />
        </div>
      </AdminListPage>
    </ActiveBrandProvider>
  );
}
