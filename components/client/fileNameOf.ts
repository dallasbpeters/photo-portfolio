/** What a file is called: its title, or the last part of its address. */
export const fileNameOf = (file: {
  title: string | null;
  url: string;
}): string =>
  file.title ||
  decodeURIComponent(file.url.split("?")[0]?.split("/").at(-1) ?? "File");
