import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CollectionPublic } from "../../../components/admin/CollectionPublic";

const state = vi.hoisted(() => ({ on: false }));
const set = vi.hoisted(() =>
  vi.fn((_id: string, on: boolean) => {
    state.on = on;
    return Promise.resolve(on);
  })
);

vi.mock("../../../services/publicImagesApi", () => ({
  publicImagesApi: { get: () => Promise.resolve(state.on), set },
  publicImagesUrl: (id: string) =>
    `https://site.test/api/collections?images=${id}`,
}));

let host: HTMLDivElement;
let root: Root;

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });

beforeEach(() => {
  state.on = false;
  set.mockClear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it("turns a collection public and shows its address", async () => {
  act(() => root.render(<CollectionPublic collectionId="c1" />));
  await settle();
  expect(host.textContent).not.toContain("images=c1");
  const box = host.querySelector<HTMLInputElement>('input[type="checkbox"]');
  act(() => box?.click());
  await settle();
  expect(set).toHaveBeenCalledWith("c1", true);
  expect(host.textContent).toContain(
    "https://site.test/api/collections?images=c1"
  );
});
