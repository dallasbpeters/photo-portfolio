import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { CARD_FRONT } from "../../../../src/boards/studio/layouts/printLayouts";
import { StationeryFields } from "../../../../src/components/client/StationeryFields";

it("takes the address on more than one line, and the other lines on one", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const onChange = vi.fn();
  act(() =>
    createRoot(host).render(
      <StationeryFields
        brand={{ contact: {} } as never}
        onChange={onChange}
        side={CARD_FRONT}
        values={{ address: "1 Main Street\nSuite 2" }}
      />
    )
  );
  const address = host.querySelector<HTMLTextAreaElement>(
    "textarea#stationery-address"
  );
  expect(address?.value).toBe("1 Main Street\nSuite 2");
  expect(host.querySelector("input#stationery-email")).not.toBeNull();
  expect(host.querySelectorAll("textarea")).toHaveLength(1);
});
