/**
 * What fal's own pages say each endpoint a cover uses will take, read on
 * January 1, 2027 (fal.ai/models/<endpoint>/llms.txt). Every request a cover
 * can lead to is held to this, since a made-up answer accepts anything.
 *
 * `colors` is the one rule its pages leave out: fal refused an eleventh.
 */

type Body = Record<string, unknown>;
type Rule = (value: unknown, body: Body) => boolean;

interface Contract {
  fields: Record<string, Rule>;
  required: readonly string[];
}

const oneOf =
  (...values: unknown[]): Rule =>
  (value) =>
    values.includes(value);

const words =
  (min: number, max: number): Rule =>
  (value) =>
    typeof value === "string" && value.length >= min && value.length <= max;

const pictures =
  (max: number, types: RegExp): Rule =>
  (value) =>
    Array.isArray(value) &&
    value.length >= 1 &&
    value.length <= max &&
    value.every(
      (url) =>
        typeof url === "string" && url.startsWith("https://") && types.test(url)
    );

const isRgb: Rule = (value) => {
  const color = value as Record<string, number>;
  return (
    Object.keys(color).sort().join() === "b,g,r" &&
    Object.values(color).every((n) => Number.isInteger(n) && n >= 0 && n <= 255)
  );
};

const colors: Rule = (value, body) =>
  Array.isArray(value) &&
  value.length <= 10 &&
  value.every((color) => isRgb(color, body));

/** Sides in sixteens, none over 3840, 3:1 at most, and a range of areas. */
const gptSize: Rule = (value) => {
  const { height: h, width: w } = value as { height: number; width: number };
  return (
    h % 16 === 0 &&
    w % 16 === 0 &&
    Math.max(h, w) <= 3840 &&
    Math.max(h, w) / Math.min(h, w) <= 3 &&
    h * w >= 655_360 &&
    h * w <= 8_294_400
  );
};

const READABLE = /\.(?:jpe?g|png|webp)(?:\?|$)/i;

const gpt = {
  image_size: gptSize,
  num_images: oneOf(1),
  output_compression: ((value, body) =>
    Number(value) >= 0 &&
    Number(value) <= 100 &&
    ["jpeg", "webp"].includes(String(body.output_format))) as Rule,
  prompt: words(1, 32_000),
  quality: oneOf("auto", "low", "medium", "high", "xhigh", "max"),
};

const nano = {
  aspect_ratio: oneOf(
    ...["auto", "21:9", "16:9", "3:2", "4:3", "5:4", "1:1", "4:5", "3:4"],
    ...["2:3", "9:16", "4:1", "1:4", "8:1", "1:8"]
  ),
  num_images: oneOf(1, 2, 3, 4),
  output_format: oneOf("jpeg", "png", "webp"),
  prompt: words(3, 50_000),
  resolution: oneOf("1K", "2K", "4K", "8K"),
};

const recraft = {
  background_color: isRgb,
  colors,
  image_size: oneOf(
    ...["square_hd", "square", "portrait_4_3", "portrait_16_9"],
    ...["landscape_4_3", "landscape_16_9"]
  ),
  prompt: words(1, 10_000),
};

export const FAL_CONTRACTS: Record<string, Contract> = {
  "fal-ai/recraft/v4.1/pro/text-to-vector": {
    fields: recraft,
    required: ["prompt"],
  },
  "fal-ai/recraft/v4.1/text-to-vector": {
    fields: recraft,
    required: ["prompt"],
  },
  "fal-ai/recraft/vectorize": {
    fields: {
      image_url: (value) => typeof value === "string" && READABLE.test(value),
    },
    required: ["image_url"],
  },
  "google/nano-banana-3": { fields: nano, required: ["prompt"] },
  "google/nano-banana-3/edit": {
    fields: { ...nano, image_urls: pictures(14, READABLE) },
    required: ["prompt", "image_urls"],
  },
  "openai/gpt-image-2.6/sunburst/edit": {
    fields: {
      ...gpt,
      image_urls: pictures(16, READABLE),
      // No "svg" here, though the one below has it.
      output_format: oneOf("jpeg", "png", "webp", "gif"),
    },
    required: ["prompt", "image_urls"],
  },
  "openai/gpt-image-2.6/sunburst/text-to-image": {
    fields: {
      ...gpt,
      output_format: oneOf("jpeg", "png", "webp", "gif", "svg"),
    },
    required: ["prompt"],
  },
  "recraft/v4/style/text-to-vector": {
    fields: { ...recraft, image_urls: pictures(10, READABLE) },
    required: ["prompt", "image_urls"],
  },
};

/** What fal would refuse a request for, field by field. Empty is accepted. */
export const falRefuses = (endpoint: string, body: Body): string[] => {
  const contract = FAL_CONTRACTS[endpoint];
  if (!contract) {
    return [`${endpoint} is not an endpoint a cover is known to use`];
  }
  const missing = contract.required.filter((name) => !(name in body));
  const wrong = Object.entries(body).filter(
    ([name, value]) => !contract.fields[name]?.(value, body)
  );
  return [
    ...missing.map((name) => `${name} is missing`),
    ...wrong.map(([name, value]) => `${name}: ${JSON.stringify(value)}`),
  ];
};
