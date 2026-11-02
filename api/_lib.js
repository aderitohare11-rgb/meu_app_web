// ===== Biblioteca compartilhada das funções da API (ESM) =====
// Nenhuma credencial vive neste arquivo: tudo vem de variáveis de ambiente.
import { MongoClient, ServerApiVersion } from "mongodb";
import crypto from "crypto";

const DB_NAME = "globalmz";
const ITEMS = "items";

// ---------- Config (env) ----------
function requiredEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Variável de ambiente ausente: ${name}`);
  return v;
}
// Hash das credenciais: a resposta de erro nunca revela qual campo falhou.
const ADMIN_EMAIL_HASH = () => sha256(requiredEnv("ADMIN_EMAIL").trim().toLowerCase());
const ADMIN_PASSWORD_HASH = () => sha256(requiredEnv("ADMIN_PASSWORD"));
const SECRET = () => requiredEnv("SESSION_SECRET");
const SESSION_TTL_SEC = 12 * 60 * 60; // 12h

// ---------- MongoDB (cliente em cache p/ serverless) ----------
let _clientPromise;
function getClient() {
  if (!_clientPromise) {
    const client = new MongoClient(requiredEnv("MONGODB_URI"), {
      serverApi: ServerApiVersion.v1,
      maxIdleTimeMS: 30000,
    });
    _clientPromise = client.connect();
  }
  return _clientPromise;
}
export async function getItems() {
  const client = await getClient();
  const col = client.db(DB_NAME).collection(ITEMS);
  await col.createIndex({ code: 1 }, { unique: true });
  return col;
}

// ---------- Utilidades ----------
export function sha256(s) {
  return crypto.createHash("sha256").update(String(s)).digest("hex");
}
export function getIp(req) {
  const xf = req.headers["x-forwarded-for"];
  return (Array.isArray(xf) ? xf[0] : xf) || req.socket?.remoteAddress || "?";
}
export function readJson(req, maxBytes = 10000) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > maxBytes) {
        req.destroy();
        return resolve(null);
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolve(null);
      }
    });
    req.on("error", () => resolve(null));
  });
}
export function send(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

// ---------- Sessão (cookie HttpOnly assinado com HMAC) ----------
function sign(payload) {
  return crypto.createHmac("sha256", SECRET()).update(payload).digest("base64url");
}
function makeToken() {
  const payload = Buffer.from(
    JSON.stringify({ a: "gmz-admin", exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}
export function verifyToken(token) {
  if (typeof token !== "string") return false;
  const i = token.lastIndexOf(".");
  if (i <= 0) return false;
  const payload = token.slice(0, i);
  const sig = token.slice(i + 1);
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(payload));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.a !== "gmz-admin") return false;
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}
export function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie;
  if (!raw) return out;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
export function sessionCookie() {
  const secure = !!process.env.VERCEL || !!process.env.VERCEL_ENV;
  return `gmz_sess=${makeToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SEC}${
    secure ? "; Secure" : ""
  }`;
}
export function clearSessionCookie() {
  const secure = !!process.env.VERCEL || !!process.env.VERCEL_ENV;
  return `gmz_sess=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}
export function isAdmin(req) {
  const cookies = parseCookies(req);
  return verifyToken(cookies.gmz_sess);
}
// Comparação constante-no-tempo contra as credenciais em env (nunca expostas).
export function checkCredentials(email, password) {
  const ea = Buffer.from(sha256(String(email || "").trim().toLowerCase()));
  const eb = Buffer.from(sha256(String(password || "")));
  const ha = Buffer.from(ADMIN_EMAIL_HASH());
  const hb = Buffer.from(ADMIN_PASSWORD_HASH());
  const emailOk = ea.length === ha.length && crypto.timingSafeEqual(ea, ha);
  const passOk = eb.length === hb.length && crypto.timingSafeEqual(eb, hb);
  return emailOk && passOk;
}

// ---------- Rate limit simples (memória do cold start) ----------
const _hits = new Map();
export function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const e = _hits.get(key);
  if (!e || now - e.t0 > windowMs) {
    _hits.set(key, { t0: now, n: 1 });
    return true;
  }
  e.n += 1;
  if (e.n > max) return false;
  return true;
}
setInterval(() => { if (_hits.size > 5000) _hits.clear(); }, 10 * 60 * 1000).unref?.();

// ---------- Geração de código de 10 dígitos (único no banco) ----------
export function randomCode() {
  let s = "";
  for (let i = 0; i < 10; i++) s += crypto.randomInt(i === 0 ? 1 : 0, 10);
  return s;
}

// ---------- Normalização de payload público/privado ----------
export function publicItem(doc) {
  return {
    code: doc.code,
    title: doc.title,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    events: (doc.events || []).map((e) => ({ status: e.status, note: e.note, at: e.at })),
  };
}
export function adminItem(doc) {
  return {
    ...publicItem(doc),
    store: doc.store || "",
    client: doc.client || "",
    internalNote: doc.internalNote || "",
  };
}
