/** A section's link: an anchor on the page, or a web or mail address. */
export const sectionHref = (value: string) => {
  if (value.startsWith("#")) {
    return value;
  }
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:"].includes(url.protocol)
      ? url.href
      : "";
  } catch {
    return "";
  }
};
