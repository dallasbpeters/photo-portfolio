import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReviewScreen } from "../../../../config/review.js";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * A review screen behind a login: the first capture asks for the sign-in,
 * seals it, signs in and captures; the next one on that site is one click.
 */

const seal = vi.fn(() =>
  Promise.resolve({ sealedLogin: "sealed-1", username: "test@viask.ai" })
);
const capture = vi.fn(() =>
  Promise.resolve({
    image: {
      height: 1200,
      url: "https://blob.example/reviews/a.png",
      width: 1440,
    },
  })
);
vi.mock("../../../../src/services/browserService", () => ({
  browserApi: { capture, seal },
}));

const { SignedInCaptureButton } = await import(
  "../../../../src/components/admin/SignedInCaptureButton"
);

const URL = "https://pretext.viask.ai/manuscripts/glm-trial/review";
const screen = {
  id: "s1",
  image: null,
  marks: [],
  pins: [],
  sourceUrl: URL,
  title: "Reviewer response",
  viewport: "desktop",
} as unknown as ReviewScreen;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
const onChange = vi.fn();

beforeEach(async () => {
  localStorage.clear();
  seal.mockClear();
  capture.mockClear();
  onChange.mockClear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() =>
    root?.render(
      <SignedInCaptureButton
        live={{ current: screen }}
        onChange={onChange}
        slug="pretext"
        url={URL}
      />
    )
  );
});

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
});

const button = (text: string) =>
  [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text)
  );

const type = (id: string, value: string) =>
  act(() => {
    const input = document.getElementById(id) as HTMLInputElement;
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));

it("asks for the sign-in once, then captures signed in", async () => {
  await act(() => button("Capture signed in")?.click());
  await settle();
  expect(document.body.textContent).toContain("Sign in to pretext.viask.ai");

  await type("signed-in-login-url", "https://pretext.viask.ai/login");
  await type("signed-in-username", "test@viask.ai");
  await type("signed-in-password", "secret");
  await act(() => button("Sign in and capture")?.click());
  await settle();

  expect(seal).toHaveBeenCalledWith({
    loginUrl: "https://pretext.viask.ai/login",
    password: "secret",
    username: "test@viask.ai",
  });
  expect(capture).toHaveBeenCalledWith({
    for: "review",
    sealedLogin: "sealed-1",
    slug: "pretext",
    url: URL,
    viewport: "desktop",
  });
  expect(onChange).toHaveBeenCalled();
  expect(
    localStorage.getItem("review-signed-in-login:pretext.viask.ai")
  ).not.toContain("secret");

  // Again: no questions, straight to the capture.
  await act(() => button("Capture signed in")?.click());
  await settle();
  expect(seal).toHaveBeenCalledTimes(1);
  expect(capture).toHaveBeenCalledTimes(2);
});
