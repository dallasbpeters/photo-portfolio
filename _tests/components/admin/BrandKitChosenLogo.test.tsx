import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { LogoEditor } from "../../../components/admin/BrandKitLogoEditor";
import { type BrandKitDoc, EMPTY_KIT } from "../../../config/brandKit";

const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

it("chooses a logo for the dark ground from its row, and shows it", async () => {
  document.body.replaceChildren();
  let doc: BrandKitDoc = {
    ...EMPTY_KIT,
    logos: [
      {
        clearSpace: 0.5,
        label: "Primary",
        minWidth: 96,
        rules: "",
        url: `${PNG}#a`,
      },
      {
        clearSpace: 0.5,
        label: "Mono",
        minWidth: 96,
        rules: "",
        url: `${PNG}#b`,
      },
    ],
  };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const draw = () =>
    root.render(
      <LogoEditor
        doc={doc}
        onChange={(next) => {
          doc = next;
          draw();
        }}
      />
    );
  await act(async () => draw());
  expect(host.textContent).toContain("guessed");
  await userEvent.click(
    page.getByRole("button", { name: "Use Mono on a dark ground" })
  );
  expect(doc.logos.map((l) => l.chosenFor)).toEqual([undefined, "dark"]);
  expect(
    host.querySelector('[data-ground="dark"] img')?.getAttribute("alt")
  ).toBe("Mono");
  expect(
    page
      .getByRole("button", { name: "Use Mono on a dark ground" })
      .element()
      .getAttribute("aria-pressed")
  ).toBe("true");
});
