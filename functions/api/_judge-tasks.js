// Hidden tests for the coding tasks. Server-side only: this module is bundled
// into the Pages Function, so the browser never receives the inputs or the
// expected outputs. Keep every task's `tests` in the order they should run.

export const MARK = "\u0001JUDGE";

export const TASKS = {
  palindrome: {
    title: "Check if a string is a palindrome, ignoring case, spaces and punctuation.",
    difficulty: "easy",
    entry: "isPalindrome(str)",
    tests: [
      { expr: "isPalindrome('A man, a plan, a canal: Panama')", expected: true },
      { expr: "isPalindrome('race a car')", expected: false },
      { expr: "isPalindrome('')", expected: true },
      { expr: "isPalindrome(\"No 'x' in Nixon\")", expected: true },
      { expr: "isPalindrome('12321')", expected: true },
    ],
  },

  "two-sum": {
    title: "Find two numbers in an array that add up to a target and return their indexes.",
    difficulty: "easy",
    entry: "twoSum(nums, target)",
    tests: [
      { expr: "norm(twoSum([2, 7, 11, 15], 9))", expected: [0, 1] },
      { expr: "norm(twoSum([3, 2, 4], 6))", expected: [1, 2] },
      { expr: "norm(twoSum([3, 3], 6))", expected: [0, 1] },
      { expr: "norm(twoSum([1, 2, 3], 99))", expected: null },
      {
        expr:
          "norm(twoSum(Array.from({ length: 80000 }, (_, i) => i), 159997))",
        expected: [79998, 79999],
      },
    ],
  },

  debounce: {
    title: "Write a debounce function.",
    difficulty: "medium",
    entry: "debounce(fn, delay)",
    tests: [
      {
        expr:
          "(async () => { const calls = []; const d = debounce((x) => calls.push(x), 20); d(1); d(2); d(3); await new Promise((r) => setTimeout(r, 80)); return calls; })()",
        expected: [3],
      },
      {
        expr:
          "(async () => { const calls = []; const d = debounce((x) => calls.push(x), 20); d('a'); await new Promise((r) => setTimeout(r, 80)); d('b'); await new Promise((r) => setTimeout(r, 80)); return calls; })()",
        expected: ["a", "b"],
      },
      {
        expr:
          "(() => { const calls = []; const d = debounce(() => calls.push(1), 20); d(); return calls.length; })()",
        expected: 0,
      },
      {
        expr:
          "(async () => { const calls = []; const d = debounce((...args) => calls.push(args), 20); d(1, 2); await new Promise((r) => setTimeout(r, 80)); return calls; })()",
        expected: [[1, 2]],
      },
    ],
  },

  emitter: {
    title: "Write a tiny event emitter with on, off and emit.",
    difficulty: "medium",
    entry: "class Emitter",
    tests: [
      {
        expr:
          "(() => { const e = new Emitter(); const log = []; e.on('x', (v) => log.push('a' + v)); e.on('x', (v) => log.push('b' + v)); e.emit('x', 1); return log; })()",
        expected: ["a1", "b1"],
      },
      {
        expr:
          "(() => { const e = new Emitter(); const log = []; const a = (v) => log.push('a' + v); const b = (v) => log.push('b' + v); e.on('x', a); e.on('x', b); e.emit('x', 1); e.off('x', a); e.emit('x', 2); return log; })()",
        expected: ["a1", "b1", "b2"],
      },
      {
        expr:
          "(() => { const e = new Emitter(); e.emit('nobody-listening', 1); e.off('nobody-listening', () => {}); return 'ok'; })()",
        expected: "ok",
      },
      {
        expr:
          "(() => { const e = new Emitter(); const log = []; e.on('a', (v) => log.push('a' + v)); e.on('b', (v) => log.push('b' + v)); e.emit('b', 7); e.emit('a', 8); return log; })()",
        expected: ["b7", "a8"],
      },
    ],
  },
};

// Shared helpers the test expressions may use. They are part of the generated
// program, not of the user's code.
const HELPERS = `
const describe = (value) => {
  try {
    if (value instanceof Error) return (value.name || "Error") + ": " + (value.message || "");
    const text = JSON.stringify(value);
    return text === undefined ? String(value) : text;
  } catch (error) {
    return String(value);
  }
};

const norm = (pair) => {
  if (!pair || typeof pair.length !== "number" || pair.length === 0) return null;
  return [pair[0], pair[1]].sort((a, b) => a - b);
};
`;

export function buildProgram(task, code) {
  const tests = JSON.stringify(task.tests);
  return [
    code,
    HELPERS,
    ";(async () => {",
    "  const TESTS = " + tests + ";",
    '  const MARK = "' + MARK + '";',
    "  const same = (a, b) => {",
    "    try { return JSON.stringify(a) === JSON.stringify(b); } catch (error) { return false; }",
    "  };",
    "  const done = [];",
    "  for (let i = 0; i < TESTS.length; i++) {",
    '    console.log(MARK + " START " + i);',
    "    const started = Date.now();",
    "    try {",
    "      const got = await eval(TESTS[i].expr);",
    "      const ok = same(got, TESTS[i].expected);",
    "      done.push({ i: i, ok: ok, ms: Date.now() - started, got: ok ? null : describe(got) });",
    "    } catch (error) {",
    "      done.push({ i: i, ok: false, ms: Date.now() - started, error: describe(error) });",
    "    }",
    "    if (!done[done.length - 1].ok) break;",
    "  }",
    '  console.log(MARK + " DONE " + JSON.stringify(done));',
    "})().catch((error) => {",
    '  console.log(MARK + " FATAL " + describe(error));',
    "});",
  ].join("\n");
}

// Reads the markers the generated program prints. Returns what the last test
// attempt looked like, so a timeout can still name the test it died on.
export function readMarkers(stdout) {
  const lines = String(stdout || "").split("\n");
  const started = [];
  let done = null;
  for (const line of lines) {
    if (!line.startsWith(MARK + " ")) continue;
    if (line.startsWith(MARK + " START ")) started.push(Number(line.slice((MARK + " START ").length)));
    if (line.startsWith(MARK + " DONE ")) {
      try {
        done = JSON.parse(line.slice((MARK + " DONE ").length));
      } catch (error) {
        done = null;
      }
    }
  }
  return { started, done, last: started.length ? started[started.length - 1] : null };
}
