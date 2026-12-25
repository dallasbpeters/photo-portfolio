/**
 * The image optimizer's settings, shared by next.config.ts (which configures
 * the optimizer behind /_vercel/image) and the tests that keep the client's
 * URLs inside them. A width or quality the optimizer was not told about is
 * refused with a 400: a broken picture on the live site only.
 */
export const OPTIMIZER_DEVICE_SIZES = [640, 750, 828, 1080, 1200, 1920, 2048];
export const OPTIMIZER_IMAGE_SIZES = [256, 384];
export const OPTIMIZER_QUALITIES = [50, 75, 80, 85, 90];
export const OPTIMIZER_REMOTE_HOSTS = [
  "*.public.blob.vercel-storage.com",
  "images.unsplash.com",
  "picsum.photos",
  "fastly.picsum.photos",
  "i.pinimg.com",
];
