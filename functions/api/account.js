import { db, current } from "./auth.js";

const ORIGIN = /^https:\/\/([a-z0-9-]+\.)?react-interview-prep\.pages\.dev$/;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const COOKIE = "pg_session";

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: Object.assign({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, headers),
  });

function clearCookie(request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (!ORIGIN.test(origin) && !LOCAL.test(origin)) return json({ error: "Not allowed" }, 403);

  // A cold query can drop once; retry instead of throwing a worker exception.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (!(await db(env))) return json({ error: "Accounts are not set up yet." }, 503);

      const user = await current(request, env);
      if (!user) return json({ error: "Sign in first." }, 401);

      let body = {};
      try {
        body = await request.json();
      } catch {}
      if (body.confirm !== "delete") return json({ error: "Confirm the deletion first." }, 400);

      await env.DB.batch([
        env.DB.prepare("DELETE FROM items WHERE user_id = ?").bind(user.id),
        env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
        env.DB.prepare("DELETE FROM tokens WHERE user_id = ?").bind(user.id),
        env.DB.prepare("DELETE FROM progress WHERE user_id = ?").bind(user.id),
        env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id),
      ]);

      return json({ ok: true }, 200, { "set-cookie": clearCookie(request) });
    } catch (error) {
      if (attempt === 1) return json({ error: "Accounts are busy. Try again in a moment." }, 503);
    }
  }
  return json({ error: "Accounts are busy. Try again in a moment." }, 503);
}

export async function onRequestGet() {
  return json({ error: "Use POST." }, 405);
}
