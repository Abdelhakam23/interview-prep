const MODEL = "gemini-3.5-flash-lite";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const WINDOW = 600;
const LIMIT = 8;
const ORIGIN = /^https:\/\/([a-z0-9-]+\.)?react-interview-prep\.pages\.dev$/;
const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const SYSTEM =
  "You are a study helper inside a React interview prep site. Stay on the question in focus and the React, TypeScript, Next.js, CSS, browser and testing topics it raises. Answer in a few short sentences, with a small code example when it helps. Never invent APIs or sources. If a request is outside this scope, say so in one line.";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

async function allowed(ip) {
  const cache = caches.default;
  const key = new Request(`https://limit.internal/${encodeURIComponent(ip)}`);
  const hit = await cache.match(key);
  const used = hit ? Number(await hit.text()) || 0 : 0;
  if (used >= LIMIT) return false;
  await cache.put(key, new Response(String(used + 1), { headers: { "cache-control": `max-age=${WINDOW}` } }));
  return true;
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

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (!ORIGIN.test(origin) && !LOCAL.test(origin)) return json({ error: "Not allowed" }, 403);
  if (!env.GEMINI_API_KEY) return json({ error: "The assistant is not set up yet." }, 503);
  if (!(await allowed(request.headers.get("cf-connecting-ip") || "unknown"))) {
    return json({ error: "Too many messages just now. Try again in a few minutes." }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }

  if (!(await human(request, env, body.token))) return json({ error: "Finish the quick check and try again." }, 403);

  const message = String(body.message || "").slice(0, 1000).trim();
  if (!message) return json({ error: "Ask something first." }, 400);
  const context = String(body.context || "").slice(0, 6000);
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

  const contents = history.map((turn) => ({
    role: turn.role === "assistant" ? "model" : "user",
    parts: [{ text: String(turn.text || "").slice(0, 1200) }],
  }));
  contents.push({
    role: "user",
    parts: [{ text: (context ? `Question in focus:\n${context}\n\n` : "") + message }],
  });

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents,
      generationConfig: { temperature: 0.6, maxOutputTokens: 500 },
    }),
  });

  if (!res.ok) return json({ error: "The assistant is unavailable right now." }, 502);

  const data = await res.json();
  const reply = (data.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || "")
    .join("")
    .trim();
  if (!reply) return json({ error: "No answer came back. Try again." }, 502);
  return json({ reply });
}
