const SIZE = 160;
const whitespace = /\s+/;

/** "Dana Ruiz" → "DR": the avatar's fallback when there is no picture. */
export const initialsOf = (name: string) =>
  name
    .trim()
    .split(whitespace)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

/**
 * A chosen photo as a small square JPEG data URL, centre-cropped to 160px,
 * so it fits in the account's image field without a separate file store.
 */
export function readProfilePicture(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = SIZE;
      canvas.height = SIZE;
      canvas
        .getContext("2d")
        ?.drawImage(
          image,
          (image.width - side) / 2,
          (image.height - side) / 2,
          side,
          side,
          0,
          0,
          SIZE,
          SIZE
        );
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file isn’t an image Pretext can read."));
    };
    image.src = url;
  });
}
