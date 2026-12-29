"use client";

import { LayoutGrid, Package, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Print's top level, as tabs: what to print, the orders, and (for the
 * studio) the setup. On a phone they sit at the foot of the screen, under
 * the thumb; on a wide screen, under the heading. Each tab is an address
 * (?tab=), so Back and a shared link land on it.
 */

export type PrintTab = "orders" | "products" | "setup";

export const printTabOf = (
  params: URLSearchParams,
  studio: boolean
): PrintTab => {
  const asked = params.get("tab") ?? params.get("view");
  if (asked === "orders") {
    return "orders";
  }
  return studio && asked === "setup" ? "setup" : "products";
};

interface Tab {
  icon: ReactNode;
  id: PrintTab;
  label: string;
}

const TABS: Tab[] = [
  { icon: <LayoutGrid aria-hidden />, id: "products", label: "Products" },
  { icon: <Package aria-hidden />, id: "orders", label: "Orders" },
  { icon: <SlidersHorizontal aria-hidden />, id: "setup", label: "Setup" },
];

export function PrintTabs({
  active,
  current,
  studio,
}: {
  /** Orders still on their way, shown on the Orders tab. */
  active: number;
  current: PrintTab;
  studio: boolean;
}) {
  return (
    <nav aria-label="Print" className="print-tabs">
      {TABS.filter((tab) => studio || tab.id !== "setup").map((tab) => (
        <Link
          aria-current={tab.id === current ? "page" : undefined}
          className="print-tabs__link"
          href={{ query: tab.id === "products" ? {} : { tab: tab.id } }}
          key={tab.id}
          scroll={false}
        >
          <span className="print-tabs__icon">
            {tab.icon}
            {tab.id === "orders" && active > 0 ? (
              <span className="print-tabs__count">
                {active}
                <span className="sr-only"> on the way</span>
              </span>
            ) : null}
          </span>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
