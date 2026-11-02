// ===== GET /api/me (ESM) — o painel usa para saber se a sessão ainda é válida =====
import { send, isAdmin } from "./_lib.js";

export default async function handler(req, res) {
  const ok = isAdmin(req);
  return send(res, ok ? 200 : 401, { ok });
}
