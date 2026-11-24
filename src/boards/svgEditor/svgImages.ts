/**
 * Images through a saved SVG.
 *
 * In the editor an image is a link to where it is hosted. The board draws
 * an SVG as a picture, and a picture can't load anything from a link, so on
 * save each linked image is also packed into the file, with its link kept
 * beside it as data-href. Reopening puts the link back.
 */

const XLINK = "http://www.w3.org/1999/xlink";
const LINK_ATTR = "data-href";
const WEB = /^https?:\/\//i;

const hrefOf = (image: Element): string =>
  image.getAttribute("href") ?? image.getAttributeNS(XLINK, "href") ?? "";

const setHref = (image: Element, href: string) => {
  image.setAttribute("href", href);
  image.removeAttributeNS(XLINK, "href");
};

/** Each packed image back to its link, before the editor reads the file. */
export const imagesToLinks = (svg: string): string => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) {
    return svg;
  }
  const linked = Array.from(doc.querySelectorAll(`image[${LINK_ATTR}]`));
  if (linked.length === 0) {
    return svg;
  }
  for (const image of linked) {
    setHref(image, image.getAttribute(LINK_ATTR) ?? hrefOf(image));
  }
  return new XMLSerializer().serializeToString(doc);
};

const dataUrlOf = async (url: string): Promise<string | null> => {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) {
      return null;
    }
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

/**
 * Every linked image packed in, its link kept as data-href. One that can't
 * be fetched (a host that refuses other sites) stays a link: it shows in
 * the editor but not in the board's picture of the file.
 */
export const packImages = async (svg: string): Promise<string> => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) {
    return svg;
  }
  const images = Array.from(doc.querySelectorAll("image")).filter((image) =>
    WEB.test(hrefOf(image))
  );
  if (images.length === 0) {
    return svg;
  }
  await Promise.all(
    images.map(async (image) => {
      const url = hrefOf(image);
      const data = await dataUrlOf(url);
      if (data) {
        image.setAttribute(LINK_ATTR, url);
        setHref(image, data);
      }
    })
  );
  return new XMLSerializer().serializeToString(doc);
};
