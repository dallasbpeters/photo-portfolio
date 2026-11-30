import { describe, expect, it } from "vitest";
import { tidySvg, titleOf } from "../../../../src/boards/svgEditor/svgTidy";

const parse = (svg: string) =>
  new DOMParser().parseFromString(svg, "image/svg+xml")
    .documentElement as unknown as SVGSVGElement;

describe("tidySvg", () => {
  it("takes out values SVG does not accept, and keeps the paint", () => {
    const root = parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="none" stroke-width="none" font-size="none" stroke-dasharray="" style="mix-blend-mode: normal"><path d="M0 0H1" fill="#020402" stroke="none" stroke-width="1.6" stroke-linejoin="round"/><path d="M0 0H1" fill="#00ab8b" stroke="#00ab8b" stroke-width="0.79"/></g></svg>`
    );
    tidySvg(root, null);
    const group = root.querySelector("g");
    expect(group?.getAttribute("fill")).toBe("none");
    expect(group?.getAttribute("stroke")).toBe("none");
    expect(group?.hasAttribute("stroke-width")).toBe(false);
    expect(group?.hasAttribute("font-size")).toBe(false);
    expect(group?.hasAttribute("stroke-dasharray")).toBe(false);
    expect(group?.hasAttribute("style")).toBe(false);
    const [plain, stroked] = root.querySelectorAll("path");
    expect(plain?.getAttribute("fill")).toBe("#020402");
    expect(plain?.hasAttribute("stroke-width")).toBe(false);
    expect(plain?.hasAttribute("stroke-linejoin")).toBe(false);
    expect(stroked?.getAttribute("stroke-width")).toBe("0.79");
  });

  it("writes the file's title back", () => {
    const source = parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><title>Pretex[t]</title></svg>`
    );
    const root = parse(`<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>`);
    tidySvg(root, titleOf(source));
    expect(root.firstElementChild?.tagName).toBe("title");
    expect(root.firstElementChild?.textContent).toBe("Pretex[t]");
    expect(root.getAttribute("role")).toBe("img");
  });

  it("replaces an old title with the new name", () => {
    const root = parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><title>Old</title><g/></svg>`
    );
    tidySvg(root, "Pretext on dark");
    const titles = root.querySelectorAll("title");
    expect(titles).toHaveLength(1);
    expect(titles[0]?.textContent).toBe("Pretext on dark");
  });

  it("writes attributes in order, namespaces first", () => {
    const root = parse(
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="2" viewBox="0 0 2 2" height="2"><image y="0" xlink:href="a.png" x="0" height="1" width="1"/></svg>`
    );
    tidySvg(root, null);
    const names = (el: Element) => [...el.attributes].map((a) => a.name);
    expect(names(root)).toEqual([
      "xmlns",
      "xmlns:xlink",
      "height",
      "viewBox",
      "width",
    ]);
    const image = root.querySelector("image");
    expect(names(image as Element)).toEqual([
      "height",
      "width",
      "x",
      "xlink:href",
      "y",
    ]);
    expect(image?.getAttributeNS("http://www.w3.org/1999/xlink", "href")).toBe(
      "a.png"
    );
    const text = new XMLSerializer().serializeToString(root);
    expect(text.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(
      true
    );
  });
});
