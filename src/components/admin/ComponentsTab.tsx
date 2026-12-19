import { Boxes } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useActiveBrand } from "../../boards/brand/ActiveBrand";
import type { BrandComponent } from "../../boards/components/model";
import { rememberComponents } from "../../boards/components/store";
import { componentsApi } from "../../boards/creative/components/componentsApi";

/**
 * The active brand's saved components, in the insert panel: one click places
 * an instance on the board.
 */
export function ComponentsTab({
  onAdd,
}: {
  onAdd: (component: BrandComponent) => void;
}) {
  const kitId = useActiveBrand()?.kit?.id;
  const [components, setComponents] = useState<BrandComponent[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setComponents([]);
    if (!kitId) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    componentsApi
      .list(kitId)
      .then((list) => {
        if (alive) {
          setComponents(list);
          rememberComponents(list);
        }
      })
      .catch((error: unknown) => {
        if (alive) {
          toast.error(
            error instanceof Error ? error.message : "Couldn't load components"
          );
        }
      })
      .finally(() => {
        if (alive) {
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [kitId]);

  return (
    <div className="space-y-2">
      {kitId ? null : (
        <p className="text-board-ink/50 text-micro-md">
          Choose a brand to use its saved components.
        </p>
      )}
      {loading ? (
        <p className="text-board-ink/50 text-micro-md">Loading components…</p>
      ) : null}
      {kitId && !loading && components.length === 0 ? (
        <p className="text-board-ink/50 text-micro-md">
          This brand has no saved components yet.
        </p>
      ) : null}
      {components.map((component) => (
        <button
          className="flex min-h-10 w-full items-center gap-2 border-board-ink/10 border-b px-2 text-left text-board-ink hover:bg-board-ink/5"
          key={component.id}
          onClick={() => onAdd(component)}
          type="button"
        >
          <Boxes aria-hidden size={15} />
          <span className="min-w-0 flex-1 truncate">{component.name}</span>
          <span className="text-board-ink/45 text-micro-xs">
            {Math.round(component.width)} × {Math.round(component.height)}
          </span>
        </button>
      ))}
    </div>
  );
}
