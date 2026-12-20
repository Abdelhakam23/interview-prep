import {
  EditorView, EditorState, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter,
  drawSelection, dropCursor, history, historyKeymap, defaultKeymap, indentWithTab,
  bracketMatching, indentOnInput, closeBrackets, closeBracketsKeymap, syntaxHighlighting,
  HighlightStyle, javascript, tags, autocompletion, completionKeymap, startCompletion,
  hoverTooltip, linter, setDiagnostics, forEachDiagnostic
} from "./cm.js";
import { me, setupAuth, signOut } from "../assets/account.js";

const TS_URL = "https://cdn.jsdelivr.net/npm/typescript@5.6.3/lib/typescript.js";
const LIB_BASE = "https://cdn.jsdelivr.net/npm/typescript@5.6.3/lib/";

const snippets = {
  js: `const fns = [];

for (var i = 0; i < 3; i++) {
  fns.push(() => i);
}

console.log("var:", fns.map((fn) => fn()));

const lets = [];

for (let j = 0; j < 3; j++) {
  lets.push(() => j);
}

console.log("let:", lets.map((fn) => fn()));
`,
  ts: `interface Order {
  id: number;
  total: number;
  paid: boolean;
}

function paidTotal(orders: Order[]): number {
  return orders.filter((order) => order.paid).reduce((sum, order) => sum + order.total, 0);
}

const orders: Order[] = [
  { id: 1, total: 320, paid: true },
  { id: 2, total: 180, paid: false },
  { id: 3, total: 95, paid: true },
];

console.log("paid total:", paidTotal(orders));
`
};

const HELPERS = `
function describe(error) {
  if (!error) return "Unknown error";
  if (typeof error === "string") return error;
  return (error.name || "Error") + ": " + (error.message || String(error));
}

function fmt(value, depth, seen) {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  var type = typeof value;
  if (type === "string") return depth === 0 ? value : JSON.stringify(value);
  if (type === "number" || type === "boolean" || type === "bigint") return String(value);
  if (type === "symbol") return value.toString();
  if (type === "function") return "f " + (value.name || "anonymous") + "()";
  if (value instanceof Error) return describe(value);
  if (value.nodeType === 1) return "<" + value.tagName.toLowerCase() + ">";
  if (seen.indexOf(value) !== -1) return "[Circular]";
  if (depth > 4) return Array.isArray(value) ? "[Array]" : "[Object]";
  seen = seen.concat([value]);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return "[" + value.map(function (item) { return fmt(item, depth + 1, seen); }).join(", ") + "]";
  }
  if (value instanceof Map) {
    var pairs = [];
    value.forEach(function (v, k) { pairs.push(fmt(k, depth + 1, seen) + " => " + fmt(v, depth + 1, seen)); });
    return "Map {" + pairs.join(", ") + "}";
  }
  if (value instanceof Set) {
    var members = [];
    value.forEach(function (v) { members.push(fmt(v, depth + 1, seen)); });
    return "Set {" + members.join(", ") + "}";
  }
  if (value instanceof Date) return value.toISOString();
  if (value instanceof RegExp) return String(value);
  var keys = Object.keys(value);
  if (keys.length === 0) return "{}";
  var name = value.constructor && value.constructor.name && value.constructor.name !== "Object" ? value.constructor.name + " " : "";
  var body = keys.map(function (key) { return key + ": " + fmt(value[key], depth + 1, seen); }).join(", ");
  return name + "{" + body + "}";
}

function collectConsole(print) {
  ["log", "warn", "error"].forEach(function (name) {
    console[name] = function () {
      var args = [].slice.call(arguments).map(function (item) { return fmt(item, 0, []); });
      print(name, args.join(" "));
    };
  });
}
`;

const WORKER_SOURCE = HELPERS + `
collectConsole(function (level, text) { self.postMessage({ level: level, text: text }); });

self.onerror = function (message, source, line, column, error) {
  self.postMessage({ level: "error", text: error ? describe(error) : String(message) });
  return true;
};

self.addEventListener("unhandledrejection", function (event) {
  self.postMessage({ level: "error", text: "Unhandled rejection: " + describe(event.reason) });
});

self.onmessage = function (event) {
  try {
    (0, eval)(event.data.code);
  } catch (error) {
    self.postMessage({ level: "error", text: describe(error) });
  }
  self.postMessage({ level: "done" });
};
`;

const BOOTSTRAP = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0}
body{padding:8px;font-family:system-ui,sans-serif;font-size:13px;color:#1b1a15;background:#fff}
</style><script>
(function () {
  ${HELPERS}

  var worker = null;
  var blobUrl = null;

  function send(level, text) { parent.postMessage({ pg: true, level: level, text: text }, "*"); }

  function stopWorker() {
    if (worker) { worker.terminate(); worker = null; }
    if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
  }

  function runHere(code) {
    collectConsole(send);
    window.onerror = function (message, source, line, column, error) {
      send("error", error ? describe(error) : String(message));
      return true;
    };
    window.addEventListener("unhandledrejection", function (event) {
      send("error", "Unhandled rejection: " + describe(event.reason));
    });
    try {
      (0, eval)(code);
    } catch (error) {
      send("error", describe(error));
    }
    setTimeout(function () { send("done", ""); }, 40);
  }

  function runInWorker(code) {
    blobUrl = URL.createObjectURL(new Blob([${JSON.stringify(WORKER_SOURCE)}], { type: "text/javascript" }));
    worker = new Worker(blobUrl);
    worker.onmessage = function (message) { send(message.data.level, message.data.text); };
    worker.onerror = function (error) { send("error", error.message || "Script error"); };
    worker.postMessage({ code: code });
  }

  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data) return;
    if (data.pgStop === true) { stopWorker(); return; }
    if (data.pgRun !== true) return;
    stopWorker();
    if (data.useDom) { runHere(data.code); } else { runInWorker(data.code); }
  });

  send("ready", "");
})();
<\/script></head><body></body></html>`;

const DOM_USAGE = /\b(document|window|alert|confirm|prompt|localStorage|sessionStorage|navigator|location|fetch|XMLHttpRequest|requestAnimationFrame|MutationObserver|IntersectionObserver|getComputedStyle|history)\b/;

const KIND_TYPES = {
  property: "property",
  method: "method",
  function: "function",
  "local function": "function",
  constructor: "function",
  call: "function",
  var: "variable",
  "local var": "variable",
  let: "variable",
  const: "constant",
  alias: "variable",
  parameter: "variable",
  class: "class",
  interface: "interface",
  type: "type",
  enum: "enum",
  "enum member": "enum",
  module: "namespace",
  keyword: "keyword"
};

const tsWorkerUrl = new URL("./tsworker.js", import.meta.url);

let tsWorker = null;
let tsCallId = 0;
const tsCalls = new Map();

function settleCalls() {
  tsCalls.forEach((finish) => finish(null));
  tsCalls.clear();
}

function startWorker() {
  const worker = new Worker(tsWorkerUrl);
  worker.onmessage = (event) => {
    const data = event.data;
    const finish = tsCalls.get(data.id);
    if (!finish) return;
    tsCalls.delete(data.id);
    finish(data.error ? null : data.result);
  };
  worker.onerror = () => {
    worker.terminate();
    if (tsWorker === worker) tsWorker = null;
    settleCalls();
  };
  tsWorker = worker;
}

function tsRequest(type, payload) {
  if (!tsWorker) startWorker();
  const worker = tsWorker;
  const id = ++tsCallId;
  const body = Object.assign(
    { id: id, type: type, text: view ? view.state.doc.toString() : "", lang: lang },
    payload || {}
  );
  return new Promise((resolve) => {
    const finish = (value) => {
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => {
      if (!tsCalls.has(id)) return;
      tsCalls.delete(id);
      finish(null);
    }, 20000);
    tsCalls.set(id, finish);
    worker.postMessage(body);
  });
}

function shortSignature(entry) {
  const text = (entry.signature || "").replace(/^\([^)]*\)\s*/, "");
  if (!text) return "";
  if (entry.kind === "method" || entry.kind === "function" || entry.kind === "local function") {
    const close = text.lastIndexOf("): ");
    return close === -1 ? "" : "\u2192 " + text.slice(close + 3);
  }
  const colon = text.indexOf(": ");
  return colon === -1 ? text : text.slice(colon + 2);
}

function docPanel(signature, doc, tags) {
  const box = document.createElement("div");
  box.className = "pg-doc";
  if (signature) {
    const head = document.createElement("div");
    head.className = "pg-doc-sig";
    head.textContent = signature;
    box.appendChild(head);
  }
  if (doc) {
    const body = document.createElement("div");
    body.className = "pg-doc-text";
    body.textContent = doc;
    box.appendChild(body);
  }
  if (tags && tags.length) {
    const meta = document.createElement("div");
    meta.className = "pg-doc-tag";
    meta.textContent = tags.join(" ");
    box.appendChild(meta);
  }
  return box.childNodes.length ? box : null;
}

async function completionInfo(entry, pos, text) {
  let signature = entry.signature;
  let doc = entry.doc;
  if (!signature) {
    const found = await tsRequest("detail", { pos: pos, name: entry.name, source: entry.source, text: text });
    if (found) {
      signature = found.signature;
      doc = found.doc;
    }
  }
  return docPanel(signature, doc);
}

function completionOption(entry, pos, text) {
  return {
    label: entry.name,
    type: KIND_TYPES[entry.kind] || "variable",
    detail: shortSignature(entry),
    info: () => completionInfo(entry, pos, text)
  };
}

async function tsCompletions(context) {
  const word = context.matchBefore(/[#\w$]*/);
  if (!word) return null;
  if (!context.explicit && word.from === word.to) return null;
  const text = context.state.doc.toString();
  const result = await tsRequest("complete", { pos: context.pos, text: text });
  if (!result || !result.options.length) return null;
  return {
    from: word.from,
    options: result.options.map((entry) => completionOption(entry, context.pos, text)),
    validFor: /^[#\w$]*$/
  };
}

async function tsHover(editorView, pos) {
  let blocked = false;
  forEachDiagnostic(editorView.state, (item) => {
    if (item.from <= pos && pos <= item.to) blocked = true;
  });
  if (blocked) return null;
  const info = await tsRequest("hover", { pos: pos });
  if (!info || (!info.signature && !info.doc)) return null;
  if (info.start > editorView.state.doc.length) return null;
  return {
    pos: info.start,
    end: Math.min(info.end, editorView.state.doc.length),
    above: true,
    create: () => ({ dom: docPanel(info.signature, info.doc, info.tags) })
  };
}

let diagTimer = 0;

function toDiagnostic(item, length) {
  const from = Math.min(item.from, Math.max(length - 1, 0));
  const end = item.to > item.from ? item.to : from + 1;
  return {
    from: from,
    to: Math.min(Math.max(end, from + 1), length),
    severity: item.severity,
    message: item.message
  };
}

async function runDiagnostics() {
  if (!view) return;
  const text = view.state.doc.toString();
  const items = await tsRequest("diagnostics", { text: text });
  if (!view || view.state.doc.toString() !== text) return;
  view.dispatch(setDiagnostics(view.state, (items || []).map((item) => toDiagnostic(item, text.length))));
}

function scheduleDiagnostics() {
  clearTimeout(diagTimer);
  diagTimer = setTimeout(runDiagnostics, 700);
}

const completionExtension = autocompletion({
  override: [tsCompletions],
  activateOnTyping: true,
  icons: true,
  maxRenderedOptions: 60,
  defaultKeymap: false
});

const lintExtension = linter(null);

const hoverExtension = hoverTooltip(tsHover, { hoverTime: 250, hideOnChange: true });

const typingExtensions = [
  EditorView.contentAttributes.of({
    autocapitalize: "off",
    autocorrect: "off",
    autocomplete: "off",
    spellcheck: "false"
  }),
  EditorView.updateListener.of((update) => {
    if (!update.docChanged) return;
    persist();
    let dot = false;
    update.changes.iterChanges((fromA, toA, fromB, toB, inserted) => {
      if (inserted.toString().slice(-1) === ".") dot = true;
    });
    if (dot) startCompletion(update.view);
    scheduleDiagnostics();
  }),
  EditorView.domEventHandlers({
    focus: () => {
      scheduleDiagnostics();
      return false;
    }
  })
];

const editorEl = document.getElementById("editor");
const outEl = document.getElementById("out");
const statusEl = document.getElementById("status");
const sandboxEl = document.getElementById("sandbox");
const runButton = document.getElementById("run");
const stopButton = document.getElementById("stop");
const resetButton = document.getElementById("reset");
const clearButton = document.getElementById("clear");
const langButtons = [...document.querySelectorAll(".seg-btn")];
const nameInput = document.getElementById("name");
const extEl = document.getElementById("ext");
const savedEl = document.getElementById("saved");
const filesEl = document.getElementById("files");
const newButton = document.getElementById("new");
const downloadButton = document.getElementById("download");
const shareButton = document.getElementById("share");
const deleteButton = document.getElementById("delete");
const saveButton = document.getElementById("save");
const accountEl = document.getElementById("account");
const userEl = document.getElementById("user");
const signoutButton = document.getElementById("signout");

const editorTheme = EditorView.theme({
  "&": { height: "100%", backgroundColor: "var(--code-bg)", color: "var(--code-ink)", fontSize: "13.5px" },
  ".cm-scroller": { fontFamily: "var(--mono)", lineHeight: "1.68", overflow: "auto" },
  ".cm-content": { padding: "14px 0 26px", caretColor: "var(--accent-2)" },
  ".cm-line": { padding: "0 14px" },
  ".cm-gutters": { backgroundColor: "var(--code-bg)", color: "#5f5a4d", border: "0", paddingLeft: "4px" },
  ".cm-activeLine": { backgroundColor: "rgba(255,255,255,.028)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#8f8778" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--accent-2)" },
  "&.cm-focused": { outline: "none" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "rgba(214,168,80,.22)" },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": { backgroundColor: "rgba(214,168,80,.16)", outline: "1px solid rgba(214,168,80,.4)" }
}, { dark: true });

const highlight = HighlightStyle.define([
  { tag: tags.comment, color: "#6f6a5c", fontStyle: "italic" },
  { tag: [tags.keyword, tags.modifier, tags.operatorKeyword], color: "#d2a79c" },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: "#a9b98a" },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: "#c9a227" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "#e0b862" },
  { tag: [tags.typeName, tags.className, tags.namespace], color: "#b9b0d8" },
  { tag: [tags.propertyName, tags.attributeName], color: "#a8c3d9" },
  { tag: tags.operator, color: "#bdb6a4" },
  { tag: [tags.bracket, tags.punctuation, tags.separator], color: "#8f8778" },
  { tag: [tags.variableName, tags.definition(tags.variableName)], color: "#e8e3d5" },
  { tag: tags.invalid, color: "#c87a63" }
]);

const OPEN_KEY = "ip.pg.open";
const DRAFT_KEY = "ip.pg.draft";
let account = null;
let files = [];
let current = null;
let saveTimer = 0;
let savedTimer = 0;
let formMode = "login";

function cleanName(value) {
  return String(value || "").replace(/\.(js|ts)$/i, "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
}

function fileName() {
  return (current ? current.name : "snippet") + (lang === "ts" ? ".ts" : ".js");
}

function markSaved(text) {
  savedEl.textContent = text;
  clearTimeout(savedTimer);
  if (text === "Saved") savedTimer = setTimeout(() => { savedEl.textContent = ""; }, 1400);
}

async function call(method, query, body) {
  const response = await fetch("/api/items" + (query || ""), method === "GET" ? {} : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body || {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

function draft() {
  return { name: current.name, lang: lang, code: view ? view.state.doc.toString() : "" };
}

function keepDraft() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft()));
  } catch (error) {}
}

async function flush() {
  clearTimeout(saveTimer);
  if (!current || !view) return;
  if (current.guest) {
    keepDraft();
    return;
  }
  const code = view.state.doc.toString();
  if (code === current.saved && current.name === current.savedName && lang === current.savedLang) return;
  try {
    const data = await call("POST", "", { op: "save", kind: "file", id: current.id, name: current.name, lang: lang, code: code });
    current.saved = code;
    current.savedName = current.name;
    current.savedLang = lang;
    const entry = files.find((file) => file.id === current.id);
    if (entry) {
      entry.name = current.name;
      entry.lang = lang;
      entry.updated = data.updated;
    }
    markSaved("Saved");
  } catch (error) {
    markSaved("Not saved");
  }
}

function persist() {
  if (!current) return;
  clearTimeout(saveTimer);
  if (current.guest) {
    saveTimer = setTimeout(keepDraft, 400);
    return;
  }
  saveTimer = setTimeout(flush, 900);
}

function syncFile() {
  if (!current) return;
  nameInput.value = current.name;
  nameInput.style.width = "calc(" + Math.max(4, current.name.length) + "ch + 6px)";
  extEl.textContent = lang === "ts" ? ".ts" : ".js";
}

function renderFiles() {
  filesEl.textContent = "";
  if (!files.length) {
    const hint = document.createElement("p");
    hint.className = "pg-files-hint";
    hint.textContent = account ? "No files yet." : "Sign in to keep your files here.";
    filesEl.appendChild(hint);
    return;
  }
  files.forEach((file) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "pg-file-row";
    row.setAttribute("aria-current", current && current.id === file.id ? "true" : "false");
    const name = document.createElement("span");
    name.className = "pg-file-name";
    name.textContent = file.name;
    const ext = document.createElement("span");
    ext.className = "pg-file-ext";
    ext.textContent = file.lang === "ts" ? ".ts" : ".js";
    row.append(name, ext);
    row.addEventListener("click", () => openFile(file.id));
    filesEl.appendChild(row);
  });
}

function show(file) {
  current = { id: file.id, name: file.name, lang: file.lang, code: file.code, saved: file.code, savedName: file.name, savedLang: file.lang, guest: !file.id };
  lang = file.lang === "ts" ? "ts" : "js";
  langButtons.forEach((button) => button.classList.toggle("is-on", button.dataset.lang === lang));
  if (file.id) localStorage.setItem(OPEN_KEY, file.id);
  syncFile();
  mount(file.code || "");
  clearOut();
  setStatus("");
  stop();
  markSaved("");
}

async function openFile(id) {
  if (current && current.id === id) return;
  await flush();
  show(await call("GET", "?kind=file&id=" + id));
  renderFiles();
}

async function newFile() {
  await flush();
  try {
    const data = await call("POST", "", { op: "create", kind: "file", name: "untitled", lang: lang, code: "" });
    files.unshift({ id: data.file.id, name: data.file.name, lang: data.file.lang, updated: data.file.updated });
    show(data.file);
    renderFiles();
    nameInput.focus();
    nameInput.select();
  } catch (error) {
    setStatus(error.message);
  }
}

async function loadList() {
  const data = await call("GET", "?kind=file");
  files = data.files || [];
  if (!files.length) return false;
  const last = localStorage.getItem(OPEN_KEY);
  const pick = files.find((file) => file.id === last) || files[0];
  show(await call("GET", "?kind=file&id=" + pick.id));
  renderFiles();
  return true;
}

let lang = "js";
let view = null;
let frame = null;
let pending = "";
let tsModule = null;
let note = "";
let busy = false;
let failed = false;

function setStatus(text) {
  statusEl.textContent = text;
}

function clearOut() {
  outEl.textContent = "";
  const hint = document.createElement("div");
  hint.className = "pg-line pg-empty";
  hint.textContent = "Press Run to see the output.";
  outEl.appendChild(hint);
}

function line(level, text) {
  const hint = outEl.querySelector(".pg-empty");
  if (hint) hint.remove();
  const row = document.createElement("div");
  row.className = "pg-line pg-" + level;
  row.textContent = text;
  outEl.appendChild(row);
  outEl.scrollTop = outEl.scrollHeight;
}

function mount(content) {
  if (view) view.destroy();
  view = new EditorView({
    state: EditorState.create({
      doc: content,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        history(),
        drawSelection(),
        dropCursor(),
        highlightActiveLine(),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        completionExtension,
        lintExtension,
        hoverExtension,
        typingExtensions,
        EditorView.lineWrapping,
        syntaxHighlighting(highlight),
        editorTheme,
        javascript({ typescript: lang === "ts" }),
        keymap.of([...completionKeymap, ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab])
      ]
    }),
    parent: editorEl
  });
}

function setLang(next) {
  if (next === lang) return;
  const text = view.state.doc.toString();
  lang = next;
  if (current) current.lang = next;
  langButtons.forEach((button) => button.classList.toggle("is-on", button.dataset.lang === lang));
  syncFile();
  renderFiles();
  mount(text);
  flush();
}

function stop() {
  if (frame) {
    frame.contentWindow.postMessage({ pgStop: true }, "*");
    frame.remove();
    frame = null;
  }
  setStatus("");
}

function startFrame(code) {
  pending = code;
  frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("title", "Code output");
  frame.srcdoc = BOOTSTRAP;
  sandboxEl.appendChild(frame);
  setStatus("Running");
}

window.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.pg !== true) return;
  if (data.level === "ready") {
    if (frame) frame.contentWindow.postMessage({ pgRun: true, code: pending, useDom: DOM_USAGE.test(pending) }, "*");
    return;
  }
  if (data.level === "done") {
    setStatus(note || (failed ? "Error" : "Finished"));
    return;
  }
  if (data.level === "error") failed = true;
  line(data.level, data.text);
});

function loadTS() {
  if (!tsModule) {
    tsModule = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = TS_URL;
      script.onload = () => resolve(window.ts);
      script.onerror = () => reject(new Error("The TypeScript compiler could not be loaded."));
      document.head.appendChild(script);
    });
  }
  return tsModule;
}

function formatDiag(ts, diag) {
  const message = ts.flattenDiagnosticMessageText(diag.messageText, " ");
  if (!diag.file || diag.start == null) return message;
  const at = diag.file.getLineAndCharacterOfPosition(diag.start);
  return "Line " + (at.line + 1) + ":" + (at.character + 1) + " " + message;
}

async function typeCheck(ts, code) {
  const options = {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS,
    lib: ["lib.es2020.d.ts", "lib.dom.d.ts"],
    strict: true,
    noEmit: true,
    skipLibCheck: true
  };
  const files = new Map();

  async function loadLib(name) {
    if (files.has(name)) return;
    const response = await fetch(LIB_BASE + name);
    if (!response.ok) return;
    const text = await response.text();
    files.set(name, text);
    const refs = [...text.matchAll(/<reference\s+lib="([^"]+)"/g)].map((match) => "lib." + match[1] + ".d.ts");
    for (const ref of refs) await loadLib(ref);
  }

  await loadLib("lib.es2020.d.ts");
  await loadLib("lib.dom.d.ts");
  files.set("snippet.ts", code);

  const host = {
    getSourceFile: (name) => (files.has(name) ? ts.createSourceFile(name, files.get(name), options.target, true) : undefined),
    getDefaultLibFileName: () => "lib.es2020.d.ts",
    writeFile: () => {},
    getCurrentDirectory: () => "",
    getDirectories: () => [],
    fileExists: (name) => files.has(name),
    readFile: (name) => files.get(name),
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => "\n"
  };

  const program = ts.createProgram(["snippet.ts"], options, host);
  return ts.getPreEmitDiagnostics(program)
    .filter((diag) => diag.file && diag.file.fileName === "snippet.ts")
    .map((diag) => formatDiag(ts, diag));
}

async function compileTS(code) {
  setStatus("Loading TypeScript");
  const ts = await loadTS();
  const result = ts.transpileModule(code, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
    reportDiagnostics: true
  });
  const syntax = (result.diagnostics || []).map((diag) => formatDiag(ts, diag));
  if (syntax.length) {
    syntax.forEach((text) => line("error", text));
    setStatus("Syntax error");
    return null;
  }
  setStatus("Checking types");
  const problems = await typeCheck(ts, code);
  problems.forEach((text) => line("error", text));
  return { code: result.outputText, problems: problems.length };
}

async function run() {
  if (busy) return;
  stop();
  clearOut();
  note = "";
  failed = false;
  const source = view.state.doc.toString();

  if (lang !== "ts") {
    startFrame(source);
    return;
  }

  busy = true;
  try {
    const result = await compileTS(source);
    if (!result) return;
    note = result.problems ? result.problems + (result.problems === 1 ? " type error" : " type errors") : "";
    startFrame(result.code);
    if (note) setStatus(note);
  } catch (error) {
    line("error", error.message);
    setStatus("TypeScript failed to load");
  } finally {
    busy = false;
  }
}

runButton.addEventListener("click", run);
stopButton.addEventListener("click", () => {
  stop();
  setStatus("Stopped");
});
clearButton.addEventListener("click", () => {
  clearOut();
  setStatus("");
  failed = false;
});
resetButton.addEventListener("click", () => {
  stop();
  if (!current) return;
  mount(snippets[lang]);
  clearOut();
  setStatus("");
  persist();
});

newButton.addEventListener("click", () => {
  if (account) newFile();
  else askToSave();
});

deleteButton.addEventListener("click", async () => {
  if (!current) return;
  if (!window.confirm("Delete " + fileName() + "?")) return;
  try {
    await call("POST", "", { op: "delete", kind: "file", id: current.id });
    files = files.filter((file) => file.id !== current.id);
    current = null;
    if (files.length) {
      const data = await call("GET", "?id=" + files[0].id);
      show(data);
      renderFiles();
    } else {
      await newFile();
    }
  } catch (error) {
    setStatus(error.message);
  }
});

nameInput.addEventListener("input", () => {
  const clean = cleanName(nameInput.value);
  if (clean !== nameInput.value) nameInput.value = clean;
  nameInput.style.width = "calc(" + Math.max(4, nameInput.value.length) + "ch + 6px)";
  if (!current) return;
  current.name = clean || "untitled";
  const entry = files.find((file) => file.id === current.id);
  if (entry) entry.name = current.name;
  renderFiles();
  persist();
});

nameInput.addEventListener("blur", () => {
  if (!nameInput.value) nameInput.value = "untitled";
  if (!current) return;
  current.name = nameInput.value || "untitled";
  persist();
});

downloadButton.addEventListener("click", () => {
  const blob = new Blob([view.state.doc.toString()], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName();
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

shareButton.addEventListener("click", async () => {
  shareButton.disabled = true;
  shareButton.textContent = "Sharing";
  try {
    const response = await fetch("/api/share", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: fileName(), code: view.state.doc.toString(), lang: lang })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.id) throw new Error(data.error || "Could not make a link.");
    const link = location.origin + "/playground/share.html?id=" + data.id;
    try {
      await navigator.clipboard.writeText(link);
      shareButton.textContent = "Link copied";
    } catch (error) {
      shareButton.textContent = "Share";
      window.prompt("Copy this link", link);
    }
    setTimeout(() => { shareButton.textContent = "Share"; }, 2000);
  } catch (error) {
    shareButton.textContent = "Share";
    setStatus(error.message);
  } finally {
    shareButton.disabled = false;
  }
});
function guest() {
  account = null;
  files = [];
  accountEl.hidden = true;
  saveButton.hidden = false;
  let kept = null;
  try {
    kept = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
  } catch (error) {}
  const file = kept && typeof kept.code === "string"
    ? { name: cleanName(kept.name) || "snippet", lang: kept.lang === "ts" ? "ts" : "js", code: kept.code }
    : { name: "snippet", lang: "js", code: snippets.js };
  show(file);
  renderFiles();
}

async function enter(email) {
  account = email;
  userEl.textContent = email;
  accountEl.hidden = false;
  saveButton.hidden = true;
  const carry = current && current.guest && view && view.state.doc.toString().trim()
    ? { name: current.name, lang: lang, code: view.state.doc.toString() }
    : null;
  current = null;
  try {
    const had = await loadList();
    if (carry) {
      const data = await call("POST", "", { op: "create", kind: "file", name: carry.name, lang: carry.lang, code: carry.code });
      files.unshift({ id: data.file.id, name: data.file.name, lang: data.file.lang, updated: data.file.updated });
      show(data.file);
      renderFiles();
      localStorage.removeItem(DRAFT_KEY);
    } else if (!had) {
      const data = await call("POST", "", { op: "create", kind: "file", name: "snippet", lang: "js", code: snippets.js });
      files = [{ id: data.file.id, name: data.file.name, lang: data.file.lang, updated: data.file.updated }];
      show(data.file);
      renderFiles();
    }
  } catch (error) {
    setStatus(error.message);
  }
}

const auth = setupAuth(enter);

function askToSave() {
  auth.ask();
}

saveButton.addEventListener("click", askToSave);

signoutButton.addEventListener("click", async () => {
  if (current && !current.guest) keepDraft();
  await flush();
  await signOut();
  guest();
});

langButtons.forEach((button) => button.addEventListener("click", () => setLang(button.dataset.lang)));

document.getElementById("theme").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("ip.theme", JSON.stringify(next));
});

const saved = localStorage.getItem("ip.theme");
let theme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
if (saved) {
  try {
    theme = JSON.parse(saved);
  } catch (error) {}
}
document.documentElement.dataset.theme = theme;

clearOut();

(async () => {
  const email = await me();
  if (email) await enter(email);
  else guest();
})();
