// Standalone pages for single questions and coding tasks.
// Rendered by Cloudflare Pages Functions from the same data the app uses, so
// each item gets its own URL, title and HTML without 193 hand-written files.
import { esc, prose, codingBlocks, DIFF } from "./render.js";

const SITE = "https://react-interview-prep.pages.dev";
const ORIGIN = SITE;
const VERIFY = '<meta name="google-site-verification" content="lzr2t41Kl0R0h8yvtbONTjnW1YPTQqwMkDXRCfxpYAo" />';

export function slug(text, maxWords = 12, maxChars = 68) {
  const words = String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .split("-")
    .filter(Boolean);
  const out = [];
  let length = 0;
  for (const word of words) {
    if (out.length >= maxWords) break;
    const next = length + (out.length ? 1 : 0) + word.length;
    if (next > maxChars) break;
    out.push(word);
    length = next;
  }
  return out.join("-");
}

function stripTags(html) {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// Plain text from the prose blocks, skipping code and figures, so the meta
// description reads like a sentence rather than a code dump.
function blockText(blocks) {
  const out = [];
  for (const b of blocks || []) {
    if (!b) continue;
    if (b.type === "p") out.push(b.text);
    else if (b.type === "qa") out.push(b.q, b.a);
    else if (b.type === "lines") out.push(...(b.lines || []));
    else if (b.type === "parts") {
      for (const part of b.parts || []) {
        if (part.label) out.push(part.label);
        out.push(...(part.lines || []));
        for (const row of part.rows || []) out.push(row.text);
      }
    } else if (b.type === "terms") out.push(...(b.rows || []).map((r) => r.text));
    else if (b.type === "mistake") out.push("Common mistake: " + b.text);
    else if (b.type === "example") out.push(b.text);
    else if (b.type === "table") out.push(...(b.head || []), ...(b.rows || []).flat());
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}

function clip(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return (stop > max * 0.5 ? cut.slice(0, stop + 1) : cut.replace(/\s+\S*$/, "") + "…").trim();
}

const TOPBAR = `<header class="topbar">
  <div class="topbar-inner">
    <a class="brand" href="/" aria-label="Interview Prep, home">
      <span class="brand-mark" aria-hidden="true">ip</span>
      <span class="brand-name">Interview&nbsp;Prep</span>
    </a>

    <nav class="topnav" aria-label="Sections">
      <a href="/questions/" aria-current="page">Questions</a>
      <a href="/questions/#/coding">Coding</a>
      <a href="/questions/#/guide">Guide</a>
      <a href="/questions/#/test">Test me</a>
      <a href="/playground/">Playground</a>
      <a href="/whiteboard/">Whiteboard</a>
      <a href="/blog/">Blog</a>
    </nav>

    <div class="topbar-tools">
      <button class="icon-btn" id="theme" type="button" aria-label="Switch theme" title="Switch theme">
        <svg class="i-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>
        <svg class="i-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>
      </button>
    </div>
  </div>
</header>`;

const COPY_SCRIPT = `<script>
document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-copy]");
  if (!button) return;
  const box = button.closest(".code");
  const code = box && box.querySelector("pre code");
  if (!code) return;
  const text = code.textContent;
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch (problem) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(area);
    area.select();
    try {
      copied = document.execCommand("copy");
    } catch (error) {}
    area.remove();
  }
  if (!copied) return;
  const original = button.innerHTML;
  button.textContent = "Copied";
  setTimeout(() => {
    button.innerHTML = original;
  }, 1400);
});
</script>`;

const THEME_SCRIPT = `<script>
const saved = localStorage.getItem("ip.theme");
let theme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
if (saved) {
  try {
    theme = JSON.parse(saved);
  } catch (problem) {}
}
document.documentElement.dataset.theme = theme;
document.getElementById("theme").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("ip.theme", JSON.stringify(next));
});
</script>`;

// Progress is the same localStorage keys the app uses: ip.studied for
// questions, ip.codingDone for coding tasks.
const PROGRESS_SCRIPT = (key, n) => `<script>
(() => {
  const KEY = ${JSON.stringify(key)};
  const N = ${JSON.stringify(n)};
  const button = document.getElementById("mark-done");
  if (!button) return;
  const read = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
      return new Set(Array.isArray(raw) ? raw.map(Number) : []);
    } catch (problem) {
      return new Set();
    }
  };
  const paint = (set) => {
    const on = set.has(N);
    button.setAttribute("aria-pressed", String(on));
    button.dataset.on = String(on);
    button.textContent = on ? button.dataset.labelOn : button.dataset.labelOff;
  };
  const set = read();
  paint(set);
  button.addEventListener("click", () => {
    const current = read();
    if (current.has(N)) current.delete(N);
    else current.add(N);
    try {
      localStorage.setItem(KEY, JSON.stringify([...current]));
    } catch (problem) {}
    paint(current);
  });
})();
</script>`;

function head({ title, description, canonical, image, jsonld }) {
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
${VERIFY}
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${canonical}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="Interview Prep" />
<meta property="og:url" content="${canonical}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:image" content="${image}" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Interview Prep: the ip mark and the site name" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${image}" />
<meta name="color-scheme" content="dark light" />
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml" />
<link rel="stylesheet" href="/assets/style.css" />
<link rel="stylesheet" href="/assets/landing.css" />
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
<link rel="stylesheet" href="/assets/rose.css?v=20261230-answers" />\n<link rel="stylesheet" href="/assets/motion.css" />\n<script src="/assets/theme.js"></script>\n</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${TOPBAR}
<main id="main" class="lp">
  <article class="post">
`;
}

function tail({ scripts }) {
  return `  </article>
</main>
<footer class="foot" id="site-footer"></footer>
<script src="/assets/footer.js" defer></script>
<script src="/assets/chat.js" defer></script>
${THEME_SCRIPT}
${COPY_SCRIPT}
${scripts}
</body>
</html>
`;
}

const textOf = (item) => item.text || item.q || item.title || "";

function pager(prev, next, kind) {
  const base = kind === "c" ? "task" : "q";
  const href = (item) => `/${base}/${item.n}-${slug(textOf(item))}/`;
  const label = (item) => clip(textOf(item), 64);
  return `<nav class="q-nav" aria-label="More ${kind === "q" ? "questions" : "tasks"}">
    <a class="q-nav-back" href="/questions/${kind === "c" ? "#/coding" : ""}">All ${kind === "q" ? "questions" : "coding tasks"}</a>
    <div class="q-nav-pn${prev && next ? "" : " single"}">
      ${prev ? `<a class="q-nav-link" rel="prev" href="${href(prev)}"><span>Previous</span>${esc(label(prev))}</a>` : ""}
      ${next ? `<a class="q-nav-link q-nav-next" rel="next" href="${href(next)}"><span>Next</span>${esc(label(next))}</a>` : ""}
    </div>
  </nav>`;
}

export function questionPage({ item, prev, next, total, category }) {
  const answer = prose(item.blocks);
  const raw = blockText(item.blocks);
  const text = raw.length >= 60 ? raw : `${textOf(item).replace(/\.$/, "")}. ${raw}`.trim();
  const description = clip(text, 155);
  const path = `/q/${item.n}-${slug(textOf(item))}/`;
  const canonical = ORIGIN + path;
  const title = `${textOf(item)} — Interview Prep`;
  const image = ORIGIN + "/assets/og.png";

  const jsonld = {
    "@context": "https://schema.org",
    "@type": "QAPage",
    mainEntity: {
      "@type": "Question",
      name: textOf(item),
      text: textOf(item),
      answerCount: 1,
      dateCreated: "2026-12-24",
      author: { "@type": "Organization", name: "Interview Prep" },
      acceptedAnswer: {
        "@type": "Answer",
        text: clip(text, 1200),
        url: canonical,
        dateCreated: "2026-12-24",
        author: { "@type": "Organization", name: "Interview Prep" },
      },
    },
  };

  return (
    head({ title, description, canonical, image, jsonld }) +
    `    <header class="post-head">
      <p class="post-kicker">${esc(category)} · ${esc(DIFF[item.difficulty] || "Question")}</p>
      <h1 class="post-title">${esc(textOf(item))}</h1>
      <div class="post-meta">
        <span>Question ${item.n} of ${total}</span>
        <span>${esc(category)}</span>
        <span>${esc(DIFF[item.difficulty] || "")}</span>
      </div>
    </header>

    <div class="post-body">
      <details class="answer-reveal"><summary><span class="answer-show">Show answer</span><span class="answer-hide">Hide answer</span></summary><div class="prose">${answer}</div></details>
    </div>

    <div class="q-actions">
      <button class="q-mark" id="mark-done" type="button" aria-pressed="false" data-label-off="Mark studied" data-label-on="Studied">Mark studied</button>
      <a class="q-open" href="/questions/#/q${item.n}">Open it in the list</a>
    </div>

` +
    pager(prev, next, "q") +
    tail({ scripts: PROGRESS_SCRIPT("ip.studied", item.n) })
  );
}

export function taskPage({ item, prev, next, total, category }) {
  const answer = prose(codingBlocks(item));
  const raw = blockText(codingBlocks(item));
  const text = raw.length >= 120 ? raw : `${textOf(item).replace(/\.$/, "")}. ${raw}`.trim();
  const description = clip(text, 155);
  const path = `/task/${item.n}-${slug(textOf(item))}/`;
  const canonical = ORIGIN + path;
  const title = `${textOf(item)} — Interview Prep`;
  const image = ORIGIN + "/assets/og.png";

  const jsonld = {
    "@context": "https://schema.org",
    "@type": "QAPage",
    mainEntity: {
      "@type": "Question",
      name: textOf(item),
      text: textOf(item),
      answerCount: 1,
      dateCreated: "2026-12-24",
      author: { "@type": "Organization", name: "Interview Prep" },
      acceptedAnswer: {
        "@type": "Answer",
        text: clip(text, 1200),
        url: canonical,
        dateCreated: "2026-12-24",
        author: { "@type": "Organization", name: "Interview Prep" },
      },
    },
  };

  return (
    head({ title, description, canonical, image, jsonld }) +
    `    <header class="post-head">
      <p class="post-kicker">Coding task · ${esc(DIFF[item.difficulty] || "")}</p>
      <h1 class="post-title">${esc(textOf(item))}</h1>
      <div class="post-meta">
        <span>Task ${item.n} of ${total}</span>
        <span>${esc(DIFF[item.difficulty] || "")}</span>
      </div>
    </header>

    <div class="post-body">
      <details class="answer-reveal"><summary><span class="answer-show">Show answer</span><span class="answer-hide">Hide answer</span></summary><div class="prose">${answer}</div></details>
    </div>

    <div class="q-actions">
      <button class="q-mark" id="mark-done" type="button" aria-pressed="false" data-label-off="Mark done" data-label-on="Done">Mark done</button>
      <a class="q-open" href="/questions/#/c${item.n}">Open it in the list</a>
    </div>

` +
    pager(prev, next, "c") +
    tail({ scripts: PROGRESS_SCRIPT("ip.codingDone", item.n) })
  );
}

export function notFoundPage(path) {
  const canonical = ORIGIN + "/questions/";
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
${VERIFY}
<title>Not found — Interview Prep</title>
<meta name="robots" content="noindex" />
<link rel="canonical" href="${canonical}" />
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml" />
<link rel="stylesheet" href="/assets/style.css" />
<link rel="stylesheet" href="/assets/landing.css" />
<link rel="stylesheet" href="/assets/rose.css?v=20261230-answers" />\n<link rel="stylesheet" href="/assets/motion.css" />\n<script src="/assets/theme.js"></script>\n</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${TOPBAR}
<main id="main" class="lp">
  <article class="post">
    <header class="post-head">
      <p class="post-kicker">404</p>
      <h1 class="post-title">That page is not here.</h1>
      <p class="post-standfirst">The question or task you asked for does not exist. Everything is on the list.</p>
      <div class="post-meta"><span><a href="/questions/">All 153 questions</a></span></div>
    </header>
  </article>
</main>
<footer class="foot" id="site-footer"></footer>
<script src="/assets/footer.js" defer></script>
<script src="/assets/chat.js" defer></script>
${THEME_SCRIPT}
</body>
</html>
`;
}

// Resolve the request path against one collection and answer with HTML.
export async function handle(context, kind) {
  const url = new URL(context.request.url);
  const segments = (context.params.path || []).filter(Boolean);
  const dataPath = kind === "q" ? "/data/questions.json" : "/data/coding.json";

  const asset = await context.env.ASSETS.fetch(new URL(dataPath, url.origin).toString());
  if (!asset.ok) return new Response("Data unavailable", { status: 500 });

  const data = await asset.json();
  const items = (kind === "q" ? data.questions : data.items).map((item) => ({
    ...item,
    text: kind === "q" ? item.q : item.title,
  }));
  const base = kind === "q" ? "/q/" : "/task/";

  if (!segments.length) {
    return Response.redirect(ORIGIN + "/questions/" + (kind === "c" ? "#/coding" : ""), 302);
  }

  const match = /^(\d+)(?:-(.*))?$/.exec(segments[0]);
  if (!match || segments.length > 1) {
    return new Response(notFoundPage(url.pathname), {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }

  const n = Number(match[1]);
  const index = items.findIndex((item) => item.n === n);
  if (index === -1) {
    return new Response(notFoundPage(url.pathname), {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }

  const item = items[index];
  const expected = `${n}-${slug(item.text)}`;
  if (match[2] !== slug(item.text)) {
    return Response.redirect(`${ORIGIN}${base}${expected}/`, 301);
  }

  const categories = data.categories || [];
  const category = kind === "q" ? categories.find((c) => c.id === item.cat)?.name || "Question" : "Coding task";

  const html =
    kind === "q"
      ? questionPage({ item, prev: items[index - 1], next: items[index + 1], total: items.length, category })
      : taskPage({ item, prev: items[index - 1], next: items[index + 1], total: items.length, category });

  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=600, s-maxage=3600",
    },
  });
}
