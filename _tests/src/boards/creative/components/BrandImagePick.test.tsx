import "../../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { BrandImagePick } from "../../../../../src/boards/creative/components/BrandImagePick";

const COVER = /Cover/;
const MORE = /More pictures/;

/** A component's picture: the brand's own, or anything in the full picker. */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("reaches the Library's collections through More pictures", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() =>
    root.render(
      <BrandImagePick
        doc={null}
        label="Cover"
        onChange={() => undefined}
        value=""
      />
    )
  );
  await page.getByRole("button", { name: COVER }).first().click();
  await page.getByRole("button", { name: MORE }).click();
  const dialog = page.getByRole("dialog", { name: "Choose Cover" });
  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog.getByText("Collections", { exact: true }))
    .toBeInTheDocument();
  await act(() => root.unmount());
  host.remove();
});
