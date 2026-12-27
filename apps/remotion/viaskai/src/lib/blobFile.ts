/** What a player needs to jump around in a file, passed on as it came. */
const PASSED_ON = [
  "accept-ranges",
  "content-length",
  "content-range",
  "content-type",
  "etag",
];

/** The first and last byte a player asked for, or null when it can't have them. */
export const wantedPart = (
  range: string,
  size: number
): { end: number; start: number } | null => {
  const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(range) ?? [];
  if (!(first || last)) {
    return null;
  }
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  return start <= end ? { end, start } : null;
};

/** Lets through only the bytes from start to end. */
const cut = (start: number, end: number) => {
  let at = 0;
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      const from = Math.max(0, start - at);
      const to = end + 1 - at;
      if (from < chunk.length) {
        controller.enqueue(chunk.subarray(from, to));
      }
      at += chunk.length;
      if (at > end) {
        controller.terminate();
      }
    },
  });
};

/**
 * Hands out a file from the app's private storage, whole or the part the
 * player asked for. The storage key stays on the server.
 *
 * Phones only play a video that comes in parts, so when the storage won't
 * give a part, it is cut from the whole file here.
 */
export const blobFile = async (
  request: Request,
  url: string,
  token: string,
  headers: Record<string, string>
): Promise<Response> => {
  const range = request.headers.get("range");
  const read = (part: Record<string, string>) =>
    fetch(url, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, ...part },
    });
  let file = await read(range ? { Range: range } : {});
  if (range && file.status === 416) {
    file = await read({});
  }

  const answer = new Headers({
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  for (const name of PASSED_ON) {
    const value = file.headers.get(name);
    if (value) {
      answer.set(name, value);
    }
  }
  if (!file.ok) {
    answer.set("Cache-Control", "no-store");
  }

  const size = Number(file.headers.get("content-length"));
  if (!(range && file.status === 200 && file.body && size)) {
    return new Response(file.body, { headers: answer, status: file.status });
  }

  const part = wantedPart(range, size);
  if (!part) {
    await file.body.cancel();
    answer.delete("content-length");
    answer.set("Cache-Control", "no-store");
    answer.set("content-range", `bytes */${size}`);
    return new Response(null, { headers: answer, status: 416 });
  }
  const { end, start } = part;
  answer.set("accept-ranges", "bytes");
  answer.set("content-length", String(end - start + 1));
  answer.set("content-range", `bytes ${start}-${end}/${size}`);
  return new Response(file.body.pipeThrough(cut(start, end)), {
    headers: answer,
    status: 206,
  });
};
