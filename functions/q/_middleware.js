// The question and task pages come from a shared template that does not load the
// site nav, so the phone menu never appeared on them. Add the script here until
// the template carries it itself.
const NAV = '<script type="module" src="/assets/nav.js"></script>';

export async function onRequest(context) {
  const response = await context.next();
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html")) return response;

  const html = await response.text();
  if (html.includes(NAV)) return new Response(html, response);

  const headers = new Headers(response.headers);
  headers.delete("content-length");

  return new Response(html.replace("</body>", NAV + "</body>"), { status: response.status, headers });
}
