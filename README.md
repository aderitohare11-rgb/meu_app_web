# GLOBAL·MZ — site + rastreio

Site estático (Vite) + API serverless (Vercel Functions em `/api`) + MongoDB Atlas.

## Local

```bash
npm install
node server.js      # API local na porta 3344 (usa .env.local)
npm run dev         # site na 5173 com /api em proxy para a 3344
```

ou, para testar o build de produção:

```bash
npm run build
node server.js &
npm run preview     # 4173, /api em proxy para a 3344
```

## Painel admin

- Página: `/admin.html` (no Vercel: `/admin`)
- Login: credenciais guardadas **não** no código — vêm das variáveis de ambiente
- Sessão: cookie `HttpOnly` assinado com HMAC (12h); sem token email/senha no navegador
- No painel: cria itens (código único de 10 dígitos gerado automaticamente) e adiciona etapas de rastreio (status + observação), visíveis ao cliente

## Cliente rastrear

Na página inicial, secção "Rastrear": o cliente digita os 10 dígitos → `GET /api/track?code=` → timeline com as etapas registadas. Dados internos (loja, cliente, nota interna) nunca saem da API.

## Deploy no Vercel

Definir as 4 variáveis de ambiente (Project → Settings → Environment Variables):

| Variável | Descrição |
|---|---|
| `MONGODB_URI` | string de conexão do MongoDB Atlas |
| `ADMIN_EMAIL` | email do administrador (do login) |
| `ADMIN_PASSWORD` | senha do administrador |
| `SESSION_SECRET` | segredo aleatório (ex.: `openssl rand -hex 32`) |

Depois: commit + push → o Vercel publica (`/api` vira Functions automaticamente).

## Segurança implementada

- Credenciais apenas server-side (env vars), nunca no bundle público
- Comparação constante-no-tempo (`crypto.timingSafeEqual`), mensagens de erro genéricas
- Rate limit: 5 tentativas de login/15 min; 30 rastreios/min por IP
- Índice único no código; cookies `HttpOnly` + `SameSite` + `Secure` (em produção)
- CSP, HSTS e cabeçalhos de segurança (vercel.json); página admin com `noindex`
