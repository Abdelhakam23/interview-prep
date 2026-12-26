import { current, db } from "./auth.js";

const MAX = 900000;
const LIMIT_FILES = 60;
const ORIGIN = /^https:\/\/([a-z0-9-]+\.)?react-interview-prep\.pages\.dev$/;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const ID = /^[a-f0-9]{12}$/;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function cleanName(value) {
  const name = String(value || "")
    .replace(/\.(js|ts)$/i, "")
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, 40);
  return name || "untitled";
}

function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function onRequestGet({ request, env }) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (!(await db(env))) return json({ error: "Your files are not set up yet." }, 503);
      const user = await current(request, env);
      if (!user) return json({ error: "Not signed in" }, 401);

      const kind = new URL(request.url).searchParams.get("kind") === "board" ? "board" : "file";
      const id = new URL(request.url).searchParams.get("id") || "";
      if (!id) {
        const rows = await env.DB.prepare(
          "SELECT id, name, lang, updated_at AS updated FROM items WHERE user_id = ? AND kind = ? ORDER BY updated_at DESC"
        )
          .bind(user.id, kind)
          .all();
        return json({ files: rows.results || [] });
      }
      if (!ID.test(id)) return json({ error: "Not found" }, 404);

      const file = await env.DB.prepare("SELECT id, name, lang, body AS code, updated_at AS updated FROM items WHERE id = ? AND user_id = ?")
        .bind(id, user.id)
        .first();
      if (!file) return json({ error: "Not found" }, 404);
      return json(file);
    } catch (error) {
      if (attempt === 1) return json({ error: "Your files are busy. Try again in a moment." }, 503);
    }
  }
  return json({ error: "Your files are busy. Try again in a moment." }, 503);
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (!ORIGIN.test(origin) && !LOCAL.test(origin)) return json({ error: "Not allowed" }, 403);
  if (!(await db(env))) return json({ error: "Your files are not set up yet." }, 503);
  const user = await current(request, env);
  if (!user) return json({ error: "Not signed in" }, 401);
  if (!user.verified)
    return json({ error: "Confirm your email address first. We sent the link when you signed up.", code: "unverified" }, 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }

  const kind = body.kind === "board" ? "board" : "file";
  const lang = body.lang === "ts" ? "ts" : "js";
  const code = String(body.code || "");
  if (code.length > MAX) return json({ error: kind === "board" ? "This board is too big to save. Export a PNG to keep it." : "This file is too big to save." }, 413);
  const now = Date.now();

  if (body.op === "create") {
    const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM items WHERE user_id = ? AND kind = ?").bind(user.id, kind).first();
    if ((count ? count.total : 0) >= LIMIT_FILES) return json({ error: "You have reached the limit for saved items." }, 400);
    const file = { id: newId(), name: cleanName(body.name), lang, code, updated: now };
    await env.DB.prepare("INSERT INTO items (id, user_id, kind, name, lang, body, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(file.id, user.id, kind, file.name, file.lang, file.code, now)
      .run();
    return json({ file });
  }

  const id = String(body.id || "");
  if (!ID.test(id)) return json({ error: "Not found" }, 404);
  const existing = await env.DB.prepare("SELECT id, kind FROM items WHERE id = ? AND user_id = ?").bind(id, user.id).first();
  if (!existing) return json({ error: "Not found" }, 404);

  if (body.op === "save") {
    const name = cleanName(body.name);
    await env.DB.prepare("UPDATE items SET name = ?, lang = ?, body = ?, updated_at = ? WHERE id = ? AND user_id = ?")
      .bind(name, lang, code, now, id, user.id)
      .run();
    return json({ updated: now });
  }

  if (body.op === "delete") {
    await env.DB.prepare("DELETE FROM items WHERE id = ? AND user_id = ?").bind(id, user.id).run();
    return json({ ok: true });
  }

  return json({ error: "Bad request" }, 400);
}
