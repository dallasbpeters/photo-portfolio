import { expect, it } from "vitest";
import { handBackUrl } from "../../../app/spa-pages/DesktopSignInPage";

/** The page only ever hands a session to the app's own local port. */

it("sends the session and the state to the app's local port", () => {
  const url = new URL(
    handBackUrl("?port=51234&state=abc", { token: "t.o.k" }) ?? ""
  );
  expect(url.origin).toBe("http://127.0.0.1:51234");
  expect(url.pathname).toBe("/done");
  expect(url.searchParams.get("state")).toBe("abc");
  expect(url.searchParams.get("token")).toBe("t.o.k");
});

it("sends back why it failed", () => {
  const url = new URL(
    handBackUrl("?port=51234&state=abc", { error: "Not allowed" }) ?? ""
  );
  expect(url.searchParams.get("error")).toBe("Not allowed");
  expect(url.searchParams.has("token")).toBe(false);
});

it("refuses a link without a real port or a state", () => {
  expect(handBackUrl("?port=evil.com&state=abc", { token: "t" })).toBeNull();
  expect(handBackUrl("?port=99999&state=abc", { token: "t" })).toBeNull();
  expect(handBackUrl("?port=51234", { token: "t" })).toBeNull();
  expect(handBackUrl("", { token: "t" })).toBeNull();
});
