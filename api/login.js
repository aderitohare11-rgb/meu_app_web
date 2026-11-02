// ===== POST /api/login (ESM) =====
// Credenciais vêm das variáveis de ambiente do SERVIDOR (nunca do código público).
import { send, readJson, getIp, rateLimit, checkCredentials, sessionCookie } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Método não permitido" });

  // 5 tentativas por 15 minutos por IP.
  if (!rateLimit(`login:${getIp(req)}`, 5, 15 * 60 * 1000)) {
    return send(res, 429, { error: "Muitas tentativas. Tente novamente em alguns minutos." });
  }

  const body = await readJson(req);
  if (!body) return send(res, 400, { error: "Pedido inválido" });

  const { email, password } = body;
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return send(res, 400, { error: "Informe email e senha" });
  }

  if (!checkCredentials(email, password)) {
    // Mensagem genérica: não revela se falhou o email ou a senha.
    return send(res, 401, { error: "Credenciais inválidas" });
  }

  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Set-Cookie": sessionCookie(),
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify({ ok: true }));
}
