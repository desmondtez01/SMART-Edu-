import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // One shared icon chunk instead of dozens of tiny per-icon files, and merge other
        // tiny shared modules so lazy-loaded portals don't fan out into many requests.
        manualChunks: (id) => (id.includes("node_modules/lucide-react") ? "icons" : undefined),
        experimentalMinChunkSize: 6000,
      },
    },
  },
});
