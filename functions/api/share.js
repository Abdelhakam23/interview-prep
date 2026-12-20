const WINDOW = 600;
const LIMIT = 10;
const MAX = 200000;
const ORIGIN = /^https:\/\/([a-z0-9-]+\.)?react-interview-prep\.pages\.dev$/;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

async function allowed(ip) {
  const cache = caches.default;
  const key = new Request(`https://limit.internal/share/${encodeURIComponent(ip)}`);
  const hit = await cache.match(key);
  const used = hit ? Number(await hit.text()) || 0 : 0;
  if (used >= LIMIT) return false;
  await cache.put(key, new Response(String(used + 1), { headers: { "cache-control": `max-age=${WINDOW}` } }));
  return true;
}

function cleanName(value) {
  const name = String(value || "")
    .replace(/\.(js|ts)$/i, "")
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, 40);
  return name || "snippet";
}

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function onRequestGet({ request, env }) {
  if (!env.SHARES) return json({ error: "Sharing is not set up yet." }, 503);
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9a-f]{16}$/.test(id)) return json({ error: "Not found" }, 404);
  const raw = await env.SHARES.get(id);
  if (!raw) return json({ error: "Not found" }, 404);
  return new Response(raw, {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (!ORIGIN.test(origin) && !LOCAL.test(origin)) return json({ error: "Not allowed" }, 403);
  if (!env.SHARES) return json({ error: "Sharing is not set up yet." }, 503);
  if (!(await allowed(request.headers.get("cf-connecting-ip") || "unknown"))) {
    return json({ error: "Too many links just now. Try again in a few minutes." }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }

  const code = String(body.code || "");
  if (!code.trim()) return json({ error: "Nothing to share yet." }, 400);
  if (code.length > MAX) return json({ error: "This file is too big to share." }, 413);

  const lang = body.lang === "ts" ? "ts" : "js";
  const name = cleanName(body.name) + (lang === "ts" ? ".ts" : ".js");
  const id = newId();

  await env.SHARES.put(id, JSON.stringify({ name, code, lang, at: Date.now() }), { expirationTtl: 31536000 });
  return json({ id });
}
