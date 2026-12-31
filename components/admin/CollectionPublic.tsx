import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import {
  publicImagesApi,
  publicImagesUrl,
} from "../../services/publicImagesApi";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import "./CollectionPublic.css";

/**
 * The collection's pictures for a public page (Framer, another site): when
 * it is on, the images API serves this collection without the key, so the
 * key need not sit in a page every visitor can read.
 */
export function CollectionPublic({ collectionId }: { collectionId: string }) {
  const id = useId();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    publicImagesApi
      .get(collectionId)
      .then(setOn)
      .catch(() => setOn(false));
  }, [collectionId]);

  const change = async (next: boolean) => {
    setBusy(true);
    try {
      const now = await publicImagesApi.set(collectionId, next);
      setOn(now);
      if (now !== next) {
        toast.error("It did not change. The database may need patch 087.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change it");
    } finally {
      setBusy(false);
    }
  };

  const url = publicImagesUrl(collectionId);
  const copy = async () => {
    await navigator.clipboard.writeText(url);
    toast.success("Copied the address");
  };

  return (
    <section aria-label="Public images" className="collection-public">
      <label className="collection-public__check" htmlFor={`${id}-public`}>
        <Checkbox
          checked={on === true}
          disabled={on === null || busy}
          id={`${id}-public`}
          onChange={(e) => void change(e.target.checked)}
        />
        <span>Public: any site can fetch these pictures, with no key</span>
      </label>
      {on ? (
        <div className="collection-public__url">
          <code className="collection-public__address">{url}</code>
          <Button onClick={() => void copy()} size="sm" type="button">
            Copy
          </Button>
        </div>
      ) : null}
    </section>
  );
}
