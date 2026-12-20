const json = (body) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export async function onRequestGet({ env }) {
  return json({ turnstile: !!env.TURNSTILE_SECRET });
}
