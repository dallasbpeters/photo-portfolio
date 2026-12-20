import "../../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { CmsItem, CmsValue } from "../../../../../config/cmsModel.js";
import { CmsReferencesField } from "../../../../../src/boards/pages/cms/CmsReferencesField";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const items: CmsItem[] = ["Design", "Build", "Host"].map((title, i) => ({
  collectionId: "services",
  id: `s${i}`,
  slug: title.toLowerCase(),
  sortOrder: i,
  status: "published",
  title,
  values: {},
}));
let latest: CmsValue = null;

function Field() {
  const [value, setValue] = useState<CmsValue>("s1");
  return (
    <CmsReferencesField
      field={{
        collectionId: "services",
        id: "offers",
        name: "Services",
        type: "references",
      }}
      items={items}
      onChange={(next) => {
        latest = next;
        setValue(next);
      }}
      value={value}
    />
  );
}

it("adds items of the other collection, and takes them out", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => root.render(<Field />));
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "Add to Services" }),
    "s2"
  );
  expect(latest).toBe("s1,s2");
  await page.getByRole("button", { name: "Take out Build" }).click();
  expect(latest).toBe("s2");
  await act(() => root.unmount());
  host.remove();
});
