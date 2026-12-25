import { db, current } from "./auth.js";

const ORIGIN = /^https:\/\/([a-z0-9-]+\.)?react-interview-prep\.pages\.dev$/;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const tidy = (value) => String(value || "").trim().replace(/\s+/g, " ");

export async function onRequestGet({ request, env }) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (!(await db(env))) return json({ error: "Accounts are not set up yet." }, 503);
      const user = await current(request, env);
      if (!user) return json({ error: "Not signed in" }, 401);

      const row = await env.DB.prepare("SELECT studied FROM progress WHERE user_id = ?").bind(user.id).first();
      let studied = [];
      try {
        studied = JSON.parse(row ? row.studied : "[]");
      } catch (error) {
        studied = [];
      }
      if (!Array.isArray(studied)) studied = [];

      const counts = await env.DB.prepare("SELECT kind, COUNT(*) AS n FROM items WHERE user_id = ? GROUP BY kind")
        .bind(user.id)
        .all();
      const byKind = { file: 0, board: 0 };
      for (const line of counts.results || []) {
        if (line.kind === "file" || line.kind === "board") byKind[line.kind] = Number(line.n) || 0;
      }

      return json({
        email: user.email,
        name: user.name || "",
        verified: !!user.verified,
        since: user.since || null,
        studied: studied.filter((n) => Number.isInteger(n) && n > 0 && n <= 153),
        files: byKind.file,
        boards: byKind.board,
      });
    } catch (error) {
      if (attempt === 1) return json({ error: "Your profile is busy. Try again in a moment." }, 503);
    }
  }
  return json({ error: "Your profile is busy. Try again in a moment." }, 503);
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

      const name = tidy(body.name);
      if (name.length < 2) return json({ error: "Add your name, two characters or more." }, 400);
      if (name.length > 60) return json({ error: "That name is too long." }, 400);

      await env.DB.prepare("UPDATE users SET name = ? WHERE id = ?").bind(name, user.id).run();
      return json({ ok: true, name });
    } catch (error) {
      if (attempt === 1) return json({ error: "Your profile is busy. Try again in a moment." }, 503);
    }
  }
  return json({ error: "Your profile is busy. Try again in a moment." }, 503);
}
