import Image01Icon from "@hugeicons-pro/core-stroke-standard/Image01Icon";
import { useState } from "react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ActiveBrandProvider,
  useActiveBrand,
} from "../../boards/brand/ActiveBrand";
import { CoverMaker } from "../../boards/studio/covers/CoverMaker";
import type { MadeCover } from "../../boards/studio/covers/madeCovers";
import { coverPatternTool } from "../../boards/studio/generators/coverPattern";
import {
  ImageToolView,
  type StudioTarget,
} from "../../boards/studio/ImageToolView";
import { lastValues, rememberValues } from "../../boards/studio/presets";
import { StudioBrandPick } from "../../boards/studio/StudioBrandPick";
import { DEFAULT_PALETTE, defaultsOf } from "../../boards/studio/tools";
import type { StudioRecipe, StudioValues } from "../../boards/studio/types";
import { COVER_SIZES } from "../../config/coverScene";
import { portfolioService } from "../../services/portfolioService";
import { AdminListPage } from "./AdminList";
import { Segmented } from "./Segmented";
import { type CoverToSave, useCoverCollection } from "./useCoverCollection";
import "../../boards/studio/Studio.css";
import "./CoversPanel.css";

/**
 * Covers: the pictures at the top of a story, and for sharing it. A scene is
 * one idea drawn by an image model, for a few cents; a pattern is drawn here,
 * free. Both use the brand's colors, and are saved to a library collection.
 */

type Kind = "pattern" | "scene";

const KINDS: { label: string; title: string; value: Kind }[] = [
  {
    label: "Scene",
    title: "One idea as one picture, a few cents each",
    value: "scene",
  },
  {
    label: "Pattern",
    title: "Flat drawings on a grid, free",
    value: "pattern",
  },
];

const TITLE_LENGTH = 120;

const SAVE: StudioTarget = {
  label: "Save to library",
  named: true,
  sizes: COVER_SIZES,
  where: "library",
};

/** Free covers: the Studio's Cover Pattern, saved to the library. */
function PatternCovers({
  onSave,
}: {
  onSave: (cover: CoverToSave) => Promise<string>;
}) {
  const entries = useActiveBrand()?.kit?.resolvedDoc.palette ?? [];
  const palette =
    entries.length > 0 ? entries.map((p) => p.value) : DEFAULT_PALETTE;
  const [values, setValues] = useState<StudioValues>(() => ({
    ...defaultsOf(coverPatternTool.params),
    ...lastValues(coverPatternTool.id),
  }));
  const add = async (file: File, { size }: StudioRecipe) => {
    try {
      const { url } = await portfolioService.uploadImageFile(
        file,
        undefined,
        "boards/uploads"
      );
      await onSave({
        height: size.h,
        title: "Cover pattern",
        url,
        width: size.w,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save it");
      throw e;
    }
  };
  return (
    <div className="covers-page__pattern">
      <ImageToolView
        onAdd={add}
        onValues={(next) => {
          setValues(next);
          rememberValues(coverPatternTool.id, next);
        }}
        palette={palette}
        target={SAVE}
        tool={coverPatternTool}
        values={values}
      />
    </div>
  );
}

export function CoversPanel() {
  const [kind, setKind] = useState<Kind>("scene");
  const collection = useCoverCollection();

  const keepScene = async (cover: MadeCover) => {
    const name = await collection.save({
      height: cover.height,
      title: cover.asked.slice(0, TITLE_LENGTH),
      url: cover.url,
      width: cover.width,
    });
    toast.success(`Saved to ${name}`);
  };

  return (
    <ActiveBrandProvider boardId="covers">
      <AdminListPage icon={Image01Icon} title="Covers">
        <div className="board-fixed covers-page">
          <div className="covers-page__bar">
            <div className="covers-page__kind">
              <Segmented
                label="Kind of cover"
                onChange={setKind}
                options={KINDS}
                value={kind}
              />
            </div>
            <div className="covers-page__choice">
              <span>Brand</span>
              <StudioBrandPick />
            </div>
            <div className="covers-page__choice">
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
                <SelectTrigger
                  aria-label="Collection to save to"
                  size="sm"
                  tone="board"
                >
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
          </div>
          {/* Kept in place while patterns show, with its idea and its waiting. */}
          <div hidden={kind !== "scene"}>
            <CoverMaker keepLabel="Save to library" onKeep={keepScene} />
          </div>
          {kind === "pattern" ? (
            <PatternCovers onSave={collection.save} />
          ) : null}
        </div>
      </AdminListPage>
    </ActiveBrandProvider>
  );
}
