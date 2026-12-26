import { sendMail, confirmEmail, resetEmail, signupNotice } from "./mail.js";

// The Workers runtime refuses PBKDF2 above its own iteration cap and throws a
// NotSupportedError, which reaches the browser as a 500. Stay at the highest
// count it accepts, the same one every existing account already uses.
const ITERATIONS = 100000;
const LEGACY_ITERATIONS = 100000;
const DAYS = 30;
const COOKIE = "pg_session";
const ORIGIN = /^https:\/\/([a-z0-9-]+\.)?react-interview-prep\.pages\.dev$/;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const LIMITS = {
  loginIp: { max: 12, window: 600 },
  loginEmail: { max: 6, window: 600 },
  signupIp: { max: 6, window: 3600 },
  signupEmail: { max: 3, window: 3600 },
  resendIp: { max: 6, window: 3600 },
  resendEmail: { max: 3, window: 3600 },
  resetIp: { max: 5, window: 3600 },
  resetEmail: { max: 3, window: 3600 },
};

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: Object.assign({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, headers),
  });

const tooMany = () => json({ error: "Too many tries just now. Wait a few minutes and try again." }, 429);

const DDL = [
  "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, hash TEXT NOT NULL, salt TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS tokens (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, lang TEXT NOT NULL, body TEXT NOT NULL, updated_at INTEGER NOT NULL)",
];

let ready = null;

async function migrate(env) {
  try {
    await env.DB.prepare("ALTER TABLE users ADD COLUMN verified INTEGER NOT NULL DEFAULT 0").run();
    await env.DB.prepare("UPDATE users SET verified = 1").run();
  } catch (error) {}
  try {
    await env.DB.prepare("ALTER TABLE users ADD COLUMN iterations INTEGER NOT NULL DEFAULT " + LEGACY_ITERATIONS).run();
  } catch (error) {}
  try {
    await env.DB.prepare("ALTER TABLE users ADD COLUMN name TEXT NOT NULL DEFAULT ''").run();
  } catch (error) {}
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS progress (user_id TEXT PRIMARY KEY, studied TEXT NOT NULL, updated_at INTEGER NOT NULL)").run();
  } catch (error) {}
}

export async function db(env) {
  if (!env.DB) return false;
  // The schema is created once per isolate. A cold batch can be refused by the
  // database, and that must not fail the request behind it: the tables are
  // already there, so a failed setup is remembered and the query still runs.
  ready ??= env.DB.batch(DDL.map((sql) => env.DB.prepare(sql)))
    .then(() => migrate(env))
    .catch(() => {});
  await ready;
  return true;
}

const hex = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");

function random(bytes) {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function digest(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: iterations, hash: "SHA-256" }, key, 256);
  return hex(bits);
}

function cookieHeader(request, value, maxAge) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function readCookie(request) {
  const header = request.headers.get("cookie") || "";
  const match = header.match(new RegExp("(?:^|; )" + COOKIE + "=([a-f0-9]{32})"));
  return match ? match[1] : "";
}

export async function current(request, env) {
  const id = readCookie(request);
  if (!id) return null;
  const row = await env.DB.prepare(
    "SELECT s.user_id AS id, u.email AS email, u.name AS name, u.verified AS verified, u.created_at AS since FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ?"
  )
    .bind(id, Date.now())
    .first();
  return row || null;
}

async function session(env, userId, request) {
  const id = random(16);
  const now = Date.now();
  await env.DB.prepare("INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(id, userId, now, now + DAYS * 86400000)
    .run();
  return cookieHeader(request, id, DAYS * 86400);
}

async function sendVerify(request, env, userId, email) {
  const token = random(16);
  const now = Date.now();
  await env.DB.prepare("DELETE FROM tokens WHERE user_id = ? AND kind = 'verify'").bind(userId).run();
  await env.DB.prepare("INSERT INTO tokens (id, user_id, kind, created_at, expires_at) VALUES (?, ?, 'verify', ?, ?)")
    .bind(token, userId, now, now + 86400000)
    .run();
  const link = new URL(request.url).origin + "/api/verify?t=" + token;
  const result = await sendMail(env, Object.assign({ to: email }, confirmEmail(link)));
  return !!result.sent;
}

async function sendReset(request, env, userId, email) {
  const token = random(16);
  const now = Date.now();
  await env.DB.prepare("DELETE FROM tokens WHERE user_id = ? AND kind = 'reset'").bind(userId).run();
  await env.DB.prepare("INSERT INTO tokens (id, user_id, kind, created_at, expires_at) VALUES (?, ?, 'reset', ?, ?)")
    .bind(token, userId, now, now + 3600000)
    .run();
  const link = new URL(request.url).origin + "/reset/?t=" + token;
  const result = await sendMail(env, Object.assign({ to: email }, resetEmail(link)));
  return !!result.sent;
}

const key = (name) => new Request("https://limit.internal/auth/" + encodeURIComponent(name));

async function used(name) {
  const hit = await caches.default.match(key(name));
  return hit ? Number(await hit.text()) || 0 : 0;
}

async function count(name, rule) {
  const total = await used(name);
  await caches.default.put(key(name), new Response(String(total + 1), { headers: { "cache-control": `max-age=${rule.window}` } }));
}

async function over(name, rule) {
  return (await used(name)) >= rule.max;
}

async function clear(name) {
  await caches.default.delete(key(name));
}

async function human(request, env, token) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET);
  body.append("response", String(token));
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) body.append("remoteip", ip);
  try {
    const response = await fetch(TURNSTILE, { method: "POST", body });
    const data = await response.json();
    return !!data.success;
  } catch (error) {
    return false;
  }
}

export async function onRequestGet({ request, env }) {
  // The database occasionally drops a cold query; one retry keeps a page load
  // from logging a worker exception, and a failure answers in JSON.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (!(await db(env))) return json({ error: "Accounts are not set up yet." }, 503);
      const user = await current(request, env);
      if (!user) return json({ error: "Not signed in" }, 401);
      return json({ email: user.email, name: user.name || "", verified: !!user.verified, since: user.since || null });
    } catch (error) {
      if (attempt === 1) return json({ error: "Accounts are busy. Try again in a moment." }, 503);
    }
  }
  return json({ error: "Accounts are busy. Try again in a moment." }, 503);
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (!ORIGIN.test(origin) && !LOCAL.test(origin)) return json({ error: "Not allowed" }, 403);
  if (!(await db(env))) return json({ error: "Accounts are not set up yet." }, 503);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }

  if (body.action === "logout") {
    const id = readCookie(request);
    if (id) await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(id).run();
    return json({ ok: true }, 200, { "set-cookie": cookieHeader(request, "", 0) });
  }

  const ip = request.headers.get("cf-connecting-ip") || "unknown";

  if (body.action === "reset-confirm") {
    const token = String(body.token || "");
    const password = String(body.password || "");
    if (!/^[a-f0-9]{32}$/.test(token)) return json({ error: "That reset link is not valid. Ask for a new one." }, 400);
    if (password.length < 8) return json({ error: "The password needs at least 8 characters." }, 400);
    if (password.length > 200) return json({ error: "That password is too long." }, 400);
    if ((await over("resetconf:ip:" + ip, LIMITS.resetIp)) || (await over("resetconf:email:" + token, LIMITS.resetEmail))) return tooMany();
    await count("resetconf:ip:" + ip, LIMITS.resetIp);
    const row = await env.DB.prepare("SELECT user_id AS id, expires_at AS expires FROM tokens WHERE id = ? AND kind = 'reset'")
      .bind(token)
      .first();
    if (!row || row.expires < Date.now()) return json({ error: "That reset link has expired. Ask for a new one." }, 400);
    const salt = random(16);
    await env.DB.prepare("UPDATE users SET hash = ?, salt = ?, iterations = ? WHERE id = ?")
      .bind(await digest(password, salt, ITERATIONS), salt, ITERATIONS, row.id)
      .run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(row.id).run();
    await env.DB.prepare("DELETE FROM tokens WHERE user_id = ? AND kind = 'reset'").bind(row.id).run();
    const owner = await env.DB.prepare("SELECT email FROM users WHERE id = ?").bind(row.id).first();
    if (owner) await clear("login:email:" + owner.email);
    return json({ ok: true });
  }

  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!EMAIL.test(email) || email.length > 120) return json({ error: "Enter a valid email." }, 400);

  if (body.action === "signup") {
    const name = String(body.name || "").trim().replace(/\s+/g, " ");
    if (name.length < 2) return json({ error: "Add your name, two characters or more." }, 400);
    if (name.length > 60) return json({ error: "That name is too long." }, 400);
    if (password.length < 8) return json({ error: "The password needs at least 8 characters." }, 400);
    if (password.length > 200) return json({ error: "That password is too long." }, 400);
    if ((await over("signup:ip:" + ip, LIMITS.signupIp)) || (await over("signup:email:" + email, LIMITS.signupEmail))) return tooMany();
    await count("signup:ip:" + ip, LIMITS.signupIp);
    await count("signup:email:" + email, LIMITS.signupEmail);
    if (!(await human(request, env, body.token))) return json({ error: "Finish the quick check and try again." }, 403);
    const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
    if (exists) {
      const link = new URL(request.url).origin + "/login/";
      await sendMail(env, Object.assign({ to: email }, signupNotice(link)));
      return json({ email, verified: false, sent: true });
    }
    const salt = random(16);
    const id = random(16);
    await env.DB.prepare("INSERT INTO users (id, email, hash, salt, created_at, verified, iterations, name) VALUES (?, ?, ?, ?, ?, 0, ?, ?)")
      .bind(id, email, await digest(password, salt, ITERATIONS), salt, Date.now(), ITERATIONS, name)
      .run();
    const mailed = await sendVerify(request, env, id, email);
    const cookie = await session(env, id, request);
    return json({ email, verified: false, sent: mailed }, 200, { "set-cookie": cookie });
  }

  if (body.action === "resend") {
    if ((await over("resend:ip:" + ip, LIMITS.resendIp)) || (await over("resend:email:" + email, LIMITS.resendEmail))) return tooMany();
    await count("resend:ip:" + ip, LIMITS.resendIp);
    await count("resend:email:" + email, LIMITS.resendEmail);
    const user = await env.DB.prepare("SELECT id, email, verified FROM users WHERE email = ?").bind(email).first();
    if (!user || user.verified) return json({ ok: true, sent: true });
    const mailed = await sendVerify(request, env, user.id, user.email);
    return json({ ok: true, sent: mailed });
  }

  if (body.action === "reset") {
    if ((await over("reset:ip:" + ip, LIMITS.resetIp)) || (await over("reset:email:" + email, LIMITS.resetEmail))) return tooMany();
    await count("reset:ip:" + ip, LIMITS.resetIp);
    await count("reset:email:" + email, LIMITS.resetEmail);
    if (!(await human(request, env, body.token))) return json({ error: "Finish the quick check and try again." }, 403);
    const user = await env.DB.prepare("SELECT id, email FROM users WHERE email = ?").bind(email).first();
    if (user) await sendReset(request, env, user.id, user.email);
    return json({ ok: true, sent: true });
  }

  if (body.action === "login") {
    if (!password) return json({ error: "That email and password do not match." }, 401);
    if ((await over("login:ip:" + ip, LIMITS.loginIp)) || (await over("login:email:" + email, LIMITS.loginEmail))) return tooMany();
    const user = await env.DB.prepare("SELECT id, email, name, hash, salt, verified, iterations, created_at FROM users WHERE email = ?").bind(email).first();
    const wrong = async () => {
      await count("login:ip:" + ip, LIMITS.loginIp);
      await count("login:email:" + email, LIMITS.loginEmail);
      return json({ error: "That email and password do not match." }, 401);
    };
    if (!user) return await wrong();
    const rounds = user.iterations || LEGACY_ITERATIONS;
    const hash = await digest(password, user.salt, rounds);
    if (hash !== user.hash) return await wrong();
    if (rounds < ITERATIONS) {
      const salt = random(16);
      await env.DB.prepare("UPDATE users SET hash = ?, salt = ?, iterations = ? WHERE id = ?")
        .bind(await digest(password, salt, ITERATIONS), salt, ITERATIONS, user.id)
        .run();
    }
    await clear("login:ip:" + ip);
    await clear("login:email:" + email);
    const cookie = await session(env, user.id, request);
    return json({ email: user.email, name: user.name || "", verified: !!user.verified, since: user.created_at || null }, 200, { "set-cookie": cookie });
  }

  return json({ error: "Bad request" }, 400);
}
