// Rendering helpers shared by the standalone question and task pages.
// Taken from assets/app.js so a page rendered here and the same item in the
// app produce the same markup.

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

function codingBlocks(c) {
  return [
    ...(c.blocks || []),
    ...(c.followups || []).flatMap((f) => [
      { type: "p", text: "Follow-up: " + f.text },
      ...(f.blocks || []),
    ]),
  ];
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
      if (b.type === "parts") return `<div class="study-parts">${b.parts.map((p) => `<section class="study-part">${p.label ? `<h2>${mark(p.label, query)}</h2>` : ""}${(p.lines || []).flatMap((line) => paras(line)).map((line) => `<p>${mark(line, query)}</p>`).join("")}${p.rows ? `<dl class="answer-terms${p.roomy ? " answer-terms-roomy" : ""}">${p.rows.map(({ term, text }) => `<div><dt><code>${mark(term, query)}</code></dt><dd>${mark(text, query)}</dd></div>`).join("")}</dl>` : ""}</section>`).join("")}</div>`;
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

export { esc, plain, DIFF, codeBlock, mark, prose, codingBlocks };
