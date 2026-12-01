import { describe, expect, it } from "vitest";
import { EMPTY_KIT } from "../../config/brandKit.js";
import {
  signatureHtml,
  signatureLogoPath,
  signatureLogoSize,
  signatureLookOf,
  signatureText,
} from "../../config/emailSignature.js";

const doc = {
  ...EMPTY_KIT,
  palette: [
    { name: "Primary", role: "button", value: "#0d23bd" },
    { name: "Mint", role: "accent", value: "#00ab8c" },
    { name: "Ink", role: "ink", value: "#020402" },
    { name: "Muted Ink", role: "muted-text", value: "#2c312b" },
  ],
  typefaces: [{ name: "Geist", role: "body" }],
} as unknown as typeof EMPTY_KIT;

const STRIPPED = /<style|class=|<div|<svg|data:|<script/i;

const fields = {
  email: "vin@example.com",
  name: "Vin <Admin> & Co",
  phone: "+1 (555) 010-0199",
  title: "Founder",
  website: "https://pretext.viask.ai/",
};

describe("email signature", () => {
  const look = signatureLookOf(doc, "Pretext", {
    height: 48,
    url: "https://x.test/brand/id/email-logo.png",
    width: 144,
  });

  it("reads link, rule, ink and muted colors from the roles", () => {
    expect(look).toMatchObject({
      accent: "#0d23bd",
      font: "Geist",
      ink: "#020402",
      muted: "#2c312b",
      rule: "#00ab8c",
    });
  });

  it("is tables and inline styles only", () => {
    const html = signatureHtml(fields, look);
    expect(html.startsWith("<table")).toBe(true);
    expect(html).not.toMatch(STRIPPED);
    expect(html).toContain('width="144" height="48"');
    expect(html).toContain('href="tel:+15550100199"');
    expect(html).toContain(">pretext.viask.ai</a>");
  });

  it("escapes what people type", () => {
    const html = signatureHtml(fields, look);
    expect(html).toContain("Vin &lt;Admin&gt; &amp; Co");
    expect(html).not.toContain("<Admin>");
  });

  it("drops empty lines and the logo when there is none", () => {
    const html = signatureHtml(
      { ...fields, phone: "", title: "" },
      { ...look, logo: null }
    );
    expect(html).not.toContain("<img");
    expect(html).not.toContain("tel:");
    expect(signatureText({ ...fields, title: " " })).toBe(
      "Vin <Admin> & Co\n+1 (555) 010-0199\nvin@example.com\npretext.viask.ai"
    );
  });

  it("sizes the logo 48 tall, at most 160 wide, and serves it by id", () => {
    expect(signatureLogoSize(300, 100)).toEqual({ height: 48, width: 144 });
    expect(signatureLogoSize(1000, 100).width).toBe(160);
    expect(signatureLogoPath("abc")).toBe("/brand/abc/email-logo.png");
  });
});
