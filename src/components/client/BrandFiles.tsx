import { Download } from "lucide-react";
import useSWR from "swr";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { optimizedImageSrc } from "../OptimizedImage";
import { downloadHref } from "./downloadHref";

const nameOf = (file: { title: string | null; url: string }): string =>
  file.title ||
  decodeURIComponent(file.url.split("?")[0]?.split("/").at(-1) ?? "File");

/** Every file in the brand, to look at and to keep. */
export function BrandFiles({ kitId }: { kitId: string }) {
  const { data, error } = useSWR(["client-brand-files", kitId], () =>
    clientBrandsApi.files(kitId)
  );
  let note = "Loading the files…";
  if (error) {
    note = "The files couldn't be loaded.";
  } else if (data) {
    note =
      data.length === 0
        ? "No files yet."
        : `${data.length} ${data.length === 1 ? "file" : "files"}`;
  }
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <h2 className="client-area__title">Files</h2>
        <p className="client-portal__note">{note}</p>
      </header>
      <ul className="client-portal__grid">
        {data?.map((file) => (
          <li className="client-area__item" key={file.url}>
            {file.kind === "video" ? (
              // biome-ignore lint/a11y/useMediaCaption: a library clip, which has no captions file
              <video
                className="client-portal__thumb"
                controls
                preload="metadata"
                src={file.url}
              />
            ) : (
              <a href={file.url} rel="noopener" target="_blank">
                <img
                  alt={nameOf(file)}
                  className="client-portal__thumb"
                  height={240}
                  loading="lazy"
                  src={optimizedImageSrc(file.url, 640)}
                  width={320}
                />
              </a>
            )}
            <a className="client-area__file" href={downloadHref(file.url)}>
              <span>{nameOf(file)}</span>
              <Download aria-hidden size={14} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
