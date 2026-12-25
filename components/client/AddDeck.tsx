import { useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { rememberBrand } from "../../boards/brand/ActiveBrand";
import type { BrandKit } from "../../services/brandKitService";
import { brandSharingApi } from "../../services/clientBrandsApi";
import { boardsApi } from "../../services/portfolioService";
import { Button } from "../ui/button";
import { OptionSelect } from "../ui/option-select";

const said = (e: unknown, fallback: string) =>
  toast.error(e instanceof Error ? e.message : fallback);

const day = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });

type Added = (
  next: Awaited<ReturnType<typeof brandSharingApi.addDeck>>
) => unknown;

/** Starts a deck from a PowerPoint file or template (importDeck.ts). */
export function ImportDeckButton({
  kit,
  onAdded,
}: {
  kit: BrandKit | undefined;
  onAdded: Added;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<string | null>(null);

  const bring = async (file: File | undefined) => {
    if (!(kit && file)) {
      return;
    }
    setStep("Reading…");
    try {
      const { importDeck } = await import("../brandGuide/importDeck");
      const made = await importDeck(kit, file, setStep);
      await onAdded(
        await brandSharingApi.addDeck(kit.id, made.boardId, made.name)
      );
      toast.success(made.said);
    } catch (e) {
      said(e, "Could not bring in that file");
    } finally {
      setStep(null);
    }
  };

  return (
    <>
      <input
        accept=".potx,.pptx"
        aria-label="PowerPoint file"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Emptied, so the same file can be picked again.
          event.target.value = "";
          void bring(file);
        }}
        ref={input}
        type="file"
      />
      <Button
        disabled={!kit || step !== null}
        onClick={() => input.current?.click()}
        type="button"
        variant="outline"
      >
        {step ?? "Import PowerPoint"}
      </Button>
    </>
  );
}

/** Any canvas that isn't one of the brand's designs yet, to make it a deck. */
export function AddCanvasAsDeck({
  kitId,
  onAdded,
  taken,
}: {
  kitId: string;
  onAdded: Added;
  /** The boards that are the brand's already. */
  taken: ReadonlySet<string>;
}) {
  const { data: boards, error } = useSWR(["boards-for-decks"], () =>
    boardsApi.list()
  );
  const pick = async (boardId: string) => {
    try {
      const next = await brandSharingApi.addDeck(kitId, boardId);
      rememberBrand(boardId, kitId);
      await onAdded(next);
      toast.success("Added: clients see it under Slides");
    } catch (e) {
      said(e, "Could not add the canvas");
    }
  };
  return (
    <OptionSelect
      aria-label="Add a canvas as a deck"
      disabled={!boards}
      onValueChange={(id) => void pick(id)}
      options={(boards ?? [])
        .filter((board) => !taken.has(board.id))
        .map((board) => ({
          label: `${board.title} · ${day(board.updatedAt)}`,
          value: board.id,
        }))}
      placeholder={error ? "The canvases couldn't load" : "Add a canvas"}
      value=""
      width="fit"
    />
  );
}
