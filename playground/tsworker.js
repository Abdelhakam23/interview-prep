const TS_VERSION = "5.6.3";
const TS_URL = "https://cdn.jsdelivr.net/npm/typescript@" + TS_VERSION + "/lib/typescript.js";
const LIB_BASE = "https://cdn.jsdelivr.net/npm/typescript@" + TS_VERSION + "/lib/";
const LIB_FILES = ["lib.es2020.d.ts", "lib.dom.d.ts"];
const DETAIL_LIMIT = 80;
const DIAGNOSTIC_LIMIT = 20;

let ts = null;
let service = null;
let libs = new Map();
let doc = "";
let lang = "ts";
let version = 1;
let fileName = "/snippet.ts";
let booting = null;

function libKey(name) {
  return name.replace(/^\/+/, "");
}

function loadLib(name) {
  if (libs.has(name)) return Promise.resolve();
  return fetch(LIB_BASE + name).then(function (response) {
    if (!response.ok) return null;
    return response.text().then(function (text) {
      libs.set(name, text);
      const refs = [];
      const pattern = /<reference\s+lib="([^"]+)"/g;
      let match = pattern.exec(text);
      while (match) {
        refs.push("lib." + match[1] + ".d.ts");
        match = pattern.exec(text);
      }
      return Promise.all(refs.map(loadLib));
    });
  });
}

function compilerOptions() {
  return {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS,
    lib: LIB_FILES.slice(),
    strict: lang === "ts",
    allowJs: true,
    checkJs: true,
    noEmit: true,
    skipLibCheck: true
  };
}

function createService() {
  const host = {
    getScriptFileNames: function () { return [fileName]; },
    getScriptVersion: function () { return String(version); },
    getScriptSnapshot: function (name) {
      if (name === fileName) return ts.ScriptSnapshot.fromString(doc);
      const lib = libs.get(libKey(name));
      return lib == null ? undefined : ts.ScriptSnapshot.fromString(lib);
    },
    getCurrentDirectory: function () { return "/"; },
    getCompilationSettings: compilerOptions,
    getDefaultLibFileName: function () { return "lib.es2020.d.ts"; },
    fileExists: function (name) { return name === fileName || libs.has(libKey(name)); },
    readFile: function (name) { return name === fileName ? doc : libs.get(libKey(name)); },
    readDirectory: function () { return []; },
    directoryExists: function () { return true; },
    getDirectories: function () { return []; }
  };
  service = ts.createLanguageService(host, ts.createDocumentRegistry());
}

function boot() {
  if (!booting) {
    booting = new Promise(function (resolve, reject) {
      fetch(TS_URL).then(function (response) {
        if (!response.ok) throw new Error("TypeScript did not load");
        return response.text();
      }).then(function (code) {
        const load = new Function(code + "\nreturn ts;");
        ts = load();
        if (!ts || !ts.createLanguageService) throw new Error("TypeScript did not load");
        return Promise.all(LIB_FILES.map(loadLib));
      }).then(function () {
        createService();
        resolve();
      }, reject);
    });
  }
  return booting;
}

function useDoc(text, nextLang) {
  const nextFile = nextLang === "ts" ? "/snippet.ts" : "/snippet.js";
  if (nextLang !== lang || nextFile !== fileName) {
    lang = nextLang;
    fileName = nextFile;
    version++;
  }
  if (text !== doc) {
    doc = text;
    version++;
  }
}

function partsText(parts) {
  if (!parts) return "";
  return parts.map(function (part) { return part.text; }).join("");
}

function entryDetails(position, entry) {
  try {
    const details = service.getCompletionEntryDetails(
      fileName,
      position,
      entry.name,
      { newLineCharacter: "\n" },
      entry.source,
      {}
    );
    if (!details) return null;
    return { signature: partsText(details.displayParts), doc: partsText(details.documentation) };
  } catch (error) {
    return null;
  }
}

function complete(request) {
  const result = service.getCompletionsAtPosition(fileName, request.pos, {
    includeCompletionsWithInsertText: true,
    includeCompletionsForModuleExports: false
  });
  if (!result || !result.entries.length) return null;
  const entries = result.entries;
  const limit = entries.length > DETAIL_LIMIT * 3 ? DETAIL_LIMIT : entries.length;
  const options = [];
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    const details = index < limit ? entryDetails(request.pos, entry) : null;
    options.push({
      name: entry.name,
      kind: entry.kind,
      sortText: entry.sortText,
      insertText: entry.insertText || entry.name,
      source: entry.source || "",
      signature: details ? details.signature : "",
      doc: details ? details.doc : ""
    });
  }
  return { options: options, detailed: limit };
}

function detail(request) {
  const found = entryDetails(request.pos, { name: request.name, source: request.source || undefined });
  return found;
}

function hover(request) {
  const info = service.getQuickInfoAtPosition(fileName, request.pos);
  if (!info) return null;
  const span = info.textSpan;
  return {
    start: span.start,
    end: span.start + span.length,
    signature: partsText(info.displayParts),
    doc: partsText(info.documentation),
    tags: (info.tags || []).map(function (tag) { return tag.name; })
  };
}

function diagnostics() {
  const list = service.getSyntacticDiagnostics(fileName).concat(service.getSemanticDiagnostics(fileName));
  const items = [];
  for (let index = 0; index < list.length && items.length < DIAGNOSTIC_LIMIT; index++) {
    const item = list[index];
    if (!item.file || item.start == null) continue;
    const message = ts.flattenDiagnosticMessageText(item.messageText, " ");
    items.push({
      from: item.start,
      to: item.start + (item.length || 0),
      message: message,
      severity: item.category === ts.DiagnosticCategory.Error ? "error" : "warning"
    });
  }
  return items;
}

function handle(request) {
  if (request.type === "complete") return complete(request);
  if (request.type === "detail") return detail(request);
  if (request.type === "hover") return hover(request);
  if (request.type === "diagnostics") return diagnostics();
  return null;
}

self.onmessage = function (event) {
  const request = event.data;
  if (!request || !request.type) return;
  boot().then(function () {
    useDoc(request.text, request.lang);
    let result = null;
    let error = null;
    try {
      result = handle(request);
    } catch (problem) {
      error = problem && problem.message ? problem.message : String(problem);
    }
    self.postMessage({ id: request.id, result: result, error: error });
  }, function (problem) {
    self.postMessage({ id: request.id, result: null, error: problem && problem.message ? problem.message : String(problem) });
  });
};
