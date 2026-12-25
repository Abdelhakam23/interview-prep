import { db, current } from "./auth.js";

const ORIGIN = /^https:\/\/([a-z0-9-]+\.)?react-interview-prep\.pages\.dev$/;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const TOTAL = 153;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const clean = (value) => {
  if (!Array.isArray(value)) return null;
  const seen = new Set();
  for (const item of value) {
    const n = Number(item);
    if (Number.isInteger(n) && n > 0 && n <= TOTAL) seen.add(n);
  }
  return [...seen].sort((a, b) => a - b);
};

export async function onRequestGet({ request, env }) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (!(await db(env))) return json({ error: "Accounts are not set up yet." }, 503);
      const user = await current(request, env);
      if (!user) return json({ error: "Not signed in" }, 401);

      const row = await env.DB.prepare("SELECT studied, updated_at FROM progress WHERE user_id = ?").bind(user.id).first();
      let studied = [];
      try {
        studied = clean(JSON.parse(row ? row.studied : "[]")) || [];
      } catch (error) {
        studied = [];
      }
      return json({ studied, updated_at: row ? Number(row.updated_at) || 0 : 0 });
    } catch (error) {
      if (attempt === 1) return json({ error: "Progress is busy. Try again in a moment." }, 503);
    }
  }
  return json({ error: "Progress is busy. Try again in a moment." }, 503);
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (!ORIGIN.test(origin) && !LOCAL.test(origin)) return json({ error: "Not allowed" }, 403);

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (!(await db(env))) return json({ error: "Accounts are not set up yet." }, 503);
      const user = await current(request, env);
      if (!user) return json({ error: "Not signed in" }, 401);

      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: "Bad request" }, 400);
      }

      const studied = clean(body.studied);
      if (!studied) return json({ error: "Bad request" }, 400);

      const at = Date.now();
      await env.DB.prepare(
        "INSERT INTO progress (user_id, studied, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET studied = excluded.studied, updated_at = excluded.updated_at"
      )
        .bind(user.id, JSON.stringify(studied), at)
        .run();

      return json({ ok: true, count: studied.length, updated_at: at });
    } catch (error) {
      if (attempt === 1) return json({ error: "Progress is busy. Try again in a moment." }, 503);
    }
  }
  return json({ error: "Progress is busy. Try again in a moment." }, 503);
}
