const { BUILD_DIR } = require("./build-dir.mjs");

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_GOOGLE_CLIENT_ID:
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ||
      process.env.VITE_GOOGLE_CLIENT_ID?.trim() ||
      process.env.GOOGLE_CLIENT_ID?.trim() ||
      "",
  },
  // Include the Remotion bundle in the API route
  outputFileTracingIncludes: {
    "/api/render": [
      `./${BUILD_DIR}/**/*`,
      "./render.ts",
      "./ensure-browser.ts",
    ],
  },
  reactStrictMode: true,
};

module.exports = nextConfig;
