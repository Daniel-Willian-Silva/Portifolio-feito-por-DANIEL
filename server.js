// Portfólio do Daniel — Node.js + Express (local e Vercel).
// Área de modificação: só senha, pelo pontinho escondido no site.
// 5 tentativas erradas bloqueiam por 5 minutos.
//
// ONDE FICA A SENHA (importante):
// - Na Vercel: a senha NÃO fica no código nem no GitHub. Ela vem somente
//   das variáveis de ambiente do projeto na Vercel — de preferência
//   ADMIN_PASSWORD_HASH + ADMIN_PASSWORD_SALT (hash PBKDF2), ou então
//   ADMIN_PASSWORD. Sem nenhuma delas, o painel fica BLOQUEADO: ninguém
//   que visita o site consegue criar/definir a senha pela primeira
//   abertura. Veja o passo a passo no README.md.
// - No computador (local): na primeira abertura você define a senha e ela
//   é guardada apenas como hash PBKDF2 em data/state.json (nunca em
//   texto puro; esse arquivo está no .gitignore).
// Persistência das edições: data/state.json local; na Vercel use KV
// (Upstash Redis) via KV_REST_API_URL/KV_REST_API_TOKEN para as edições
// não se perderem entre reinícios (a senha, na Vercel, nunca vai ao KV).
const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

const DATA_FILE =
  process.env.DATA_FILE ||
  (process.env.VERCEL
    ? path.join("/tmp", "portfolio-state.json")
    : path.join(__dirname, "data", "state.json"));
// A Vercel define process.env.VERCEL automaticamente nos deploys.
const ON_VERCEL = Boolean(process.env.VERCEL);
const KV_URL = process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN;
const KV_KEY = "portfolio-daniel-state";

let memoryState = null;
function blank() {
  return { passwordSalt: null, passwordHash: null, sessionHash: null,
    sessionExpiresAt: null, failedAttempts: 0, lockedUntil: null, content: null };
}
async function loadState() {
  if (KV_URL && KV_TOKEN) {
    try {
      const r = await fetch(`${KV_URL}/get/${KV_KEY}`, {
        headers: { Authorization: `Bearer ${KV_TOKEN}` } });
      const j = await r.json();
      if (j && j.result) return { ...blank(), ...JSON.parse(j.result) };
      return blank();
    } catch { /* cai para o arquivo/memória */ }
  }
  if (memoryState) return memoryState;
  try {
    memoryState = { ...blank(), ...JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) };
  } catch { memoryState = blank(); }
  return memoryState;
}
async function saveState(state) {
  // Na Vercel a senha vem só da variável de ambiente: nunca guardamos
  // hash/salt de senha no estado (nem em arquivo, nem no KV).
  if (ON_VERCEL) { state.passwordSalt = null; state.passwordHash = null; }
  memoryState = state;
  if (KV_URL && KV_TOKEN) {
    try {
      await fetch(`${KV_URL}/set/${KV_KEY}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${KV_TOKEN}`,
          "Content-Type": "application/json" },
        body: JSON.stringify(JSON.stringify(state)) });
      return;
    } catch { /* tenta o arquivo abaixo */ }
  }
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2));
  } catch { /* Vercel sem KV: fica só em memória (ver README) */ }
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 120000, 32, "sha256").toString("hex");
}
function sha256(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}
function safeEqual(a, b) {
  const ba = Buffer.from(String(a)); const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}
// Senha vinda de variável de ambiente (configurada no painel da Vercel,
// fora do código). Opção preferida: ADMIN_PASSWORD_HASH + ADMIN_PASSWORD_SALT
// (PBKDF2: 120000 iterações, sha256, 32 bytes, hex — igual ao hash local).
// Alternativa: ADMIN_PASSWORD em texto puro, mas só dentro da Vercel.
// Retorna null se nenhuma estiver configurada (ou se o hash estiver
// incompleto/inválido) — nesse caso, na Vercel, o painel fica bloqueado.
function envPassword() {
  const hash = (process.env.ADMIN_PASSWORD_HASH || "").trim().toLowerCase();
  const salt = (process.env.ADMIN_PASSWORD_SALT || "").trim();
  if (hash || salt) {
    if (/^[0-9a-f]{64}$/.test(hash) && salt) return { hash, salt };
    return null; // hash/salt incompleto ou inválido: não libera o painel
  }
  if (process.env.ADMIN_PASSWORD) return { plain: process.env.ADMIN_PASSWORD };
  return null;
}
function hasPassword(state) {
  if (ON_VERCEL) return Boolean(envPassword()); // na Vercel, só ambiente
  return Boolean(envPassword() || state.passwordHash);
}
function passwordMatches(state, password) {
  const env = envPassword();
  if (env && env.hash) return safeEqual(hashPassword(password, env.salt), env.hash);
  if (env && env.plain) return safeEqual(password, env.plain);
  if (ON_VERCEL) return false; // sem variável na Vercel: ninguém entra
  if (!state.passwordHash || !state.passwordSalt) return false;
  return safeEqual(hashPassword(password, state.passwordSalt), state.passwordHash);
}
async function startSession(state) {
  const token = crypto.randomBytes(32).toString("hex");
  state.sessionHash = sha256(token);
  state.sessionExpiresAt = Date.now() + 12 * 60 * 60 * 1000;
  state.failedAttempts = 0; state.lockedUntil = null;
  await saveState(state);
  return token;
}
function sessionOk(state, token) {
  return Boolean(token && state.sessionHash && state.sessionExpiresAt > Date.now() &&
    safeEqual(sha256(token), state.sessionHash));
}
const LIMITS = { name: 80, email: 120, location: 120, topline: 160,
  availability: 160, description: 300, about: 4000 };
function cleanContent(input) {
  if (!input || typeof input !== "object") return null;
  const out = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    if (typeof input[key] === "string") out[key] = input[key].trim().slice(0, max);
  }
  if (input.projects && typeof input.projects === "object") {
    out.projects = {};
    for (const [k, v] of Object.entries(input.projects).slice(0, 30)) {
      if (typeof v === "string") out.projects[String(k).slice(0, 40)] = v.trim().slice(0, 1200);
    }
  }
  return out;
}
const authFail = (error, lockedSeconds = 0) =>
  ({ ok: false, token: null, error, lockedSeconds });

const actions = {
  async getState() {
    const state = await loadState();
    // envRequired: site na Vercel sem senha configurada nas variáveis de
    // ambiente — a interface mostra o painel bloqueado com as instruções.
    return { hasPassword: hasPassword(state),
      envRequired: ON_VERCEL && !envPassword(),
      content: state.content || null };
  },
  async setupPassword(args) {
    // Na Vercel NUNCA dá para definir a senha pelo site (senão o primeiro
    // visitante criaria a senha do Daniel). Lá, a senha só existe se for
    // configurada nas variáveis de ambiente do projeto na Vercel.
    if (ON_VERCEL) return authFail(envPassword() ? "already-set" : "env-required");
    const password = String(args.password || "");
    if (password.length < 6 || password.length > 128) return authFail("weak");
    const state = await loadState();
    if (hasPassword(state)) return authFail("already-set");
    state.passwordSalt = crypto.randomBytes(16).toString("hex");
    state.passwordHash = hashPassword(password, state.passwordSalt);
    const token = await startSession(state);
    return { ok: true, token, error: null, lockedSeconds: 0 };
  },
  async login(args) {
    const password = String(args.password || "");
    // Na Vercel sem variável de ambiente, o painel fica bloqueado.
    if (ON_VERCEL && !envPassword()) return authFail("env-required");
    const state = await loadState();
    const now = Date.now();
    if (state.lockedUntil && state.lockedUntil > now) {
      return authFail("locked", Math.ceil((state.lockedUntil - now) / 1000));
    }
    if (!hasPassword(state)) return authFail("not-set");
    if (!passwordMatches(state, password)) {
      state.failedAttempts = (state.failedAttempts || 0) + 1;
      if (state.failedAttempts >= 5) {
        state.failedAttempts = 0;
        state.lockedUntil = now + 5 * 60 * 1000;
        await saveState(state);
        return authFail("locked", 300);
      }
      await saveState(state);
      return authFail("wrong");
    }
    const token = await startSession(state);
    return { ok: true, token, error: null, lockedSeconds: 0 };
  },
  async saveContent(args) {
    const state = await loadState();
    if (!sessionOk(state, String(args.token || "")))
      return { ok: false, error: "session-expired" };
    const content = cleanContent(args.content);
    if (!content) return { ok: false, error: "invalid" };
    if (content.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(content.email))
      return { ok: false, error: "invalid-email" };
    state.content = content;
    await saveState(state);
    return { ok: true, error: null };
  },
  async resetContent(args) {
    const state = await loadState();
    if (!sessionOk(state, String(args.token || "")))
      return { ok: false, error: "session-expired" };
    state.content = null;
    await saveState(state);
    return { ok: true, error: null };
  },
};

app.post("/actions", async (req, res) => {
  const { action, args } = req.body || {};
  const handler = actions[action];
  if (!handler) return res.status(400).json({ error: "unknown-action" });
  try { res.json(await handler(args || {})); }
  catch { res.status(500).json({ error: "server-error" }); }
});

app.use(express.static(path.join(__dirname, "public"), { maxAge: "1h" }));
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () =>
    console.log(`Portfólio do Daniel em http://localhost:${port}`));
}
module.exports = app;
