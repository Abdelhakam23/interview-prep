import { db } from "./auth.js";

const redirect = (to) => new Response(null, { status: 302, headers: { location: to, "cache-control": "no-store" } });

export async function onRequestGet({ request, env }) {
  if (!(await db(env))) return redirect("/login/?verify=error");
  const token = new URL(request.url).searchParams.get("t") || "";
  if (!/^[a-f0-9]{32}$/.test(token)) return redirect("/login/?verify=expired");
  const row = await env.DB.prepare("SELECT user_id AS id, expires_at AS expires FROM tokens WHERE id = ? AND kind = 'verify'")
    .bind(token)
    .first();
  if (!row) return redirect("/login/?verify=done");
  if (row.expires < Date.now()) return redirect("/login/?verify=expired");
  await env.DB.prepare("UPDATE users SET verified = 1 WHERE id = ?").bind(row.id).run();
  await env.DB.prepare("DELETE FROM tokens WHERE user_id = ? AND kind = 'verify'").bind(row.id).run();
  return redirect("/login/?verify=ok");
}
