import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import {
  PrintTabs,
  printTabOf,
} from "../../../../components/client/print/PrintTabs";

const show = (node: React.ReactNode) => {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host).render(node));
  return host;
};

describe("printTabOf", () => {
  it("starts on Products and opens Orders from the address", () => {
    expect(printTabOf(new URLSearchParams(""), false)).toBe("products");
    expect(printTabOf(new URLSearchParams("tab=orders"), false)).toBe("orders");
  });

  it("opens Setup for the studio only, from old links too", () => {
    expect(printTabOf(new URLSearchParams("tab=setup"), true)).toBe("setup");
    expect(printTabOf(new URLSearchParams("view=setup"), true)).toBe("setup");
    expect(printTabOf(new URLSearchParams("tab=setup"), false)).toBe(
      "products"
    );
  });
});

describe("PrintTabs", () => {
  it("shows a client Products and Orders, with the orders on their way", () => {
    const host = show(<PrintTabs active={2} current="orders" studio={false} />);
    const links = [...host.querySelectorAll("a")];
    expect(links.map((a) => a.textContent)).toEqual([
      "Products",
      "2 on the wayOrders",
    ]);
    expect(links[1]?.getAttribute("aria-current")).toBe("page");
    expect(links[0]?.getAttribute("aria-current")).toBeNull();
    expect(links[1]?.getAttribute("href")).toContain("tab=orders");
  });

  it("adds Setup for the studio, and no count when nothing is on its way", () => {
    const host = show(<PrintTabs active={0} current="products" studio />);
    expect([...host.querySelectorAll("a")].map((a) => a.textContent)).toEqual([
      "Products",
      "Orders",
      "Setup",
    ]);
  });
});
