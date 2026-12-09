import { expect, it } from "vitest";
import { isPostUrl } from "../../../../../apps/unruly/src/drafts/postLink";

/** A post's link, kept with its draft: LinkedIn or Substack, https only. */

it("takes a LinkedIn or Substack post link", () => {
  for (const url of [
    "https://www.linkedin.com/posts/dallas_robotics-activity-123",
    "https://linkedin.com/feed/update/urn:li:activity:123/",
    "https://substack.com/@dallas/note/c-123",
    "https://unruly.substack.com/p/a-post",
  ]) {
    expect(isPostUrl(url), url).toBe(true);
  }
});

it("refuses anything else", () => {
  for (const url of [
    "http://www.linkedin.com/posts/x",
    "https://evil.example/linkedin.com/x",
    "https://www.linkedin.com.evil.example/x",
    "javascript:alert(1)",
    "https://www.linkedin.com/",
  ]) {
    expect(isPostUrl(url), url).toBe(false);
  }
});
