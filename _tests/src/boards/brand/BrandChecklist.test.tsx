import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { EMPTY_KIT } from "../../../../config/brandKit";
import {
  DEFAULT_PROPOSAL_DOC,
  sanitizeProposalDoc,
} from "../../../../config/proposal";
import { ActiveBrandProvider } from "../../../../src/boards/brand/ActiveBrand";
import {
  BrandChecklist,
  proposalFor,
} from "../../../../src/boards/brand/BrandChecklist";
import {
  type BrandKit,
  brandKitsApi,
} from "../../../../src/services/brandKitService";
import {
  brandSharingApi,
  clientBrandsApi,
} from "../../../../src/services/clientBrandsApi";
import {
  type ProposalRecord,
  type ProposalSummary,
  proposalsApi,
} from "../../../../src/services/proposalService";

const BUSINESS_CARDS = /^Business Cards/;

const summary = (patch: Partial<ProposalSummary>): ProposalSummary => ({
  acceptance: null,
  brand: null,
  brandKitId: "kit",
  clientEmail: null,
  clientName: "Client",
  createdAt: "",
  id: "p",
  sent: null,
  slug: "launch",
  status: "published",
  title: "Launch",
  updatedAt: "",
  ...patch,
});

it("takes the brand's accepted proposal, else its newest", () => {
  const newest = summary({ id: "new", slug: "new" });
  const signed = summary({
    acceptance: { at: "", name: "A", option: null, title: null },
    id: "signed",
    slug: "signed",
  });
  const other = summary({ brandKitId: "other", id: "o", slug: "o" });
  expect(proposalFor([other, newest, signed], "kit")?.slug).toBe("signed");
  expect(proposalFor([other, newest], "kit")?.slug).toBe("new");
  expect(proposalFor([other], "kit")).toBeNull();
  // A sub-brand with no proposal of its own answers to its parent's.
  expect(proposalFor([other], "kit", "other")?.slug).toBe("o");
  expect(proposalFor([other, newest], "kit", "other")?.slug).toBe("new");
});

it("shows each deliverable and post type as here or missing, and ticks a line", async () => {
  const kit: BrandKit = {
    createdAt: "",
    doc: {
      ...EMPTY_KIT,
      socialPosts: [
        { boardId: "board", frameId: "frame", platform: "instagram-post" },
      ],
    },
    id: "kit",
    inherited: [],
    name: "Studio",
    parentId: null,
    parentName: null,
    resolvedDoc: EMPTY_KIT,
    updatedAt: "",
    version: 1,
    versionCount: 1,
    versionId: "v1",
  };
  let proposal: ProposalRecord = {
    ...summary({}),
    doc: sanitizeProposalDoc({
      ...DEFAULT_PROPOSAL_DOC,
      checklist: [
        {
          done: false,
          id: "social",
          label: "Social Media Assets",
          postTypes: ["instagram-post", "linkedin-post"],
        },
      ],
      packages: [
        {
          id: "launch",
          includes: ["Business Cards", "Social Media Assets"],
          name: "Launch",
        },
      ],
    }),
  };
  vi.spyOn(brandKitsApi, "list").mockResolvedValue([kit]);
  vi.spyOn(brandSharingApi, "load").mockResolvedValue({
    clients: [],
    decks: [],
    tools: null,
  });
  vi.spyOn(clientBrandsApi, "stationery").mockResolvedValue([]);
  vi.spyOn(brandKitsApi, "get").mockResolvedValue(kit);
  vi.spyOn(proposalsApi, "list").mockResolvedValue([summary({})]);
  vi.spyOn(proposalsApi, "get").mockImplementation(async () => proposal);
  const update = vi
    .spyOn(proposalsApi, "update")
    .mockImplementation((_, input) => {
      proposal = { ...proposal, doc: sanitizeProposalDoc(input.doc) };
      return Promise.resolve(proposal);
    });
  localStorage.setItem("board-brand:board", "kit");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <SWRConfig value={{ provider: () => new Map() }}>
          <ActiveBrandProvider boardId="board">
            <BrandChecklist />
          </ActiveBrandProvider>
        </SWRConfig>
      )
    );
    const list = page.getByRole("region", { name: "Deliverables" });
    await expect.element(list).toBeVisible();
    await expect.element(list).toHaveTextContent("2 missing");
    const rows = () =>
      [...host.querySelectorAll(".brand-checklist__row")].map((row) =>
        row.textContent?.trim()
      );
    expect(rows()).toEqual([
      "Business CardsMissing",
      "Social Media AssetsMissing",
      "Instagram · Post",
      "LinkedIn · PostMissing",
    ]);

    const cards = page.getByRole("button", { name: BUSINESS_CARDS });
    await act(() => cards.click());
    await expect.element(list).toHaveTextContent("1 missing");
    await expect.element(cards).toHaveAttribute("aria-pressed", "true");
    expect(update).toHaveBeenCalledTimes(1);
    expect(proposal.doc.checklist).toEqual([
      { done: true, id: "line-0", label: "Business Cards", postTypes: [] },
      {
        done: false,
        id: "social",
        label: "Social Media Assets",
        postTypes: ["instagram-post", "linkedin-post"],
      },
    ]);
  } finally {
    act(() => root.unmount());
    host.remove();
    localStorage.removeItem("board-brand:board");
    vi.restoreAllMocks();
  }
});

it("keeps a fault in the checklist out of the rest of the panel", async () => {
  const kit = {
    createdAt: "",
    doc: EMPTY_KIT,
    id: "kit",
    inherited: [],
    name: "Studio",
    parentId: null,
    parentName: null,
    resolvedDoc: EMPTY_KIT,
    updatedAt: "",
    version: 1,
    versionCount: 1,
    versionId: "v1",
  } as BrandKit;
  vi.spyOn(brandKitsApi, "list").mockResolvedValue([kit]);
  vi.spyOn(proposalsApi, "list").mockResolvedValue([summary({})]);
  // A record with no document: drawing it throws.
  vi.spyOn(proposalsApi, "get").mockResolvedValue({
    ...summary({}),
  } as ProposalRecord);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  localStorage.setItem("board-brand:board", "kit");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <SWRConfig value={{ provider: () => new Map() }}>
          <ActiveBrandProvider boardId="board">
            <BrandChecklist />
            <p>The rest of the panel</p>
          </ActiveBrandProvider>
        </SWRConfig>
      )
    );
    await expect
      .element(page.getByText("The deliverables checklist could not be shown."))
      .toBeVisible();
    await expect.element(page.getByText("The rest of the panel")).toBeVisible();
  } finally {
    act(() => root.unmount());
    host.remove();
    localStorage.removeItem("board-brand:board");
    vi.restoreAllMocks();
  }
});

it("says why there is no list: no proposal for the brand, or a failed request", async () => {
  const kit = {
    createdAt: "",
    doc: EMPTY_KIT,
    id: "kit",
    inherited: [],
    name: "Studio",
    parentId: null,
    parentName: null,
    resolvedDoc: EMPTY_KIT,
    updatedAt: "",
    version: 1,
    versionCount: 1,
    versionId: "v1",
  } as BrandKit;
  vi.spyOn(brandKitsApi, "list").mockResolvedValue([kit]);
  const list = vi
    .spyOn(proposalsApi, "list")
    .mockResolvedValue([summary({ brandKitId: "another" })]);
  localStorage.setItem("board-brand:board", "kit");
  const draw = async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(() =>
      root.render(
        <SWRConfig value={{ provider: () => new Map() }}>
          <ActiveBrandProvider boardId="board">
            <BrandChecklist />
          </ActiveBrandProvider>
        </SWRConfig>
      )
    );
    return () => {
      act(() => root.unmount());
      host.remove();
    };
  };
  let clear = await draw();
  try {
    await expect
      .element(page.getByText("No proposal names Studio as its brand kit."))
      .toBeVisible();
    clear();
    list.mockRejectedValue(new Error("Unauthorized"));
    clear = await draw();
    await expect
      .element(page.getByText("The proposal could not be read: Unauthorized"))
      .toBeVisible();
  } finally {
    clear();
    localStorage.removeItem("board-brand:board");
    vi.restoreAllMocks();
  }
});
