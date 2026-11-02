// ===== /api/items (ESM) =====
// GET  (admin)  — lista todos os itens
// POST (admin)  — cria item e gera código único de 10 dígitos
import { send, readJson, isAdmin, getItems, randomCode, adminItem } from "./_lib.js";

const LIMIT = 1024;

export default async function handler(req, res) {
  if (!isAdmin(req)) return send(res, 401, { error: "Sessão inválida" });
  const col = await getItems();

  if (req.method === "GET") {
    const docs = await col.find({}).sort({ createdAt: -1 }).limit(LIMIT).toArray();
    return send(res, 200, { items: docs.map(adminItem) });
  }

  if (req.method === "POST") {
    const body = await readJson(req);
    if (!body) return send(res, 400, { error: "Pedido inválido" });

    const title = String(body.title || "").trim().slice(0, 200);
    if (!title) return send(res, 400, { error: "Informe o nome/referência do item" });

    const store = String(body.store || "").trim().slice(0, 80);
    const client = String(body.client || "").trim().slice(0, 120);
    const internalNote = String(body.internalNote || "").trim().slice(0, 2000);
    const now = new Date();

    // Tenta até conseguir um código único (índice unique no banco protege).
    let lastErr;
    for (let i = 0; i < 8; i++) {
      const code = randomCode();
      try {
        await col.insertOne({
          code,
          title,
          store,
          client,
          internalNote,
          events: [],
          createdAt: now,
          updatedAt: now,
        });
        return send(res, 201, { item: { code, title, store, client, internalNote, events: [], createdAt: now, updatedAt: now } });
      } catch (e) {
        lastErr = e;
        if (e && e.code === 11000) continue; // duplicado → novo código
        throw e;
      }
    }
    console.error("items:create falhou", lastErr);
    return send(res, 500, { error: "Não foi possível gerar o código. Tente novamente." });
  }

  return send(res, 405, { error: "Método não permitido" });
}
