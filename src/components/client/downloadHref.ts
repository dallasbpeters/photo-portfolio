const BLOB_HOST = /\.public\.blob\.vercel-storage\.com$/;

/**
 * An address that saves a file instead of opening it. A link's own `download`
 * does nothing for a file on another host; the blob store has its own ask.
 */
export const downloadHref = (url: string): string => {
  if (!URL.canParse(url)) {
    return url;
  }
  const address = new URL(url);
  if (BLOB_HOST.test(address.hostname)) {
    address.searchParams.set("download", "1");
  }
  return address.toString();
};
