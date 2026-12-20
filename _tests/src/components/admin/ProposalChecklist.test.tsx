import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { EMPTY_KIT } from "../../../../config/brandKit";
import {
  DEFAULT_PROPOSAL_DOC,
  type ProposalDoc,
  sanitizeProposalDoc,
} from "../../../../config/proposal";
import { ProposalChecklist } from "../../../../src/components/admin/ProposalChecklist";
import {
  type BrandKit,
  brandKitsApi,
} from "../../../../src/services/brandKitService";
import {
  brandSharingApi,
  clientBrandsApi,
} from "../../../../src/services/clientBrandsApi";

let latest: ProposalDoc = DEFAULT_PROPOSAL_DOC;

function Harness({ start }: { start: ProposalDoc }) {
  const [doc, setDoc] = useState(start);
  latest = doc;
  return (
    <ProposalChecklist
      acceptedOption={null}
      doc={doc}
      kitId="kit"
      onChange={(patch) => setDoc((d) => ({ ...d, ...patch }))}
      titleClass=""
    />
  );
}

it("lists the option's lines, ticks one, and counts a social line by its posts", async () => {
  const kitDoc = {
    ...EMPTY_KIT,
    socialPosts: [
      { boardId: "board", frameId: "frame", platform: "linkedin-post" },
    ],
  };
  vi.spyOn(brandSharingApi, "load").mockResolvedValue({
    clients: [],
    decks: [],
    tools: null,
  });
  vi.spyOn(clientBrandsApi, "stationery").mockResolvedValue([]);
  vi.spyOn(brandKitsApi, "get").mockResolvedValue({
    doc: kitDoc,
    id: "kit",
    resolvedDoc: kitDoc,
  } as BrandKit);
  const start = sanitizeProposalDoc({
    ...DEFAULT_PROPOSAL_DOC,
    checklist: [
      {
        done: false,
        id: "social",
        label: "Social Media Assets",
        postTypes: ["linkedin-post", "x-post"],
      },
    ],
    packages: [
      {
        id: "launch",
        includes: ["Letterhead", "Social Media Assets"],
        name: "Launch",
      },
    ],
  });
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <SWRConfig value={{ provider: () => new Map() }}>
          <Harness start={start} />
        </SWRConfig>
      )
    );
    const summary = () =>
      host.querySelector(".proposal-checklist__summary")?.textContent;
    expect(summary()).toBe("2 of 2 missing");

    // A social line follows its posts, so it has no tick to press.
    const social = page.getByRole("checkbox", { name: "Social Media Assets" });
    await expect.element(social).toBeDisabled();
    await vi.waitFor(() =>
      expect(
        [...host.querySelectorAll(".proposal-checklist__type")].map((row) =>
          row.textContent?.trim()
        )
      ).toEqual(["LinkedIn · PostHere", "X · PostMissing"])
    );

    await act(() => page.getByRole("checkbox", { name: "Letterhead" }).click());
    expect(summary()).toBe("1 of 2 missing");
    expect(latest.checklist?.[0]).toEqual({
      done: true,
      id: "line-0",
      label: "Letterhead",
      postTypes: [],
    });

    await act(() =>
      page
        .getByRole("button", {
          name: "Remove X · Post from Social Media Assets",
        })
        .click()
    );
    expect(summary()).toBe("All 2 here");

    await page
      .getByRole("textbox", { name: "A line the proposal does not name" })
      .fill("Favicon");
    await act(() => page.getByRole("button", { name: "Add line" }).click());
    expect(summary()).toBe("1 of 3 missing");
    expect(latest.checklist?.map((item) => item.label)).toEqual([
      "Letterhead",
      "Social Media Assets",
      "Favicon",
    ]);
    await act(() =>
      page.getByRole("button", { name: "Remove Favicon" }).click()
    );
    expect(summary()).toBe("All 2 here");
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
  }
});
