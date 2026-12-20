export async function onRequestGet() {
  const out = {};
  for (const iterations of [100000, 300000, 600000]) {
    try {
      const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("pw"), "PBKDF2", false, ["deriveBits"]);
      const start = Date.now();
      await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode("salt"), iterations, hash: "SHA-256" }, key, 256);
      out[iterations] = { ok: true, ms: Date.now() - start };
    } catch (error) {
      out[iterations] = { ok: false, error: String((error && error.message) || error), name: String((error && error.name) || "") };
    }
  }
  return new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
