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
import { BrandChecklist } from "../../../../src/boards/brand/BrandChecklist";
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
  proposalsApi,
} from "../../../../src/services/proposalService";

it("ticks a line the kit answers, and links another to the selected frame", async () => {
  const withLogo = { ...EMPTY_KIT, logos: [{} as never] };
  const kit: BrandKit = {
    createdAt: "",
    doc: withLogo,
    id: "kit",
    inherited: [],
    name: "Studio",
    parentId: null,
    parentName: null,
    resolvedDoc: withLogo,
    updatedAt: "",
    version: 1,
    versionCount: 1,
    versionId: "v1",
  };
  const base = {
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
  } as const;
  let proposal = {
    ...base,
    doc: sanitizeProposalDoc({
      ...DEFAULT_PROPOSAL_DOC,
      packages: [
        { id: "a", includes: ["Logo suite", "Business Cards"], name: "A" },
      ],
    }),
  } as ProposalRecord;
  vi.spyOn(brandKitsApi, "list").mockResolvedValue([kit]);
  vi.spyOn(brandSharingApi, "load").mockResolvedValue({
    clients: [],
    decks: [],
    tools: null,
  });
  vi.spyOn(clientBrandsApi, "stationery").mockResolvedValue([]);
  vi.spyOn(brandKitsApi, "get").mockResolvedValue(kit);
  vi.spyOn(proposalsApi, "list").mockResolvedValue([base]);
  vi.spyOn(proposalsApi, "get").mockImplementation(async () => proposal);
  vi.spyOn(proposalsApi, "update").mockImplementation((_, input) => {
    proposal = { ...proposal, doc: sanitizeProposalDoc(input.doc) };
    return Promise.resolve(proposal);
  });
  localStorage.setItem("board-brand:board", "kit");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const board = {
    frames: [{ id: "f1", label: "Card front" }],
    id: "board",
    selectedFrame: { id: "f1", label: "Card front" },
  };
  try {
    await act(() =>
      root.render(
        <SWRConfig value={{ provider: () => new Map() }}>
          <ActiveBrandProvider boardId="board">
            <BrandChecklist board={board} />
          </ActiveBrandProvider>
        </SWRConfig>
      )
    );
    const list = page.getByRole("region", { name: "Deliverables" });
    await expect.element(list).toHaveTextContent("1 missing");
    await expect.element(list).toHaveTextContent("Brand kit: Logos");

    await act(() =>
      page.getByRole("button", { name: 'Link "Business Cards"' }).click()
    );
    await act(() =>
      page.getByRole("menuitem", { name: "Link to Card front" }).click()
    );
    await expect.element(list).toHaveTextContent("All 2 here");
    await expect.element(list).toHaveTextContent("Frame: Card front");
    await expect.element(list).not.toHaveTextContent("another board");
    expect(proposal.doc.checklist?.[1]?.source).toEqual({
      boardId: "board",
      itemId: "f1",
      kind: "frame",
      label: "Card front",
    });
  } finally {
    act(() => root.unmount());
    host.remove();
    localStorage.removeItem("board-brand:board");
    vi.restoreAllMocks();
  }
});

it("ticks a line the brand's deliverables answer: a card design", async () => {
  const kit: BrandKit = {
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
  };
  const base = {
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
  } as const;
  const proposal = {
    ...base,
    doc: sanitizeProposalDoc({
      ...DEFAULT_PROPOSAL_DOC,
      packages: [
        { id: "a", includes: ["Business Cards", "Pitch deck"], name: "A" },
      ],
    }),
  } as ProposalRecord;
  vi.spyOn(brandKitsApi, "list").mockResolvedValue([kit]);
  vi.spyOn(brandSharingApi, "load").mockResolvedValue({
    clients: [],
    decks: [{ boardId: "b", id: "d", kind: "card", name: "Card" }],
    tools: null,
  });
  vi.spyOn(clientBrandsApi, "stationery").mockResolvedValue([]);
  vi.spyOn(brandKitsApi, "get").mockResolvedValue(kit);
  vi.spyOn(proposalsApi, "list").mockResolvedValue([base]);
  vi.spyOn(proposalsApi, "get").mockResolvedValue(proposal);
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
    await expect.element(list).toHaveTextContent("1 missing");
    await expect
      .element(list)
      .toHaveTextContent("Brand deliverables: Business cards");
    await expect
      .element(list)
      .toHaveTextContent("No Slide decks in the brand deliverables yet");
  } finally {
    act(() => root.unmount());
    host.remove();
    localStorage.removeItem("board-brand:board");
    vi.restoreAllMocks();
  }
});
