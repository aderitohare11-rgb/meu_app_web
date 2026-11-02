// ===== Servidor local da API (espelha as funções do Vercel em /api) — ESM =====
// Uso: node server.js  (porta 3344)
// O Vite faz proxy de /api para cá — ver vite.config.js
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Carrega .env.local apenas localmente (no Vercel as vars vêm do painel).
if (!process.env.VERCEL) {
  const envPath = path.join(__dirname, ".env.local");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const i = line.indexOf("=");
      if (i > 0 && !process.env[line.slice(0, i).trim()]) {
        process.env[line.slice(0, i).trim()] = line.slice(i + 1).trim();
      }
    }
  }
}

const ROUTES = {
  "/api/login": (await import("./api/login.js")).default,
  "/api/logout": (await import("./api/logout.js")).default,
  "/api/me": (await import("./api/me.js")).default,
  "/api/items": (await import("./api/items.js")).default,
  "/api/track": (await import("./api/track.js")).default,
};
const itemsCode = (await import("./api/items/[code].js")).default;

function resError(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const pathname = url.pathname.replace(/\/+$/, "") || "/api";
    req.query = Object.fromEntries(url.searchParams);

    // Dinâmica: /api/items/:code
    const dynamicMatch = pathname.match(/^\/api\/items\/(\d+)$/);
    if (dynamicMatch) {
      req.query.code = dynamicMatch[1];
      return itemsCode(req, res);
    }
    const handler = ROUTES[pathname];
    if (handler) return handler(req, res);
    return resError(res, 404, { error: "Rota não encontrada" });
  } catch (e) {
    console.error("server error", e);
    return resError(res, 500, { error: "Erro interno" });
  }
});

const PORT = process.env.PORT || 3344;
server.listen(PORT, "127.0.0.1", () => console.log(`API local: http://127.0.0.1:${PORT}/api`));
