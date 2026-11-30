import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  root: resolve(__dirname, "extension"),
  publicDir: resolve(__dirname, "extension/public"),
  base: "./",
  envDir: __dirname,
  plugins: [react(), tailwindcss()],
  build: {
    target: "es2022",
    outDir: resolve(__dirname, "dist-extension"),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        sidepanel: resolve(__dirname, "extension/sidepanel.html"),
        background: resolve(__dirname, "extension/background.ts"),
      },
      output: {
        entryFileNames: (chunkInfo) =>
          chunkInfo.name === "background" ? "background.js" : "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
