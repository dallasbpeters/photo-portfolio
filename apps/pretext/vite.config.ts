import { devOverlaySourcePlugin } from "@rolemodel/dev-overlay/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), devOverlaySourcePlugin({ sourceRoot: "src" })],
});
