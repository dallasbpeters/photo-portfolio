import { useState } from "react";
import { BrandImagePicker } from "../../components/admin/BrandImagePicker";
import { Input } from "../../components/ui/input";
import { PageField } from "./PageFields";

export function FramerImageField({
  label,
  onChange,
  url,
}: {
  label: string;
  onChange: (url: string) => void;
  url: string;
}) {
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
        onClick={() => setPicking(!picking)}
        type="button"
      >
        Choose image
      </button>
      {picking ? (
        <BrandImagePicker
          collectionId={null}
          onAdd={(image) => {
            onChange(image);
            setPicking(false);
          }}
          taken={new Set(url ? [url] : [])}
        />
      ) : null}
    </>
  );
}
