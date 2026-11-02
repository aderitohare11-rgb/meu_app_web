// ===== GET /api/track?code=XXXXXXXXXX (ESM) =====
// Público: cliente informa os 10 dígitos e vê as etapas registadas pelo admin.
// Devolve apenas dados públicos — nunca store/client/internalNote.
import { send, getItems, rateLimit, getIp, publicItem } from "./_lib.js";

export default async function handler(req, res) {
  // Protege contra força-bruta de códigos: 30 consultas por minuto por IP.
  if (!rateLimit(`track:${getIp(req)}`, 30, 60 * 1000)) {
    return send(res, 429, { error: "Demasiadas consultas. Aguarde um momento." });
  }

  const raw = String((req.query && req.query.code) || "");
  const code = raw.replace(/\D/g, "");
  if (code.length !== 10) {
    return send(res, 400, { error: "Informe o código de 10 dígitos" });
  }

  const col = await getItems();
  const doc = await col.findOne({ code }, { projection: { _id: 0 } });
  if (!doc) return send(res, 404, { error: "Código não encontrado. Confira os 10 dígitos." });

  return send(res, 200, { item: publicItem(doc) });
}
