import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../../src/components/ui/select";

it("grows its menu to fit the longest item, never cutting one off", async () => {
  const host = document.createElement("div");
  host.style.width = "160px";
  document.body.append(host);
  const root = createRoot(host);
  const long = "Add Google Business · Post with a really long label";
  act(() =>
    root.render(
      <Select items={[{ label: long, value: "a" }]}>
        <SelectTrigger aria-label="t">
          <SelectValue placeholder="Social post" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">{long}</SelectItem>
        </SelectContent>
      </Select>
    )
  );
  await userEvent.click(host.querySelector("[aria-label=t]") as Element);
  const item = await vi.waitFor(() => {
    const el = document.querySelector<HTMLElement>("[data-slot=select-item]");
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
  const popup = await vi.waitFor(() => {
    const current = document.querySelector<HTMLElement>(
      "[data-slot=select-content]"
    );
    expect(current?.getBoundingClientRect().width).toBeGreaterThan(160);
    return current as HTMLElement;
  });
  expect(item.scrollWidth).toBeLessThanOrEqual(item.clientWidth + 1);
  expect(popup.scrollWidth).toBeLessThanOrEqual(popup.clientWidth + 1);
  act(() => root.unmount());
  host.remove();
});
