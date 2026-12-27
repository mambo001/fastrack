import process from "process";
import { defineConfig } from "vite";

import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => ({
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : 60_001,
  },
  plugins: [
    react(),
    VitePWA({
      // A new deploy is picked up in the background and the open page reloads
      // itself once the new files are cached.
      registerType: "autoUpdate",
      // The manifest stays a plain file in public/.
      manifest: false,
      workbox: {
        // Everything the app needs to start offline. Only the latin fonts are
        // precached; other scripts load on demand.
        globPatterns: [
          "index.html",
          "manifest.json",
          "favicon.svg",
          "*.png",
          "assets/*.{js,css}",
          "assets/roboto-latin-{300,400,500,700}-normal-*.woff2",
        ],
        cleanupOutdatedCaches: true,
        importScripts: ["legacy-rescue.js"],
      },
    }),
  ],
  build: {
    outDir: "dist",
    assetsDir: "assets",
  },
  // GitHub Pages serves the app from /fastrack/.
  base: mode === "development" ? "/" : "/fastrack/",
}));
