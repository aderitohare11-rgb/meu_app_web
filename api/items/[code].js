// ===== /api/items/:code (ESM) =====
// GET   (admin) — detalhe completo do item (com campos internos)
// POST  (admin) — acrescenta uma etapa de rastreio (status + observação)
// DELETE (admin) — apaga o item inteiro
import { send, readJson, isAdmin, getItems, adminItem } from "../_lib.js";

export default async function handler(req, res) {
  if (!isAdmin(req)) return send(res, 401, { error: "Sessão inválida" });

  const code = String((req.query && req.query.code) || "").replace(/\D/g, "");
  if (code.length !== 10) return send(res, 400, { error: "Código deve ter 10 dígitos" });

  const col = await getItems();

  if (req.method === "GET") {
    const doc = await col.findOne({ code });
    if (!doc) return send(res, 404, { error: "Item não encontrado" });
    return send(res, 200, { item: adminItem(doc) });
  }

  if (req.method === "POST") {
    const body = await readJson(req);
    if (!body) return send(res, 400, { error: "Pedido inválido" });

    const status = String(body.status || "").trim().slice(0, 140);
    const note = String(body.note || "").trim().slice(0, 2000);
    if (!status) return send(res, 400, { error: "Informe a etapa (ex.: Chegou ao armazém)" });

    const now = new Date();
    const upd = await col.findOneAndUpdate(
      { code },
      { $push: { events: { status, note, at: now } }, $set: { updatedAt: now } },
      { returnDocument: "after" }
    );
    if (!upd) return send(res, 404, { error: "Item não encontrado" });
    return send(res, 200, { item: adminItem(upd) });
  }

  if (req.method === "DELETE") {
    const del = await col.deleteOne({ code });
    if (!del.deletedCount) return send(res, 404, { error: "Item não encontrado" });
    return send(res, 200, { ok: true, code });
  }

  return send(res, 405, { error: "Método não permitido" });
}
