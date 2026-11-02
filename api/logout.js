// ===== POST /api/logout (ESM) =====
import { clearSessionCookie } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.writeHead(405, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: "Método não permitido" }));
  }
  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Set-Cookie": clearSessionCookie(),
  });
  res.end(JSON.stringify({ ok: true }));
}
