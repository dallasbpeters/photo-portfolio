import { expect, it } from "vitest";
import { cleanHref } from "../../config/conceptLink.js";
import { cleanElement } from "../../config/reviewConcept.js";

it("keeps a component's link only when it is a safe address", () => {
  expect(cleanHref("#mission")).toBe("#mission");
  expect(cleanHref("/about")).toBe("/about");
  expect(cleanHref("https://viaskai.com")).toBe("https://viaskai.com/");
  expect(cleanHref("mailto:hi@example.com")).toBe("mailto:hi@example.com");
  expect(cleanHref("javascript:alert(1)")).toBe("");
  expect(cleanHref("//evil.example")).toBe("");
  const button = cleanElement({
    href: "https://example.com",
    kind: "button",
    newTab: true,
    text: "Book",
  });
  expect(button).toMatchObject({ href: "https://example.com/", newTab: true });
  expect(cleanElement({ href: "javascript:x", kind: "button" }).href).toBe(
    undefined
  );
});
