const TS_URL = "https://cdn.jsdelivr.net/npm/typescript@5.6.3/lib/typescript.js";

const TASKS = {
  palindrome: {
    title: "Check if a string is a palindrome, ignoring case, spaces and punctuation.",
    sig: "isPalindrome(str) returns a boolean",
    js: {
      correct: `const isPalindrome = (str) => {
  const s = str.toLowerCase().replace(/[^a-z0-9]/g, "");
  return s === [...s].reverse().join("");
};`,
      wrong: `const isPalindrome = (str) => str === [...str].reverse().join("");`,
      slow: `const isPalindrome = (str) => {
  const t = Date.now();
  while (Date.now() - t < 2000) {}
  return true;
};`,
    },
    ts: {
      correct: `const isPalindrome = (str: string): boolean => {
  const s: string = str.toLowerCase().replace(/[^a-z0-9]/g, "");
  return s === [...s].reverse().join("");
};`,
      wrong: `const isPalindrome = (str: string): boolean => str === [...str].reverse().join("");`,
      slow: `const isPalindrome = (str: string): boolean => {
  const t: number = Date.now();
  while (Date.now() - t < 2000) {}
  return true;
};`,
    },
  },

  "two-sum": {
    title: "Find two numbers in an array that add up to a target and return their indexes.",
    sig: "twoSum(nums, target) returns [i, j]",
    js: {
      correct: `const twoSum = (nums, target) => {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return null;
};`,
      wrong: `const twoSum = (nums, target) => {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [nums[seen.get(need)], nums[i]];
    seen.set(nums[i], i);
  }
  return null;
};`,
      slow: `const twoSum = (nums, target) => {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) return [i, j];
    }
  }
  return null;
};`,
    },
    ts: {
      correct: `const twoSum = (nums: number[], target: number): number[] | null => {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need)!, i];
    seen.set(nums[i], i);
  }
  return null;
};`,
      wrong: `const twoSum = (nums: number[], target: number): number[] | null => {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) return [i, j];
    }
  }
  return null;
};`,
      slow: `const twoSum = (nums: number[], target: number): number[] | null => {
  const t: number = Date.now();
  while (Date.now() - t < 2000) {}
  return null;
};`,
    },
  },

  debounce: {
    title: "Write a debounce function.",
    sig: "debounce(fn, delay) returns a debounced function",
    js: {
      correct: `const debounce = (fn, delay) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};`,
      wrong: `const debounce = (fn, delay) => (...args) => fn(...args);`,
      slow: `const debounce = (fn, delay) => {
  return (...args) => {
    const t = Date.now();
    while (Date.now() - t < 2000) {}
    fn(...args);
  };
};`,
    },
    ts: {
      correct: `const debounce = <A extends unknown[]>(fn: (...args: A) => void, delay: number) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};`,
      wrong: `const debounce = (fn: (...args: unknown[]) => void, delay: number) => (...args: unknown[]) => fn(...args);`,
      slow: `const debounce = (fn: (...args: unknown[]) => void, delay: number) => {
  return (...args: unknown[]) => {
    const t: number = Date.now();
    while (Date.now() - t < 2000) {}
    fn(...args);
  };
};`,
    },
  },

  emitter: {
    title: "Write a tiny event emitter with on, off and emit.",
    sig: "class Emitter with on(event, fn), off(event, fn), emit(event, ...args)",
    js: {
      correct: `class Emitter {
  #handlers = new Map();

  on(event, fn) {
    if (!this.#handlers.has(event)) this.#handlers.set(event, new Set());
    this.#handlers.get(event).add(fn);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    this.#handlers.get(event)?.delete(fn);
  }

  emit(event, ...args) {
    this.#handlers.get(event)?.forEach((fn) => fn(...args));
  }
}`,
      wrong: `class Emitter {
  handlers = new Map();

  on(event, fn) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event).add(fn);
  }

  off(event, fn) {
    this.handlers.get(event)?.delete(fn);
  }

  emit(event) {
    this.handlers.get(event)?.forEach((fn) => fn());
  }
}`,
      slow: `class Emitter {
  on() {}
  off() {}
  emit() {
    const t = Date.now();
    while (Date.now() - t < 2000) {}
  }
}`,
    },
    ts: {
      correct: `type Handler = (...args: unknown[]) => void;

class Emitter {
  #handlers = new Map<string, Set<Handler>>();

  on(event: string, fn: Handler): () => void {
    if (!this.#handlers.has(event)) this.#handlers.set(event, new Set());
    this.#handlers.get(event)!.add(fn);
    return () => this.off(event, fn);
  }

  off(event: string, fn: Handler): void {
    this.#handlers.get(event)?.delete(fn);
  }

  emit(event: string, ...args: unknown[]): void {
    this.#handlers.get(event)?.forEach((fn) => fn(...args));
  }
}`,
      wrong: `type Handler = (...args: unknown[]) => void;

class Emitter {
  #handlers = new Map<string, Set<Handler>>();

  on(event: string, fn: Handler): void {
    if (!this.#handlers.has(event)) this.#handlers.set(event, new Set());
    this.#handlers.get(event)!.add(fn);
  }

  off(event: string, fn: Handler): void {
    this.#handlers.get(event)?.delete(fn);
  }

  emit(event: string): void {
    this.#handlers.get(event)?.forEach((fn) => fn());
  }
}`,
      slow: `class Emitter {
  on(): void {}
  off(): void {}
  emit(): void {
    const t: number = Date.now();
    while (Date.now() - t < 2000) {}
  }
}`,
    },
  },
};

const LABELS = {
  accepted: "Accepted",
  wrong: "Wrong answer",
  tle: "Time limit exceeded",
  error: "Runtime error",
  compile: "Compile error",
  timeout: "Judge timed out",
  unavailable: "Judge unavailable",
  running: "Running",
};

const taskEl = document.getElementById("task");
const taskLine = document.getElementById("task-line");
const codeEl = document.getElementById("code");
const directEl = document.getElementById("direct");
const submitEl = document.getElementById("submit");
const verdictEl = document.getElementById("verdict");
const labelEl = document.getElementById("verdict-label");
const msgEl = document.getElementById("verdict-msg");
const msEl = document.getElementById("verdict-ms");
const runsEl = document.getElementById("runs");

let lang = "js";
let tsModule = null;

function task() {
  return TASKS[taskEl.value];
}

function showTask() {
  const current = task();
  taskLine.textContent = current.title + " · " + current.sig;
  codeEl.value = current[lang].correct;
}

function setVerdict(state, label, message, note) {
  verdictEl.dataset.state = state;
  labelEl.textContent = label;
  msgEl.textContent = message || "";
  msEl.textContent = note || "";
}

function addRun(state, label, ms, test) {
  const item = document.createElement("li");
  const where = test ? " · test " + test : "";
  item.innerHTML = '<span class="' + (state === "accepted" ? "ok" : "no") + '">' + label + "</span> · " + ms + " ms" + where;
  runsEl.prepend(item);
}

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

async function toJS(code) {
  const ts = await loadTS();
  const result = ts.transpileModule(code, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
    reportDiagnostics: true,
  });
  const problems = (result.diagnostics || []).map((diag) => ts.flattenDiagnosticMessageText(diag.messageText, " "));
  if (problems.length) throw new Error(problems[0]);
  return result.outputText;
}

async function submit() {
  const code = codeEl.value;
  if (!code.trim()) {
    setVerdict("error", "Nothing to run", "Write a solution first.");
    return;
  }

  submitEl.disabled = true;
  const started = Date.now();

  try {
    let body = { task: taskEl.value, lang, code };
    if (lang === "ts" && !directEl.checked) {
      setVerdict("running", "Running", "Compiling TypeScript in the browser…");
      try {
        body = { task: taskEl.value, lang: "js", code: await toJS(code) };
      } catch (error) {
        setVerdict("compile", LABELS.compile, error.message);
        return;
      }
    } else {
      setVerdict("running", "Running", "Running your code against the hidden tests…");
    }

    const response = await fetch("/api/judge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    const wall = Date.now() - started;

    if (!response.ok && !data.verdict) {
      setVerdict("error", "Error", data.error || "The judge answered " + response.status + ".");
      return;
    }

    const state = data.verdict || "error";
    const test = data.test && data.total ? "test " + data.test + " of " + data.total : "";
    setVerdict(state, LABELS[state] || "Error", data.message || "", (data.ms ? data.ms + " ms on the runner · " : "") + wall + " ms total");
    addRun(state, LABELS[state] || "Error", wall, test);
  } catch (error) {
    setVerdict("unavailable", LABELS.unavailable, error.message);
  } finally {
    submitEl.disabled = false;
  }
}

taskEl.addEventListener("change", showTask);
for (const button of document.querySelectorAll(".seg-btn")) {
  button.addEventListener("click", () => {
    for (const other of document.querySelectorAll(".seg-btn")) other.classList.toggle("is-on", other === button);
    lang = button.dataset.lang;
    showTask();
  });
}
for (const kind of ["correct", "wrong", "slow"]) {
  document.getElementById(kind).addEventListener("click", () => {
    codeEl.value = task()[lang][kind];
  });
}
submitEl.addEventListener("click", submit);
codeEl.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") submit();
});

showTask();
