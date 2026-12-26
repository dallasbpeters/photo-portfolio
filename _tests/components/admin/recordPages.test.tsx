import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "../../../components/admin/ConfirmProvider";
import { ProposalsPanel } from "../../../components/admin/ProposalsPanel";
import { useRecordPage } from "../../../components/admin/useRecordPage";
import { proposalsApi } from "../../../services/proposalService";
import { MemoryRouter, useLocation } from "../../support/nextRouter";

/**
 * Proposals, reviews, resumes and site pages: a list page, and each one on
 * a page of its own (/admin/<section>/<slug>) that loads only that one.
 */

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  vi.restoreAllMocks();
});

const mount = async (ui: React.ReactNode, at = "/") => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <MemoryRouter initialEntries={[at]}>
          <ConfirmProvider>{ui}</ConfirmProvider>
        </MemoryRouter>
      </SWRConfig>
    );
    await new Promise((done) => setTimeout(done, 30));
  });
};

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function Opened({
  load,
}: {
  load: (slug: string) => Promise<{ slug: string }>;
}) {
  const record = useRecordPage("acme", load, {
    listHref: "/admin/proposals",
    what: "the proposal",
  });
  return (
    <>
      <p data-testid="record">{record?.slug ?? "loading"}</p>
      <Where />
    </>
  );
}

describe("the proposals list", () => {
  it("links each proposal to its own page", async () => {
    vi.spyOn(proposalsApi, "list").mockResolvedValue([
      {
        clientName: "",
        id: "1",
        sent: false,
        slug: "acme",
        status: "draft",
        title: "Acme",
      },
    ] as never);
    await mount(<ProposalsPanel />, "/admin/proposals");
    const link = [...(host?.querySelectorAll("a") ?? [])].find((a) =>
      a.textContent?.includes("Acme")
    );
    expect(link?.getAttribute("href")).toBe("/admin/proposals/acme");
  });
});

describe("a record's own page", () => {
  it("loads that one record", async () => {
    const load = vi.fn(async (slug: string) => ({ slug }));
    await mount(<Opened load={load} />, "/admin/proposals/acme");
    expect(load).toHaveBeenCalledWith("acme");
    expect(host?.querySelector("[data-testid=record]")?.textContent).toBe(
      "acme"
    );
  });

  it("goes back to the list when the record can't be had", async () => {
    const load = vi.fn(() => Promise.reject(new Error("Not found")));
    await mount(<Opened load={load} />, "/admin/proposals/acme");
    expect(host?.querySelector("[data-testid=where]")?.textContent).toBe(
      "/admin/proposals"
    );
  });
});
