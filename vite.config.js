import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

// Copia os scripts "classic" para o dist no build.
function copyClassicScripts() {
  return {
    name: "copy-classic-scripts",
    apply: "build",
    closeBundle() {
      const outDir = resolve(process.cwd(), "dist");
      mkdirSync(resolve(outDir, "js"), { recursive: true });
      for (const f of ["main.js", "track.js", "admin.js"]) {
        copyFileSync(resolve(process.cwd(), "js", f), resolve(outDir, "js", f));
      }
    }
  };
}

export default defineConfig({
  base: "./",
  plugins: [copyClassicScripts()],
  build: {
    outDir: "dist",
    target: "es2018",
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), "index.html"),
        admin: resolve(process.cwd(), "admin.html"),
      },
    },
  },
  server: {
    headers: {
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()"
    },
    // Em desenvolvimento, /api responde no servidor local (node server.js).
    proxy: {
      "/api": { target: "http://127.0.0.1:3344", changeOrigin: true },
    },
  },
  preview: {
    // Igual em preview do build: o proxy aponta para a API local.
    proxy: {
      "/api": { target: "http://127.0.0.1:3344", changeOrigin: true },
    },
  },
});
