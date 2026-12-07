import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    fs: { deny: [".env", ".env.*", "**/.git/**"] },
    port: 5190,
  },
});
