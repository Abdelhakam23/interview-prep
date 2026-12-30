import { push as pushStudied, touched as studiedTouched } from "./sync.js";
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      return;
    }
  },
};

const state = {
  questions: [],
  coding: [],
  guide: [],
  qt: null,
  categories: [],
  studied: new Set(store.get("ip.studied", [])),
  codingDone: new Set(store.get("ip.codingDone", [])),
  last: store.get("ip.last", null),
  open: new Set(),
  query: "",
  difficulty: "all",
  view: "questions",
  cat: "all",
  list: [],
  listIds: [],
};

// Studied marks that came back from the account replace this tab's copy.
window.addEventListener("ip:studied", (event) => {
  const next = new Set();
  for (const item of Array.isArray(event.detail) ? event.detail : []) {
    const n = Number(item);
    if (Number.isInteger(n)) next.add(n);
  }
  state.studied = next;
  try {
    paintStudied();
  } catch (error) {}
});

const paras = (text) => {
  const t = String(text).replace(/\s+/g, " ").trim();
  if (!t) return [""];
  // Split on sentence ends that sit outside inline code, so a dot inside a
  // span such as `React.ReactNode` cannot cut the span in half.
  const sentences = [];
  let cur = "";
  let inCode = false;
  for (let i = 0; i < t.length; i += 1) {
    const ch = t[i];
    cur += ch;
    if (ch === "`") {
      inCode = !inCode;
      continue;
    }
    if (inCode || (ch !== "." && ch !== "!" && ch !== "?")) continue;
    const after = t[i + 1];
    if (after !== undefined && after !== " ") continue;
    let j = i + 1;
    while (j < t.length && (t[j] === '"' || t[j] === "'" || t[j] === ")" || t[j] === "]")) {
      cur += t[j];
      j += 1;
    }
    sentences.push(cur.trim());
    cur = "";
    i = j - 1;
  }
  if (cur.trim()) sentences.push(cur.trim());
  const out = [];
  let block = "";
  let count = 0;
  for (const sentence of sentences) {
    const next = block ? `${block} ${sentence}` : sentence;
    if (block && (count >= 2 || next.length > 200)) {
      out.push(block);
      block = sentence;
      count = 1;
    } else {
      block = next;
      count += 1;
    }
  }
  if (block) out.push(block);
  return out;
};

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const deco = (s) => String(s).replace(/`/g, "");

const termText = (b) => b.rows.map(({ term, text }) => `${term}: ${text}`).join("\n");

const tableText = (b) => [b.head.join(" | "), ...b.rows.map((r) => r.join(" | "))].join("\n");

const partText = (p) => [p.label || "", ...(p.lines || []).map(deco), ...(p.rows || []).map(({ term, text }) => `${term}: ${text}`)].filter(Boolean).join("\n");

const studyText = (b) => {
  if (b.type === "lines") return b.lines.map(deco).join("\n");
  if (b.type === "table") return tableText(b);
  if (b.type === "parts") return b.parts.map(partText).join("\n\n");
  if (b.type === "example") return b.code + "\n" + b.text;
  if (b.type === "mistake") return "Common mistake: " + b.text;
  return "";
};

const plain = (blocks) =>
  (blocks || [])
    .map((b) => (b.type === "p" ? b.text : b.type === "qa" ? b.q + " " + b.a : b.type === "code" ? b.code : b.type === "terms" ? termText(b) : studyText(b)))
    .join(" ")
    .toLowerCase();

const DIFF = { e: "Easy", m: "Medium", h: "Hard" };

// Same slug rule as the Pages Function and scripts/sitemap.mjs, so the link in
// a row points at the standalone page that actually exists.
function pageSlug(text, maxWords = 12, maxChars = 68) {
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

const ROW_LINK_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5"/><path d="M19 5l-7.5 7.5"/><path d="M18 14v4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4"/></svg>`;

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.dataset.show = "true";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.dataset.show = "false"), 1600);
}

const KEYWORDS =
  "const|let|var|function|return|if|else|for|while|of|in|new|class|extends|import|export|from|default|async|await|try|catch|finally|throw|typeof|instanceof|switch|case|break|continue|do|void|yield|delete|this";
const TYPES =
  "interface|type|enum|implements|readonly|public|private|protected|as|satisfies|namespace|declare";

const TOKEN_RE = new RegExp(
  "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)" + // 1 comment
    "|(\"(?:[^\"\\\\\\n]|\\\\.)*\"|'(?:[^'\\\\\\n]|\\\\.)*'|`(?:[^`\\\\]|\\\\.)*`)" + // 2 string
    "|\\b(" + KEYWORDS + ")\\b" + // 3 keyword
    "|\\b(" + TYPES + ")\\b" + // 4 type word
    "|\\b(\\d+(?:\\.\\d+)?)\\b", // 5 number
  "g"
);

function highlight(code) {
  let out = "";
  let last = 0;
  for (const m of code.matchAll(TOKEN_RE)) {
    out += esc(code.slice(last, m.index));
    const cls = m[1] ? "tok-com" : m[2] ? "tok-str" : m[3] ? "tok-key" : m[4] ? "tok-type" : "tok-num";
    out += `<span class="${cls}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  out += esc(code.slice(last));
  return out;
}

const haystack = new Map();

function buildIndex() {
  for (const q of state.questions) {
    haystack.set("q" + q.n, (q.q + " " + plain(q.blocks)).toLowerCase());
  }
  for (const c of state.coding) {
    const follow = (c.followups || []).map((f) => f.text + " " + plain(f.blocks)).join(" ");
    haystack.set("c" + c.n, (c.title + " " + plain(c.blocks) + " " + follow).toLowerCase());
  }
}

function searchResults(query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return null;
  const hits = [];
  for (const q of state.questions) {
    const text = haystack.get("q" + q.n) || "";
    if (terms.every((t) => text.includes(t))) {
      const score = terms.reduce((s, t) => s + (q.q.toLowerCase().includes(t) ? 6 : 1), 0);
      hits.push({ kind: "q", item: q, score });
    }
  }
  for (const c of state.coding) {
    const text = haystack.get("c" + c.n) || "";
    if (terms.every((t) => text.includes(t))) {
      const score = terms.reduce((s, t) => s + (c.title.toLowerCase().includes(t) ? 6 : 1), 0);
      hits.push({ kind: "c", item: c, score });
    }
  }
  return hits.sort((a, b) => b.score - a.score);
}

function mark(text, query) {
  const safe = esc(text).replace(/`([^`]+)`/g, "<code>$1</code>");
  const terms = query.trim().split(/\s+/).filter((t) => t.length > 1).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!terms.length) return safe;
  return safe.replace(new RegExp("(" + terms.join("|") + ")", "gi"), "<mark>$1</mark>");
}

function codeLang(code) {
  if (/^\s*</.test(code)) return "jsx";
  if (/\b(interface|type)\s+\w+|:\s*(string|number|boolean)\b|<[A-Z]\w*>/.test(code)) return "ts";
  return "js";
}

const COPY_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M6 15V6a2 2 0 0 1 2-2h8"/></svg>`;

function codeBlock(code, label) {
  return `<div class="code">
    <div class="code-top">
      <span class="code-lang">${label || codeLang(code)}</span>
      <button class="copy" type="button" data-copy>${COPY_ICON}Copy</button>
    </div>
    <pre><code>${highlight(code)}</code></pre>
  </div>`;
}

const LINK_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 13.5a4.5 4.5 0 0 0 6.4 0l2.1-2.1a4.5 4.5 0 0 0-6.4-6.4l-1.1 1.1"/><path d="M13.5 10.5a4.5 4.5 0 0 0-6.4 0l-2.1 2.1a4.5 4.5 0 0 0 6.4 6.4l1.1-1.1"/></svg>`;

function answerTools(id) {
  const question = id.startsWith("q");
  return `<div class="answer-tools${question ? " answer-tools-question" : ""}">
    ${question ? `<button class="copy-quiet copy-combined" type="button" data-copy-qa aria-label="Copy question and answer">${COPY_ICON}<span>Copy Q&amp;A</span></button>` : ""}
    <button class="copy-quiet" type="button" data-copy-q="${id}">${COPY_ICON}Copy question</button>
    <button class="copy-quiet" type="button" data-copy-a="${id}">${COPY_ICON}Copy answer</button>
    <button class="copy-quiet" type="button" data-copy-link="${id}">${LINK_ICON}Copy link</button>
  </div>`;
}

function answerText(blocks) {
  return blocks
    .map((b) => {
      if (b.type === "code") return "```" + codeLang(b.code) + "\n" + b.code + "\n```";
      if (b.type === "qa") return b.q + "\n" + b.a;
      if (b.type === "terms") return termText(b);
      if (b.type === "table") return tableText(b);
      if (b.type === "parts") return b.parts.map(partText).join("\n\n");
      if (b.type === "example") return "```" + codeLang(b.code) + "\n" + b.code + "\n```\n\n" + b.text;
      return studyText(b) || b.text || "";
    })
    .filter(Boolean)
    .join("\n\n");
}

function codingBlocks(c) {
  return [
    ...(c.blocks || []),
    ...(c.followups || []).flatMap((f) => [
      { type: "p", text: "Follow-up: " + f.text },
      ...(f.blocks || []),
    ]),
  ];
}

function copyText(id) {
  const isQuestion = id.startsWith("q");
  const n = Number(id.slice(1));
  const item = isQuestion ? state.questions.find((q) => q.n === n) : state.coding.find((c) => c.n === n);
  if (!item) return null;
  return {
    question: isQuestion ? item.q : item.title,
    answer: answerText(isQuestion ? item.blocks : codingBlocks(item)),
  };
}

function copyBlockText(block) {
  const code = $("pre code", block);
  if (code) return "```\n" + code.textContent.replace(/\s+$/, "") + "\n```";
  const source = $("figcaption", block) || block;
  const text = source.cloneNode(true);
  $$("code", text).forEach((inline) => inline.replaceWith("`" + inline.textContent + "`"));
  return text.textContent.replace(/\s+/g, " ").trim();
}

function questionAndAnswer(button) {
  const row = button.closest(".item");
  const out = [$(".item-q", row).textContent.trim()];
  $$(".prose > *", row).forEach((block) => {
    const children = block.classList.contains("study-answer") ? [...block.children] : [block];
    children.forEach((child) => {
      if (child.classList.contains("study-parts")) {
        $$(".study-part", child).forEach((part) => {
          const heading = $("h3", part);
          if (heading) out.push(heading.textContent.trim());
          $$("p", part).forEach((paragraph) => {
            const text = copyBlockText(paragraph);
            if (text) out.push(text);
          });
          $$(".answer-terms > div", part).forEach((term) => out.push(term.textContent.replace(/\s+/g, " ").trim()));
        });
        return;
      }
      const text = copyBlockText(child);
      if (text) out.push(text);
    });
  });
  return out.join("\n\n");
}

function copyWithSelection(text) {
  const previousFocus = document.activeElement;
  const input = document.createElement("textarea");
  input.value = text;
  input.readOnly = true;
  input.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
  document.body.append(input);
  try {
    input.select();
    input.setSelectionRange(0, text.length);
    if (!document.execCommand("copy")) throw new Error("Copy failed");
  } finally {
    input.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

const copyTimers = new WeakMap();

function showCopied(button) {
  const label = $("span", button);
  button.dataset.copied = "true";
  label.textContent = "Copied";
  clearTimeout(copyTimers.get(button));
  copyTimers.set(button, setTimeout(() => {
    delete button.dataset.copied;
    label.textContent = "Copy Q&A";
  }, 1600));
}

async function writeClipboard(text, button) {
  try {
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); }
      catch { copyWithSelection(text); }
    } else {
      copyWithSelection(text);
    }
    if (button) showCopied(button);
    toast("Copied to clipboard");
  } catch {
    toast("Copy failed");
  }
}

const FIGURES = {
  "event-loop": `<figure class="fig">
<svg viewBox="0 0 360 356" role="img" aria-label="The event loop: the call stack, then microtasks, then render, then one macrotask, and back to the stack">
  <path class="fig-arrow" d="M320 296 H338 V44 H324"/>
  <path class="fig-arrow" d="M330 38 l-8 6 8 6"/>
  <text class="fig-s" x="350" y="176" transform="rotate(90 350 176)" text-anchor="middle">next turn</text>
  <rect class="fig-box" x="20" y="16" width="300" height="56" rx="10"/>
  <text class="fig-t" x="36" y="40">Call stack</text>
  <text class="fig-s" x="36" y="57">runs your code, one frame at a time</text>
  <path class="fig-line" d="M170 72 V94"/>
  <path class="fig-line" d="M164 88 l6 6 6-6"/>
  <rect class="fig-box alt" x="20" y="100" width="300" height="56" rx="10"/>
  <text class="fig-t" x="36" y="124">Microtasks</text>
  <text class="fig-s" x="36" y="141">promise callbacks, queueMicrotask</text>
  <path class="fig-line" d="M170 156 V178"/>
  <path class="fig-line" d="M164 172 l6 6 6-6"/>
  <rect class="fig-box" x="20" y="184" width="300" height="56" rx="10"/>
  <text class="fig-t" x="36" y="208">Render</text>
  <text class="fig-s" x="36" y="225">style, layout, paint, only if needed</text>
  <path class="fig-line" d="M170 240 V262"/>
  <path class="fig-line" d="M164 256 l6 6 6-6"/>
  <rect class="fig-box" x="20" y="268" width="300" height="56" rx="10"/>
  <text class="fig-t" x="36" y="292">Macrotasks</text>
  <text class="fig-s" x="36" y="309">setTimeout, I/O, user events: one per turn</text>
</svg>
<figcaption>One task at a time. The microtask queue is emptied completely before the next macrotask, and the browser only gets to paint between turns.</figcaption>
</figure>`,
  "render-pipeline": `<figure class="fig">
<svg viewBox="0 0 360 412" role="img" aria-label="HTML to DOM and CSS to CSSOM, then style, layout, paint and composite">
  <rect class="fig-box" x="20" y="16" width="140" height="40" rx="9"/>
  <text class="fig-t" x="90" y="41" text-anchor="middle">HTML</text>
  <rect class="fig-box" x="200" y="16" width="140" height="40" rx="9"/>
  <text class="fig-t" x="270" y="41" text-anchor="middle">CSS</text>
  <path class="fig-line" d="M90 56 V78"/>
  <path class="fig-line" d="M84 72 l6 6 6-6"/>
  <path class="fig-line" d="M270 56 V78"/>
  <path class="fig-line" d="M264 72 l6 6 6-6"/>
  <rect class="fig-box" x="20" y="84" width="140" height="40" rx="9"/>
  <text class="fig-t" x="90" y="109" text-anchor="middle">DOM tree</text>
  <rect class="fig-box" x="200" y="84" width="140" height="40" rx="9"/>
  <text class="fig-t" x="270" y="109" text-anchor="middle">CSSOM</text>
  <path class="fig-line" d="M90 124 V146"/>
  <path class="fig-line" d="M84 140 l6 6 6-6"/>
  <path class="fig-line" d="M270 124 V146"/>
  <path class="fig-line" d="M264 140 l6 6 6-6"/>
  <rect class="fig-box" x="20" y="152" width="320" height="42" rx="9"/>
  <text class="fig-t" x="180" y="178" text-anchor="middle">Style: rules matched to nodes</text>
  <path class="fig-line" d="M180 194 V216"/>
  <path class="fig-line" d="M174 210 l6 6 6-6"/>
  <rect class="fig-box alt" x="20" y="222" width="320" height="42" rx="9"/>
  <text class="fig-t" x="180" y="248" text-anchor="middle">Layout: geometry (reflow)</text>
  <path class="fig-line" d="M180 264 V286"/>
  <path class="fig-line" d="M174 280 l6 6 6-6"/>
  <rect class="fig-box alt" x="20" y="292" width="320" height="42" rx="9"/>
  <text class="fig-t" x="180" y="318" text-anchor="middle">Paint: pixels per layer (repaint)</text>
  <path class="fig-line" d="M180 334 V356"/>
  <path class="fig-line" d="M174 350 l6 6 6-6"/>
  <rect class="fig-box" x="20" y="362" width="320" height="42" rx="9"/>
  <text class="fig-t" x="180" y="388" text-anchor="middle">Composite: layers onto the screen</text>
</svg>
<figcaption>Changing width, height, font size or position sends the work back to Layout. Changing only a colour skips Layout and goes to Paint.</figcaption>
</figure>`,
};

function prose(blocks, query = "") {
  const html = blocks
    .map((b) => {
      if (b.type === "code") return codeBlock(b.code, b.label);
      if (b.type === "figure") return FIGURES[b.id] || "";
      if (b.type === "lines") return `<div class="study-lines">${b.lines.flatMap((line) => paras(line)).map((line) => `<p>${mark(line, query)}</p>`).join("")}</div>`;
      if (b.type === "table") return `<div class="study-table-wrap"><table class="study-table"><thead><tr>${b.head.map((h) => `<th>${mark(h, query)}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${mark(c, query)}</th>` : `<td data-label="${esc(b.head[i] || "")}">${mark(c, query)}</td>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
      if (b.type === "parts") return `<div class="study-parts">${b.parts.map((p) => `<section class="study-part">${p.label ? `<h3>${mark(p.label, query)}</h3>` : ""}${(p.lines || []).flatMap((line) => paras(line)).map((line) => `<p>${mark(line, query)}</p>`).join("")}${p.rows ? `<dl class="answer-terms${p.roomy ? " answer-terms-roomy" : ""}">${p.rows.map(({ term, text }) => `<div><dt><code>${mark(term, query)}</code></dt><dd>${mark(text, query)}</dd></div>`).join("")}</dl>` : ""}</section>`).join("")}</div>`;
      if (b.type === "example") return `<div class="study-example">${codeBlock(b.code)}<p>${mark(b.text, query)}</p></div>`;
      if (b.type === "mistake") return `<aside class="study-mistake"><p><strong>Common mistake:</strong> ${mark(b.text, query)}</p></aside>`;
      if (b.type === "terms") return `<dl class="answer-terms${b.roomy ? " answer-terms-roomy" : ""}">${b.rows.map(({ term, text }) => `<div><dt><code>${mark(term, query)}</code></dt><dd>${mark(text, query)}</dd></div>`).join("")}</dl>`;
      if (b.type === "p") return `<p>${mark(b.text, query)}</p>`;
      if (b.type === "qa") return `<p class="qa-q">${mark(b.q, query)}</p><p>${mark(b.a, query)}</p>`;
      return "";
    })
    .join("");
  return blocks.some((b) => b.type === "lines" || b.type === "parts") ? `<div class="study-answer">${html}</div>` : html;
}

function diffBadge(d) {
  return `<span class="diff" data-d="${d}"><i></i>${DIFF[d]}</span>`;
}

function questionRow(q, query) {
  const id = "q" + q.n;
  const open = state.open.has(id);
  const studied = state.studied.has(q.n);
  return `<article class="item" data-id="${id}" data-open="${open}" data-studied="${studied}">
    <div class="item-head" role="button" tabindex="0" aria-expanded="${open}" data-toggle="${id}">
      <span class="item-n">${String(q.n).padStart(2, "0")}</span>
      <div class="item-body">
        <h2 class="item-q">${mark(q.q, query)}</h2>
        <span class="item-meta">
          ${diffBadge(q.difficulty)}
        </span>
      </div>
      <span class="item-side">
        <a class="row-link" href="/q/${q.n}-${pageSlug(q.q)}/" aria-label="Open question ${q.n} on its own page" title="Open on its own page" data-row-link>${ROW_LINK_ICON}</a>
        <button class="studied" type="button" aria-pressed="${studied}" aria-label="${studied ? "Studied" : "Mark studied"}" data-studied-btn="${q.n}">
          <span class="studied-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg></span>
          <span class="studied-label">${studied ? "Studied" : "Mark studied"}</span>
        </button>
        <span class="chev"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span>
      </span>
    </div>
    <div class="answer"><div class="answer-in"><div class="answer-pad">${answerTools(id)}<details class="answer-reveal"><summary><span class="answer-show">Show answer</span><span class="answer-hide">Hide answer</span></summary><div class="prose">${prose(q.blocks, query)}</div></details></div></div></div>
  </article>`;
}

function codingRow(c, query, badge) {
  const id = "c" + c.n;
  const open = state.open.has(id);
  const done = state.codingDone.has(c.n);
  return `<article class="item" data-id="${id}" data-open="${open}" data-studied="${done}">
    <div class="item-head" role="button" tabindex="0" aria-expanded="${open}" data-toggle="${id}">
      <span class="item-n">${String(c.n).padStart(2, "0")}</span>
      <div class="item-body">
        <h2 class="item-q">${mark(c.title, query)}</h2>
        <span class="item-meta">
          ${badge ? `<span class="code-chip">Coding task</span>` : ""}
          ${diffBadge(c.difficulty)}
        </span>
      </div>
      <span class="item-side">
        <a class="row-link" href="/task/${c.n}-${pageSlug(c.title)}/" aria-label="Open task ${c.n} on its own page" title="Open on its own page" data-row-link>${ROW_LINK_ICON}</a>
        <button class="studied" type="button" aria-pressed="${done}" aria-label="${done ? "Done" : "Mark done"}" data-coding-done-btn="${c.n}">
          <span class="studied-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg></span>
          <span class="studied-label">${done ? "Done" : "Mark done"}</span>
        </button>
        <span class="chev"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span>
      </span>
    </div>
    <div class="answer"><div class="answer-in"><div class="answer-pad">${answerTools(id)}<details class="answer-reveal"><summary><span class="answer-show">Show answer</span><span class="answer-hide">Hide answer</span></summary><div class="prose">${prose(codingBlocks(c), query)}</div></details></div></div></div>
  </article>`;
}

const CAT_DESC = {
  "js-ts": "The language underneath everything: the event loop, closures, this, promises, and the TypeScript that keeps it honest.",
  web: "What the browser does before your code runs: DNS, TLS, the render pipeline, storage, CORS, and the HTTP under every fetch.",
  react: "How React renders, what the hooks really do, and the architecture questions that come after them.",
  state: "Client state, server state, Redux, and TanStack Query — where each kind of data belongs.",
  next: "The App Router, Server Components, caching, and the boundary between server and client.",
  css: "Layout, the cascade, responsive strategy, and how to keep a large stylesheet from becoming a fight.",
  testing: "What to test at each level, the queries to reach for, and how to debug a flaky run.",
  a11y: "What WCAG AA actually asks for, and how to build a modal or a form that a keyboard can use.",
  perf: "How to find the real bottleneck, and what to fix first when a page feels slow.",
  arch: "Folders, boundaries, security, and the decisions that outlive the feature.",
  craft: "Estimating, reviewing, and working with AI agents without handing over your judgement.",
  people: "The round that decides the offer: your story, the trade-offs you have made, the questions you ask.",
  scenario: "Open-ended tasks: build this, fix this, refactor this. The same shape as the live round.",
};

function head({ eyebrow, title, sub, meta, aside, slim }) {
  return `<header class="view-head${aside ? " has-aside" : ""}${slim ? " slim" : ""}">
    <div class="view-head-text">
      ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ""}
      <h1>${title}</h1>
      ${sub ? `<p>${sub}</p>` : ""}
      ${meta ? `<div class="view-meta">${meta}</div>` : ""}
    </div>
    ${aside ? `<div class="view-aside">${aside}</div>` : ""}
  </header>`;
}

function jumpIn() {
  const rows = [
    ["#/test", "Test me", "One at a time, answer hidden", state.questions.length],
    ["#/coding", "Coding tasks", "Easy to hard, with solutions", state.coding.length],
    ["#/guide", "Redux, Query, Zustand", "Where each kind of state belongs", "Guide"],
  ];
  return `<div class="jump">
    <p class="label">Jump in</p>
    ${rows
      .map(
        ([href, name, note, count]) => `<a class="jump-row" href="${href}">
      <span class="jump-text"><span class="jump-name">${esc(name)}</span><span class="jump-note">${esc(note)}</span></span>
      <span class="jump-n">${esc(count)}</span>
    </a>`
      )
      .join("")}
  </div>`;
}

function toolbar(count) {
  const d = state.difficulty;
  return `<div class="toolbar">
    <div class="seg" role="group" aria-label="Difficulty">
      <button type="button" data-diff="all" aria-pressed="${d === "all"}">All</button>
      <button type="button" data-diff="e" aria-pressed="${d === "e"}">Easy</button>
      <button type="button" data-diff="m" aria-pressed="${d === "m"}">Medium</button>
      <button type="button" data-diff="h" aria-pressed="${d === "h"}">Hard</button>
    </div>
    <span class="result-count"><b>${count}</b> ${count === 1 ? "item" : "items"}</span>
    <span class="spacer"></span>
    <button class="ghost" type="button" data-expand="none">Collapse</button>
  </div>`;
}

function filteredQuestions() {
  const q = state.query.trim().toLowerCase();
  return state.questions.filter((item) => {
    if (state.cat !== "all" && item.cat !== state.cat) return false;
    if (state.difficulty !== "all" && item.difficulty !== state.difficulty) return false;
    if (!q) return true;
    const terms = q.split(/\s+/);
    const text = haystack.get("q" + item.n) || "";
    return terms.every((t) => text.includes(t));
  });
}

function topicProgress() {
  const list = state.questions.filter((q) => q.cat === state.cat);
  const done = list.filter((q) => state.studied.has(q.n)).length;
  return `${done} of ${list.length} studied`;
}

function topicStat(cat) {
  const list = state.questions.filter((q) => cat === "all" || q.cat === cat);
  const done = list.filter((q) => state.studied.has(q.n)).length;
  return { done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
}

function topicCount(cat) {
  const s = topicStat(cat);
  return `${s.done}/${s.total}`;
}

function topicRow(cat, name, href, current) {
  const { done, total, pct } = topicStat(cat);
  return `<a class="topic" href="${href}" data-cat="${cat}" aria-current="${current}" aria-label="${esc(name)}: ${done} of ${total} studied, ${pct}%"><span class="topic-name">${esc(name)}</span><span class="topic-n">${done}/${total}</span><span class="topic-pct">${pct}%</span><span class="topic-bar"${pct ? "" : " hidden"} aria-hidden="true"><i style="width:${pct}%"></i></span></a>`;
}

function codingDoneCount() {
  return state.coding.filter((c) => state.codingDone.has(c.n)).length;
}

function renderTopicProgress() {
  const el = $("#cat-progress");
  if (el) el.textContent = topicProgress();
}

const BATCH = 18;
let queue = [];
let rowOf = null;
let listTotal = 0;
let moreObserver = null;

function listFoot() {
  return `<div class="list-foot" id="list-foot" hidden>
    <button class="ghost more" type="button" id="more">Show more</button>
    <span class="list-count" id="list-count"></span>
  </div>`;
}

function appendBatch() {
  const list = $("#list");
  if (!list || !queue.length) return;
  list.insertAdjacentHTML("beforeend", queue.splice(0, BATCH).map(rowOf).join(""));
  const foot = $("#list-foot");
  if (foot) foot.hidden = queue.length === 0;
  const count = $("#list-count");
  if (count) count.textContent = `${listTotal - queue.length} of ${listTotal}`;
  if (queue.length) fillViewport();
}

function fillViewport() {
  const foot = $("#list-foot");
  if (foot && foot.getBoundingClientRect().top < window.innerHeight + 600) appendBatch();
}

function mountList(items, render, ids) {
  state.list = items;
  state.listIds = ids;
  listTotal = items.length;
  queue = items.slice();
  rowOf = render;
  $("#list").innerHTML = "";
  appendBatch();
  openFirst();
  watchFoot();
}

function watchFoot() {
  const foot = $("#list-foot");
  if (!foot) return;
  moreObserver ??= new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) appendBatch();
    },
    { rootMargin: "600px" }
  );
  moreObserver.disconnect();
  moreObserver.observe(foot);
}

function ensureRow(id) {
  while (queue.length && !$(`.item[data-id="${id}"]`)) appendBatch();
  return $(`.item[data-id="${id}"]`);
}

function resumeBar() {
  if (!state.last || location.hash === "#" + state.last) return "";
  const q = state.questions.find((item) => "q" + item.n === state.last);
  if (!q) return "";
  return `<a class="resume" href="#q${q.n}" data-resume="q${q.n}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4.2h4.2"/></svg>
    <span class="resume-label">Continue where you left off</span>
    <span class="resume-n">Q${q.n}</span>
    <span class="resume-q">${esc(q.q)}</span>
  </a>`;
}

function setMeta(title, description) {
  document.title = title;
  if (!description) return;
  const tag = document.querySelector('meta[name="description"]');
  if (tag) tag.setAttribute("content", description);
}

function renderQuestions() {
  const cat = state.categories.find((c) => c.id === state.cat);
  const list = filteredQuestions();
  const title = cat ? cat.name : `${state.questions.length} questions, answered.`;
  const sub = cat
    ? CAT_DESC[cat.id] || ""
    : "Everything a React interview tends to ask, with a plain answer under each question. Open one, read it, mark it studied, move on.";

  setMeta(
    cat ? `${cat.name} interview questions — Interview Prep` : `${state.questions.length} questions, answered — Interview Prep`,
    cat
      ? `${list.length} ${cat.name} questions for a React or frontend interview, each with a plain answer. Read one, mark it studied, move on.`
      : "153 interview questions and 40 coding tasks for a React or frontend role, with answers, a Redux, TanStack Query and Zustand guide, searchable and organised by topic."
  );

  const meta = cat
    ? `<span><i></i>${list.length} questions</span><span><i></i><span id="cat-progress">${topicProgress()}</span></span>`
    : `<span><i></i>${state.questions.length} theory questions</span><span><i></i>${state.coding.length} coding tasks</span><span><i></i>1 guide</span>`;

  $("#main").innerHTML =
    head({ eyebrow: cat ? "Topic" : "React &amp; frontend", title, sub, meta, aside: cat ? "" : jumpIn() }) +
    resumeBar() +
    toolbar(list.length) +
    (list.length ? `<div class="list" id="list"></div>` + listFoot() : `<div class="empty"><p>No question matches that yet.</p></div>`);

  if (list.length) mountList(list, (q) => questionRow(q, state.query), list.map((q) => "q" + q.n));
}

function renderCoding() {
  setMeta(
    `${state.coding.length} coding tasks, easy to hard — Interview Prep`,
    "Forty coding tasks from a live round or a technical test, ordered easy to hard, each with a worked solution and the follow-up they add."
  );
  const q = state.query.trim().toLowerCase();
  const list = state.coding.filter((c) => {
    if (state.difficulty !== "all" && c.difficulty !== state.difficulty) return false;
    if (!q) return true;
    const terms = q.split(/\s+/);
    const text = haystack.get("c" + c.n) || "";
    return terms.every((t) => text.includes(t));
  });
  $("#main").innerHTML =
    head({
      eyebrow: "Live round",
      title: "Coding tasks",
      sub: "The tasks a technical test or a live coding round could hand you, ordered easy to hard. Try each one first; the solution opens underneath, with the follow-up they usually add.",
      meta: `<span><i></i>${state.coding.length} tasks</span><span><i></i>solutions and follow-ups</span>`,
      aside: `<div class="coding-progress"><div class="progress-head"><span class="label">Done</span><span class="progress-count"><b id="coding-done">${codingDoneCount()}</b><span>/${state.coding.length}</span></span></div><div class="progress-bar"><span id="coding-bar" style="width:${(codingDoneCount() / state.coding.length) * 100}%"></span></div></div>`,
      slim: true,
    }) +
    toolbar(list.length) +
    (list.length ? `<div class="list" id="list"></div>` + listFoot() : `<div class="empty"><p>No task matches that yet.</p></div>`);

  if (list.length) mountList(list, (c) => codingRow(c, state.query), list.map((c) => "c" + c.n));
}

function renderSearch() {
  setMeta(`Search: ${state.query} — Interview Prep`, `Results for ${state.query} across the questions and coding tasks on Interview Prep.`);
  const results = searchResults(state.query) || [];

  $("#main").innerHTML =
    head({ eyebrow: "Search", title: `“${esc(state.query)}”`, sub: `${results.length} result${results.length === 1 ? "" : "s"} across questions and coding tasks.` }) +
    (results.length ? `<div class="list" id="list"></div>` + listFoot() : `<div class="empty"><p>Nothing matched “${esc(state.query)}”.</p></div>`);

  if (results.length)
    mountList(
      results,
      ({ kind, item }) => (kind === "q" ? questionRow(item, state.query) : codingRow(item, state.query, true)),
      results.map(({ kind, item }) => kind + item.n)
    );
}

function renderGuide() {
  setMeta(
    "Redux, TanStack Query and Zustand — Interview Prep",
    "Where each kind of state belongs: the mental model for Redux Toolkit, TanStack Query and Zustand, the code for each, and the questions that follow."
  );
  const parts = state.guide.map((section) => {
    const h = section.level === 1 ? `<h2 id="${section.id}">${esc(section.title)}</h2>` : `<h3 id="${section.id}">${esc(section.title)}</h3>`;
    const blocks = section.blocks
      .map((b) => {
        if (b.type === "p") return `<p>${esc(b.text)}</p>`;
        if (b.type === "qa") return `<p class="qa-q">${esc(b.q)}</p><p>${esc(b.a)}</p>`;
        if (b.type === "term") return `<p class="term">${esc(b.text)}</p>`;
        if (b.type === "code") return codeBlock(b.code, b.label);
        if (b.type === "list")
          return `<ol class="glist">${b.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ol>`;
        if (b.type === "link")
          return `<a class="glink" href="${esc(b.url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>${esc(b.text)}</a>`;
        if (b.type === "table")
          return `<div class="gtable"><table><tbody>${b.rows
            .map((r) => `<tr>${r.map((cell, i) => `<td${i === r.length - 1 && /^[A-Za-z0-9+ ]+$/.test(cell) && cell.length < 26 ? ' class="mono"' : ""}>${esc(cell)}</td>`).join("")}</tr>`)
            .join("")}</tbody></table></div>`;
        return "";
      })
      .join("");
    return h + blocks;
  });

  $("#main").innerHTML =
    head({
      eyebrow: "Guide",
      title: "Redux, TanStack Query & Zustand",
      sub: "Where client state ends and server state begins, the code for each of the three, and the follow-up questions that come with them.",
      meta: `<span><i></i>three libraries, one model</span>`,
    }) +
    `<div class="guide prose" style="margin-top:8px">${parts.join("")}</div>`;
}

/* ---------- the Mobile test ---------- */
const QT_TICK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 9.5 17 19 7"/></svg>`;

const qtInline = (text) =>
  esc(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\n/g, "<br>");

function qtOption(option, q, show) {
  const right = q.answer.includes(option.k);
  const marked = right && show;
  const body = option.t.includes("\n")
    ? `<code class="qt-sql">${esc(option.t).replace(/\n/g, "<br>")}</code>`
    : qtInline(option.t);
  return `<li class="qt-opt"${marked ? ' data-right="true"' : ""}>
    <span class="qt-key">${esc(option.k)}</span>
    <span class="qt-txt">${body}</span>
    ${marked ? `<span class="qt-tick">${QT_TICK}correct</span>` : ""}
  </li>`;
}

function qtCard(q) {
  const answers = q.options.filter((option) => q.answer.includes(option.k));
  return `<article class="qt-q" id="qt-${q.n}">
    <div class="qt-qhead">
      <span class="qt-n">${q.n}</span>
      <div class="qt-qbody">
        <p class="qt-qtext">${qtInline(q.q)}</p>
        ${q.multi ? `<p class="qt-tag">select one or more</p>` : ""}
      </div>
    </div>
    ${q.code ? codeBlock(q.code) : ""}
    <ol class="qt-opts">${q.options.map((option) => qtOption(option, q, false)).join("")}</ol>
    <details class="answer-reveal qt-reveal">
      <summary><span class="answer-show">Show answer</span><span class="answer-hide">Hide answer</span></summary>
      <div class="qt-answer">
        <p class="qt-answer-label">Correct answer${answers.length === 1 ? "" : "s"}</p>
        <ol class="qt-opts">${answers.map((option) => qtOption(option, q, true)).join("")}</ol>
      </div>
    </details>
  </article>`;
}

function renderQt() {
  const qt = state.qt;
  if (!qt) {
    $("#main").innerHTML = `<div class="empty"><p>This section could not be loaded.</p></div>`;
    return;
  }
  setMeta(
    "Mobile test — Interview Prep",
    `${qt.questions.length} questions, each with the option that was picked and graded correct.`
  );
  $("#main").innerHTML =
    head({
      eyebrow: "Mobile test · " + esc(qt.language),
      title: "Mobile test",
      sub: `${qt.questions.length} questions, with the option that was picked and graded correct under each one.`,
      meta: `<span><i></i>${qt.questions.length} questions</span>`,
    }) +
    `<div class="toolbar"><span class="result-count"><b>${qt.questions.length}</b> questions</span></div>
    <div class="qt-list">${qt.questions.map((q) => qtCard(q)).join("")}</div>`;
}

const test = { queue: [], i: 0, revealed: false, right: 0, wrong: [] };

function startTest(ids) {
  const pool = ids ? ids.map((n) => state.questions.find((q) => q.n === n)).filter(Boolean) : state.questions;
  test.queue = pool.map((q) => q);
  for (let i = test.queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [test.queue[i], test.queue[j]] = [test.queue[j], test.queue[i]];
  }
  test.i = 0;
  test.revealed = false;
  test.right = 0;
  test.wrong = [];
}

function testHead(meta) {
  return head({
    eyebrow: "Test yourself",
    title: "Test me",
    sub: "One question at a time. Say the answer out loud, then open it and mark yourself honestly. The ones you miss come back in a list at the end.",
    meta,
  });
}

function missedList(numbers) {
  return `<ol class="test-list">${numbers
    .map((n) => {
      const q = state.questions.find((x) => x.n === n);
      return q ? `<li><a href="#q${n}"><span class="n">${String(n).padStart(2, "0")}</span><span>${esc(q.q)}</span></a></li>` : "";
    })
    .join("")}</ol>`;
}

function renderTest() {
  setMeta("Test yourself — Interview Prep", "One question at a time with the answer hidden, marked right or wrong, and the missed ones listed at the end.");
  if (!test.queue.length) startTest();
  const total = test.queue.length;

  if (test.i >= total) {
    const missed = test.wrong;
    $("#main").innerHTML =
      testHead(
        `<span><i></i>${total} questions</span><span><i></i>${test.right} right</span><span><i></i>${missed.length} missed</span>`
      ) +
      `<div class="test">
        <div class="test-bar"><span class="test-count">Finished</span><span class="test-score">${test.right} right · ${missed.length} missed</span></div>
        <p class="test-q">${missed.length ? "These are the ones to go back to." : test.right ? "Nothing missed. All of them landed." : "You did not mark any question yet. Start again when you are ready."}</p>
        ${missed.length ? missedList(missed) : ""}
        <div class="test-actions">
          <button class="test-btn primary" type="button" data-test-again>Start again</button>
          ${missed.length ? `<button class="test-btn" type="button" data-test-retry>Review missed (${missed.length})</button>` : ""}
        </div>
      </div>`;
    return;
  }

  const q = test.queue[test.i];
  $("#main").innerHTML =
    testHead(
      `<span><i></i>${test.i + 1} of ${total}</span><span><i></i>${test.right} right</span><span><i></i>${test.wrong.length} missed</span>`
    ) +
    `<div class="test">
      <div class="test-bar">
        <span class="test-count">${test.i + 1} / ${total}</span>
        <span class="test-score">${test.right} right · ${test.wrong.length} missed</span>
        <span class="spacer"></span>
        <button class="ghost" type="button" data-test-end>End test</button>
      </div>
      <h2 class="test-q">${esc(q.q)}</h2>
      <div class="test-answer"${test.revealed ? "" : " hidden"}><div class="prose">${prose(q.blocks)}</div></div>
      <div class="test-actions">
        ${
          test.revealed
            ? `<button class="test-btn primary" type="button" data-test-mark="right">I knew it</button><button class="test-btn" type="button" data-test-mark="wrong">Missed it</button>`
            : `<button class="test-btn primary" type="button" data-test-reveal>Show answer</button>`
        }
      </div>
    </div>`;
}

function renderRail() {
  const total = state.questions.length;
  const done = state.questions.filter((q) => state.studied.has(q.n)).length;
  $("#done-count").textContent = done;
  $("#total-count").textContent = "/" + total;
  $("#done-bar").style.width = total ? (done / total) * 100 + "%" : "0%";

  const topics = [
    topicRow("all", "All questions", "#/", state.cat === "all" && state.view === "questions"),
    ...state.categories.map((c) => topicRow(c.id, c.name, "#/c/" + c.id, state.cat === c.id)),
  ];
  const extra = `<p class="group label">Practice</p>
    <a class="topic" href="#/coding" aria-current="${state.view === "coding"}"><span class="topic-name">Coding tasks</span><span class="topic-n">${codingDoneCount()}/${state.coding.length}</span></a>
    <a class="topic" href="#/guide" aria-current="${state.view === "guide"}"><span class="topic-name">Redux, Query, Zustand</span><span class="topic-n">Guide</span></a>
    <a class="topic" href="#/mobiletest" aria-current="${state.view === "mobiletest"}"><span class="topic-name">Mobile test</span><span class="topic-n">${state.qt ? state.qt.questions.length : 0}</span></a>
    <a class="topic" href="#/test" aria-current="${state.view === "test"}"><span class="topic-name">Test me</span><span class="topic-n">Quiz</span></a>`;

  $("#rail").dataset.view = state.view;
  $("#topics").innerHTML = state.view === "guide" ? guideTopics() : topics.join("") + extra;

  $$(".topnav a").forEach((a) => a.setAttribute("aria-current", a.dataset.nav === state.view));
  renderPicker();
}

function guideTopics() {
  return (
    `<p class="group label">On this page</p>` +
    state.guide
      .map(
        (section) =>
          `<a class="topic ${section.level === 1 ? "section" : "sub"}" href="#${section.id}" data-guide-jump="${section.id}"><span class="topic-name">${esc(section.title)}</span></a>`
      )
      .join("")
  );
}

function guidePicker() {
  const groups = [];
  for (const section of state.guide) {
    if (section.level === 1) groups.push({ id: section.id, title: section.title, items: [] });
    else if (groups.length) groups[groups.length - 1].items.push(section);
  }
  return groups
    .map((group) => {
      const items = group.items.length ? group.items : [group];
      return `<optgroup label="${esc(group.title)}">${items
        .map((item) => `<option value="${item.id}">${esc(item.title)}</option>`)
        .join("")}</optgroup>`;
    })
    .join("");
}

function setGuideCurrent(id) {
  const row = $(`[data-guide-jump="${id}"]`);
  if (!row || row.getAttribute("aria-current") === "true") return;
  $$("[data-guide-jump]").forEach((el) => el.removeAttribute("aria-current"));
  row.setAttribute("aria-current", "true");
  keepRailOn(row);
  const index = state.guide.findIndex((section) => section.id === id);
  const parent = state.guide[index]?.level === 2 ? state.guide.slice(0, index).reverse().find((section) => section.level === 1) : null;
  if (parent) $(`[data-guide-jump="${parent.id}"]`)?.setAttribute("aria-current", "true");
}

function keepRailOn(row) {
  const rail = $("#rail");
  if (!rail || rail.scrollHeight <= rail.clientHeight) return;
  const top = row.offsetTop;
  const bottom = top + row.offsetHeight;
  if (top < rail.scrollTop || bottom > rail.scrollTop + rail.clientHeight - 12) rail.scrollTop = top - rail.clientHeight / 2;
}

function jumpToGuide(id) {
  const target = $("#" + id);
  if (!target) return;
  target.scrollIntoView({ behavior: "smooth", block: "start" });
  setGuideCurrent(id);
}

function spyGuide() {
  if (state.view !== "guide") return;
  const heads = $$(".guide [id]");
  let current = heads[0];
  for (const head of heads) if (head.getBoundingClientRect().top < 96) current = head;
  if (current) setGuideCurrent(current.id);
}

function renderPicker() {
  const sel = $("#topic-select");
  if (!sel) return;
  const label = $(".topic-pick .label");
  if (label) label.textContent = state.view === "guide" ? "Section" : "Topic";
  if (state.view === "guide") {
    sel.innerHTML = guidePicker();
    sel.value = sel.options[0]?.value || "";
    return;
  }
  const value =
    state.view === "coding" ? "coding" : state.view === "guide" ? "guide" : state.view === "test" ? "test" : state.view === "mobiletest" ? "mobiletest" : state.cat === "all" ? "all" : "c/" + state.cat;
  sel.innerHTML =
    `<optgroup label="Topics">` +
    `<option value="all">All questions (${topicCount("all")}, ${topicStat("all").pct}%)</option>` +
    state.categories.map((c) => `<option value="c/${c.id}">${esc(c.name)} (${topicCount(c.id)}, ${topicStat(c.id).pct}%)</option>`).join("") +
    `</optgroup><optgroup label="Practice">` +
    `<option value="coding">Coding tasks (${state.coding.length})</option>` +
    `<option value="guide">Redux, Query, Zustand guide</option>` +
    `<option value="mobiletest">Mobile test (${state.qt ? state.qt.questions.length : 0})</option>` +
    `<option value="test">Test me</option>` +
    `</optgroup>`;
  sel.value = value;
}

function route() {
  const hash = location.hash.replace(/^#\/?/, "");
  state.view = "questions";
  state.cat = "all";
  const anchor = /^([qc]\d+)$/.exec(hash);

  if (hash.startsWith("c/")) {
    state.cat = hash.slice(2);
  } else if (hash === "coding") {
    state.view = "coding";
  } else if (hash === "guide") {
    state.view = "guide";
  } else if (hash === "test") {
    state.view = "test";
  } else if (hash === "mobiletest") {
    state.view = "mobiletest";
  }

  if (state.query.trim().length > 1) {
    renderSearch();
  } else if (state.view === "coding") {
    renderCoding();
  } else if (state.view === "guide") {
    renderGuide();
  } else if (state.view === "test") {
    renderTest();
  } else if (state.view === "mobiletest") {
    renderQt();
  } else {
    renderQuestions();
  }
  renderRail();
  if (state.view === "guide") spyGuide();
  if (!(anchor && openAnchor(anchor[1]))) window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}

function openAnchor(id) {
  remember(id);
  const row = ensureRow(id);
  if (!row) return false;
  closeOthers(id);
  setRowOpen(row, true);
  const offset = ($(".topbar")?.offsetHeight || 0) + ($(".toolbar")?.offsetHeight || 0) + 14;
  window.scrollTo({ top: Math.max(0, row.getBoundingClientRect().top + window.scrollY - offset) });
  return true;
}

function remember(id) {
  if (!id.startsWith("q")) return;
  state.last = id;
  store.set("ip.last", id);
}

function openSaved(id) {
  state.query = "";
  state.difficulty = "all";
  state.cat = "all";
  $("#q").value = "";
  if (location.hash === "#" + id) route();
  else location.hash = "#" + id;
}

function setStudied(n, value) {
  if (value) state.studied.add(n);
  else state.studied.delete(n);
  store.set("ip.studied", [...state.studied]);
  studiedTouched();
  const row = $(`.item[data-id="q${n}"]`);
  if (row) {
    row.dataset.studied = String(value);
    const btn = $(".studied", row);
    btn?.setAttribute("aria-pressed", String(value));
    btn?.setAttribute("aria-label", value ? "Studied" : "Mark studied");
    const label = $(".studied-label", row);
    if (label) label.textContent = value ? "Studied" : "Mark studied";
  }
  renderRail();
  renderTopicProgress();
  pushStudied();
}

function setCodingDone(n, value) {
  if (value) state.codingDone.add(n);
  else state.codingDone.delete(n);
  store.set("ip.codingDone", [...state.codingDone]);
  const row = $(`.item[data-id="c${n}"]`);
  if (row) {
    row.dataset.studied = String(value);
    const btn = $(".studied", row);
    btn?.setAttribute("aria-pressed", String(value));
    btn?.setAttribute("aria-label", value ? "Done" : "Mark done");
    const label = $(".studied-label", row);
    if (label) label.textContent = value ? "Done" : "Mark done";
  }
  renderRail();
  const done = $("#coding-done");
  if (done) done.textContent = String(codingDoneCount());
  const bar = $("#coding-bar");
  if (bar) bar.style.width = (codingDoneCount() / state.coding.length) * 100 + "%";
}

function setRowOpen(row, open) {
  if (!row) return;
  row.dataset.open = String(open);
  $(".item-head", row)?.setAttribute("aria-expanded", String(open));
}

// One question open at a time: opening a row closes whichever row was open.
function closeOthers(keepId) {
  state.open.clear();
  if (keepId) state.open.add(keepId);
  $$(".item").forEach((row) => {
    if (row.dataset.id !== keepId) setRowOpen(row, false);
  });
}

// A list always starts with its first question open.
function openFirst() {
  const first = $("#list .item");
  if (!first) return;
  if ($('#list .item[data-open="true"]')) return;
  closeOthers(first.dataset.id);
  setRowOpen(first, true);
}

function toggleItem(head) {
  const id = head.dataset.toggle;
  const row = head.closest(".item");
  const open = row.dataset.open !== "true";
  if (!open) {
    setRowOpen(row, false);
    state.open.delete(id);
    return;
  }
  closeOthers(id);
  setRowOpen(row, true);
  remember(id);
}

function bind() {
  document.addEventListener("click", (e) => {
    const jump = e.target.closest("[data-guide-jump]");
    if (jump) {
      e.preventDefault();
      jumpToGuide(jump.dataset.guideJump);
      return;
    }

    const reveal = e.target.closest("[data-test-reveal]");
    if (reveal) {
      test.revealed = true;
      renderTest();
      return;
    }

    const markBtn = e.target.closest("[data-test-mark]");
    if (markBtn) {
      if (markBtn.dataset.testMark === "right") test.right++;
      else test.wrong.push(test.queue[test.i].n);
      test.i++;
      test.revealed = false;
      renderTest();
      window.scrollTo({ top: 0 });
      return;
    }

    if (e.target.closest("[data-test-end]")) {
      test.i = test.queue.length;
      renderTest();
      return;
    }

    if (e.target.closest("[data-test-again]")) {
      startTest();
      renderTest();
      window.scrollTo({ top: 0 });
      return;
    }

    if (e.target.closest("[data-test-retry]")) {
      startTest(test.wrong);
      renderTest();
      window.scrollTo({ top: 0 });
      return;
    }

    const resume = e.target.closest("[data-resume]");
    if (resume) {
      e.preventDefault();
      openSaved(resume.dataset.resume);
      return;
    }

    const codingDoneBtn = e.target.closest("[data-coding-done-btn]");
    if (codingDoneBtn) {
      const n = Number(codingDoneBtn.dataset.codingDoneBtn);
      setCodingDone(n, !state.codingDone.has(n));
      return;
    }

    const studiedBtn = e.target.closest("[data-studied-btn]");
    if (studiedBtn) {
      const n = Number(studiedBtn.dataset.studiedBtn);
      setStudied(n, !state.studied.has(n));
      return;
    }

    const copyCombined = e.target.closest("[data-copy-qa]");
    if (copyCombined) {
      writeClipboard(questionAndAnswer(copyCombined), copyCombined);
      return;
    }

    const copyQuestion = e.target.closest("[data-copy-q]");
    if (copyQuestion) {
      const text = copyText(copyQuestion.dataset.copyQ);
      if (text) writeClipboard(text.question);
      return;
    }

    const copyAnswer = e.target.closest("[data-copy-a]");
    if (copyAnswer) {
      const text = copyText(copyAnswer.dataset.copyA);
      if (text) writeClipboard(text.answer);
      return;
    }

    const copyLink = e.target.closest("[data-copy-link]");
    if (copyLink) {
      writeClipboard(location.origin + location.pathname + "#" + copyLink.dataset.copyLink);
      return;
    }

    if (e.target.closest("[data-row-link]")) return;

    const toggle = e.target.closest("[data-toggle]");
    if (toggle) {
      toggleItem(toggle);
      return;
    }

    const copy = e.target.closest("[data-copy]");
    if (copy) {
      const code = copy.closest(".code").querySelector("code");
      writeClipboard(code.innerText);
      return;
    }

    const diff = e.target.closest("[data-diff]");
    if (diff) {
      state.difficulty = diff.dataset.diff;
      route();
      return;
    }

    const more = e.target.closest("#more");
    if (more) {
      appendBatch();
      return;
    }

    const expand = e.target.closest("[data-expand]");
    if (expand) {
      closeOthers(null);
      return;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== $("#q")) {
      e.preventDefault();
      $("#q").focus();
    }
    if (e.key === "Escape" && document.activeElement === $("#q")) {
      $("#q").value = "";
      state.query = "";
      route();
      $("#q").blur();
    }
    if ((e.key === "Enter" || e.key === " ") && document.activeElement?.matches("[data-toggle]")) {
      e.preventDefault();
      toggleItem(document.activeElement);
    }
  });

  let searchTimer;
  $("#q").addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    const value = e.target.value;
    searchTimer = setTimeout(() => {
      state.query = value;
      route();
    }, 140);
  });

  $("#topic-select").addEventListener("change", (e) => {
    const value = e.target.value;
    if (state.view === "guide") {
      jumpToGuide(value);
      return;
    }
    location.hash = value === "all" ? "#/" : "#/" + value;
  });

  $("#theme").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    store.set("ip.theme", next);
  });

  window.addEventListener("hashchange", () => {
    if (/^#?[qc]\d+$/.test(location.hash)) {
      state.query = "";
      $("#q").value = "";
    }
    route();
  });

  let spyFrame = 0;
  window.addEventListener(
    "scroll",
    () => {
      cancelAnimationFrame(spyFrame);
      spyFrame = requestAnimationFrame(spyGuide);
    },
    { passive: true }
  );
}

async function load(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(path);
  return res.json();
}

async function init() {
  // The pre-rendered questions page ships a static copy for crawlers and for
  // readers without JS; the app replaces it here.
  document.getElementById("static-coding")?.remove();
  const saved = store.get("ip.theme", null);
  const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
  document.documentElement.dataset.theme = saved || (prefersLight ? "light" : "dark");

  const [questions, coding, guide, qt] = await Promise.all([
    load("/data/questions.json"),
    load("/data/coding.json"),
    load("/data/guide.json"),
    load("/data/mobile-test.json").catch(() => null),
  ]);
  state.questions = questions.questions;
  state.categories = questions.categories;
  state.coding = coding.items;
  state.guide = guide.sections;
  state.qt = qt;

  buildIndex();
  bind();
  route();
}

init().catch((err) => {
  $("#main").innerHTML = `<div class="empty"><p>Could not load the content (${esc(err.message)}).</p></div>`;
});

/* ---- studied marks that came back from the account ---- */
function paintStudied() {
  $$('.item[data-id^="q"]').forEach((row) => {
    const n = Number(row.dataset.id.slice(1));
    const value = state.studied.has(n);
    row.dataset.studied = String(value);
    const btn = $(".studied", row);
    btn?.setAttribute("aria-pressed", String(value));
    btn?.setAttribute("aria-label", value ? "Studied" : "Mark studied");
    const label = $(".studied-label", row);
    if (label) label.textContent = value ? "Studied" : "Mark studied";
  });
  renderRail();
  renderTopicProgress();
}
