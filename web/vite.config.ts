import { readFileSync, rmSync, writeFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

// TRYOUT=1 builds the private try-out page: relative paths, no service worker, no store scripts.
const tryout = !!process.env.TRYOUT;

export default defineConfig({
  base: tryout ? "./" : "/",
  define: { __TRYOUT__: JSON.stringify(tryout) },
  build: { outDir: tryout ? "dist-tryout" : "dist", chunkSizeWarningLimit: 1200, modulePreload: false,
    rolldownOptions: { output: tryout ? { format: "iife", entryFileNames: "assets/game.js" } : { codeSplitting: { groups: [{ name: "three", test: (id: string) => id.includes("/node_modules/three/") }] } } } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: tryout,
      registerType: "autoUpdate",
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,ico,woff2,wasm,json,bin}"],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        runtimeCaching: [
          // a recorded line is kept once it has been heard, so it's there without internet too
          { urlPattern: /\/voice\/[0-9a-z]+\.mp3$/, handler: "CacheFirst", options: { cacheName: "voice", expiration: { maxEntries: 2000 }, cacheableResponse: { statuses: [200] } } },
          { urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i, handler: "CacheFirst", options: { cacheName: "google-fonts-cache", expiration: { maxEntries: 10, maxAgeSeconds: 31536000 }, cacheableResponse: { statuses: [0, 200] } } },
          { urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i, handler: "CacheFirst", options: { cacheName: "gstatic-fonts-cache", expiration: { maxEntries: 10, maxAgeSeconds: 31536000 }, cacheableResponse: { statuses: [0, 200] } } },
        ],
      },
      manifest: {
        name: "Little One",
        short_name: "Little One",
        description: "Look after one child from the first week to the teenage years, in realistic 3D.",
        start_url: "/",
        display: "standalone",
        orientation: "any",
        min_viewport_width: 320,
        background_color: "#fbf7f1",
        theme_color: "#fbf7f1",
        icons: [
          { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      } as Record<string, unknown>,
    }),
    tryout && {
      name: "tryout-page",
      transformIndexHtml: { order: "post", handler: (html: string) => html.replace(/\s*<!-- store -->[\s\S]*?<!-- \/store -->/g, "").replace(/<script type="module" crossorigin/g, "<script defer").replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"').replace(/<title>[^<]*<\/title>/, '<title>Little One</title>\n    <meta name="claude:search" content="Little One is a 3D game about raising one invented child from the first week to eighteen. You feed, change, bathe, comfort and talk with the child, and see them grow a little each morning. A realistic baby care and parenting simulator, also a virtual child or life simulation game." />') },
      closeBundle() {
        writeFileSync("dist-tryout/body.txt", readFileSync("public/body.bin").toString("base64"));
        for (const f of ["body.bin", "icon.svg", "icon-192.png", "icon-512.png"]) rmSync(`dist-tryout/${f}`, { force: true });
      },
    },
  ],
  test: { environment: "jsdom", globals: true, setupFiles: "./src/test/setup.ts" },
});
