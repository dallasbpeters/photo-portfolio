import { createContext, useContext, useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit";
import { ImagePickerDialog } from "../../components/admin/ImagePickerDialog";
import { Input } from "../../components/ui/input";
import { PageField } from "./PageFields";

export const FramerBrandContext = createContext<BrandKitDoc | null>(null);

export function FramerImageField({
  label,
  onChange,
  url,
}: {
  label: string;
  onChange: (url: string) => void;
  url: string;
}) {
  const doc = useContext(FramerBrandContext);
  const [picking, setPicking] = useState(false);
  return (
    <>
      <PageField label={label}>
        <Input
          aria-label={label}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://…"
          size="sm"
          tone="board"
          type="url"
          value={url}
        />
      </PageField>
      <button
        aria-expanded={picking}
        className="page-builder__button"
        onClick={() => setPicking(true)}
        type="button"
      >
        Choose image
      </button>
      <ImagePickerDialog
        brandDoc={doc}
        current={url || null}
        onClose={() => setPicking(false)}
        onPick={onChange}
        open={picking}
      />
    </>
  );
}
